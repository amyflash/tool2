import { GifReader } from 'omggif';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { performInpaintingOnImageData } from './inpainting';

export interface GifFrame {
  index: number;
  imageData: ImageData;
  delay: number; // in ms
  previewUrl: string;
}

export interface ParsedGif {
  width: number;
  height: number;
  frames: GifFrame[];
  totalDurationMs: number;
}

export interface FrameRange {
  type: 'all' | 'custom' | 'single' | 'fromCurrent' | 'toCurrent';
  startIndex: number;
  endIndex: number;
}

/**
 * Checks if dataUrl or ArrayBuffer is a GIF
 */
export function isGifDataUrl(dataUrl: string): boolean {
  if (dataUrl.startsWith('data:image/gif')) return true;
  // Check base64 header for GIF89a or GIF87a
  if (dataUrl.startsWith('data:')) {
    const base64Part = dataUrl.split(',')[1];
    if (base64Part && base64Part.length > 8) {
      try {
        const decodedHeader = atob(base64Part.slice(0, 12));
        if (decodedHeader.startsWith('GIF87a') || decodedHeader.startsWith('GIF89a')) {
          return true;
        }
      } catch {
        // ignore
      }
    }
  }
  return false;
}

/**
 * Converts a data URL to an ArrayBuffer
 */
export async function dataUrlToArrayBuffer(dataUrl: string): Promise<ArrayBuffer> {
  const res = await fetch(dataUrl);
  return await res.arrayBuffer();
}

/**
 * Decodes a GIF data URL into full composite frames respecting disposal methods
 */
export async function parseGifFromDataUrl(dataUrl: string): Promise<ParsedGif> {
  const arrayBuffer = await dataUrlToArrayBuffer(dataUrl);
  const u8Array = new Uint8Array(arrayBuffer);
  const reader = new GifReader(u8Array as unknown as number[]);

  const width = reader.width;
  const height = reader.height;
  const numFrames = reader.numFrames();

  if (numFrames === 0) {
    throw new Error('GIF 文件没有包含有效帧');
  }

  // Offscreen canvas for compositing and generating preview thumbnails
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  // Backup canvas for disposal method 3 (restore to previous)
  const prevCanvas = document.createElement('canvas');
  prevCanvas.width = width;
  prevCanvas.height = height;
  const prevCtx = prevCanvas.getContext('2d', { willReadFrequently: true })!;

  // Temp buffer for decoding a single frame's raw RGBA
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = width;
  frameCanvas.height = height;
  const frameCtx = frameCanvas.getContext('2d', { willReadFrequently: true })!;

  const frames: GifFrame[] = [];
  let totalDurationMs = 0;

  for (let i = 0; i < numFrames; i++) {
    const frameInfo = reader.frameInfo(i);

    // Save previous canvas before rendering if this frame's disposal is 3
    if (frameInfo.disposal === 3) {
      prevCtx.clearRect(0, 0, width, height);
      prevCtx.drawImage(canvas, 0, 0);
    }

    // Decode frame onto a fresh buffer
    const framePixels = new Uint8ClampedArray(width * height * 4);
    reader.decodeAndBlitFrameRGBA(i, framePixels);

    // Draw the newly decoded frame patch onto frameCanvas
    const patchImageData = new ImageData(framePixels, width, height);
    frameCtx.putImageData(patchImageData, 0, 0);

    // Composite frameCanvas onto the main accumulator canvas
    ctx.drawImage(frameCanvas, 0, 0);

    // Extract the full composited ImageData for this frame
    const compositedImageData = ctx.getImageData(0, 0, width, height);
    const frameDataUrl = canvas.toDataURL('image/png');

    // Delay in milliseconds: omggif delay is in 1/100 s (e.g. 10 = 100ms)
    // If delay <= 1, browser standards use 100ms
    const delayRaw = frameInfo.delay || 10;
    const delayMs = Math.max(20, (delayRaw <= 1 ? 10 : delayRaw) * 10);
    totalDurationMs += delayMs;

    frames.push({
      index: i,
      imageData: compositedImageData,
      delay: delayMs,
      previewUrl: frameDataUrl,
    });

    // Handle Disposal after capturing the frame
    if (frameInfo.disposal === 2) {
      // Restore to background (transparent rectangle)
      ctx.clearRect(frameInfo.x, frameInfo.y, frameInfo.width, frameInfo.height);
    } else if (frameInfo.disposal === 3) {
      // Restore to previous frame state
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(prevCanvas, 0, 0);
    }
    // disposal 0 or 1: keep current canvas as basis for next frame
  }

  return {
    width,
    height,
    frames,
    totalDurationMs,
  };
}

/**
 * Inpaints selected frames of a parsed GIF and re-encodes back to an animated GIF
 */
export async function processGifInpainting(
  parsedGif: ParsedGif,
  maskDataUrl: string,
  range: FrameRange,
  onProgress?: (progress: { stage: 'inpainting' | 'encoding'; current: number; total: number; percent: number }) => void
): Promise<string> {
  const { width, height, frames } = parsedGif;
  const totalFrames = frames.length;

  // Load mask data
  const maskImg = new Image();
  maskImg.src = maskDataUrl;
  await new Promise<void>((resolve, reject) => {
    maskImg.onload = () => resolve();
    maskImg.onerror = () => reject(new Error('无法加载水印遮罩'));
  });

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true })!;
  maskCtx.drawImage(maskImg, 0, 0, width, height);
  const maskImageData = maskCtx.getImageData(0, 0, width, height);

  // Determine which frames should be inpainted
  const shouldInpaintFrame = (idx: number): boolean => {
    if (range.type === 'all') return true;
    if (range.type === 'single') return idx === range.startIndex;
    return idx >= range.startIndex && idx <= range.endIndex;
  };

  const processedFrames: { imageData: ImageData; delay: number }[] = [];

  // Stage 1: Inpaint targeted frames
  for (let i = 0; i < totalFrames; i++) {
    const frame = frames[i];
    if (onProgress) {
      onProgress({
        stage: 'inpainting',
        current: i + 1,
        total: totalFrames,
        percent: Math.round(((i + 1) / totalFrames) * 60),
      });
    }

    if (shouldInpaintFrame(i)) {
      // Inpaint this frame
      const repairedImageData = performInpaintingOnImageData(
        frame.imageData,
        maskImageData,
        width,
        height
      );
      processedFrames.push({
        imageData: repairedImageData,
        delay: frame.delay,
      });
    } else {
      // Keep original frame unchanged
      processedFrames.push({
        imageData: frame.imageData,
        delay: frame.delay,
      });
    }

    // Yield control to maintain UI responsiveness
    if (i % 2 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  // Stage 2: Encode to Animated GIF using gifenc
  const gif = GIFEncoder();

  for (let i = 0; i < totalFrames; i++) {
    const frame = processedFrames[i];
    if (onProgress) {
      onProgress({
        stage: 'encoding',
        current: i + 1,
        total: totalFrames,
        percent: 60 + Math.round(((i + 1) / totalFrames) * 40),
      });
    }

    const rgba = frame.imageData.data;
    // Quantize 256 colors
    const palette = quantize(rgba, 256);
    const index = applyPalette(rgba, palette);

    gif.writeFrame(index, width, height, {
      palette,
      delay: frame.delay,
      repeat: 0, // Loop forever
    });

    if (i % 3 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  gif.finish();
  const gifBytes = gif.bytes();
  const blob = new Blob([gifBytes], { type: 'image/gif' });
  return URL.createObjectURL(blob);
}
