/**
 * Enhanced Local Fast Inpainting Algorithm
 * Reconstructs erased watermark areas using nearby background image pixels & textures
 * for seamless, natural visual blending.
 */

export interface InpaintOptions {
  radius?: number;
  iterations?: number;
}

export function performInpaintingOnImageData(
  imgData: ImageData,
  maskData: ImageData,
  width: number,
  height: number,
  _options: InpaintOptions = {}
): ImageData {
  const pixels = imgData.data;
  const maskPixels = maskData.data;

  const totalPixels = width * height;
  const isMask = new Uint8Array(totalPixels);
  let hasMask = false;

  // Bounding box of mask for performance optimization
  let minX = width, maxX = 0, minY = height, maxY = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const idx = i * 4;
      // Mask threshold (opacity or color)
      if (
        maskPixels[idx + 3] > 20 ||
        maskPixels[idx] > 100 ||
        maskPixels[idx + 1] > 100 ||
        maskPixels[idx + 2] > 100
      ) {
        isMask[i] = 1;
        hasMask = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!hasMask) {
    return imgData; // No mask present
  }

  // Add safety margins to bounding box
  minX = Math.max(0, minX - 5);
  maxX = Math.min(width - 1, maxX + 5);
  minY = Math.max(0, minY - 5);
  maxY = Math.min(height - 1, maxY + 5);

  const maskW = maxX - minX + 1;
  const maskH = maxY - minY + 1;
  const maxSearchRadius = Math.max(25, Math.min(Math.max(maskW, maskH) * 1.2, Math.max(width, height) / 2));

  // Dilate mask boundary slightly (2px) to avoid sampling watermark edge artifacts
  const isPureBackground = new Uint8Array(totalPixels);
  const borderMargin = 2;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (isMask[i] === 0) {
        let isNearMask = false;
        for (let dy = -borderMargin; dy <= borderMargin && !isNearMask; dy++) {
          for (let dx = -borderMargin; dx <= borderMargin && !isNearMask; dx++) {
            const ny = y + dy;
            const nx = x + dx;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              if (isMask[ny * width + nx] === 1) {
                isNearMask = true;
              }
            }
          }
        }
        if (!isNearMask) {
          isPureBackground[i] = 1;
        }
      }
    }
  }

  // Output buffer initialized with original image
  const outputData = new Uint8ClampedArray(pixels);

  // Pre-calculate 16 radial directions for sampling background around mask
  const NUM_RAYS = 16;
  const rayCos = new Float32Array(NUM_RAYS);
  const raySin = new Float32Array(NUM_RAYS);

  for (let r = 0; r < NUM_RAYS; r++) {
    const angle = (r * 2 * Math.PI) / NUM_RAYS;
    rayCos[r] = Math.cos(angle);
    raySin[r] = Math.sin(angle);
  }

  // Mask Center for offset texture projection
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  // First Pass: Multi-Directional Radial Background Pixel Sampling & Offset Mapping
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const i = y * width + x;
      if (isMask[i] === 1) {
        let rSum = 0, gSum = 0, bSum = 0, aSum = 0;
        let weightSum = 0;

        // Sample background along 16 rays around (x, y)
        for (let r = 0; r < NUM_RAYS; r++) {
          const cosA = rayCos[r];
          const sinA = raySin[r];

          let hitX = -1;
          let hitY = -1;
          let hitDist = 0;

          // Step outwards until hitting valid background
          for (let step = 1; step <= maxSearchRadius; step += 2) {
            const sx = Math.round(x + cosA * step);
            const sy = Math.round(y + sinA * step);

            if (sx < 0 || sx >= width || sy < 0 || sy >= height) {
              break; // Out of bounds
            }

            const sIdx = sy * width + sx;
            if (isPureBackground[sIdx] === 1 || isMask[sIdx] === 0) {
              hitX = sx;
              hitY = sy;
              hitDist = step;
              break;
            }
          }

          if (hitX >= 0 && hitY >= 0) {
            const hitIdx = (hitY * width + hitX) * 4;
            // Distance weighting: inverse squared distance favoring closer background
            const w = 1 / (hitDist * hitDist + 1);

            rSum += pixels[hitIdx] * w;
            gSum += pixels[hitIdx + 1] * w;
            bSum += pixels[hitIdx + 2] * w;
            aSum += pixels[hitIdx + 3] * w;
            weightSum += w;
          }
        }

        // Texture Offset Sampling: Project position outward away from mask center to sample actual background texture
        const vecX = x - centerX;
        const vecY = y - centerY;
        const distFromCenter = Math.sqrt(vecX * vecX + vecY * vecY) || 1;
        const normX = vecX / distFromCenter;
        const normY = vecY / distFromCenter;

        // Find nearest valid background pixel along outward direction vector
        let texX = Math.round(x + normX * (maxSearchRadius * 0.4));
        let texY = Math.round(y + normY * (maxSearchRadius * 0.4));
        texX = Math.max(0, Math.min(width - 1, texX));
        texY = Math.max(0, Math.min(height - 1, texY));

        let texIdx = (texY * width + texX) * 4;
        if (isMask[texY * width + texX] === 1) {
          // Fallback to closest bounding box outer edge background pixel
          texX = x < centerX ? Math.max(0, minX - 3) : Math.min(width - 1, maxX + 3);
          texY = y < centerY ? Math.max(0, minY - 3) : Math.min(height - 1, maxY + 3);
          texIdx = (texY * width + texX) * 4;
        }

        const outIdx = i * 4;
        if (weightSum > 0) {
          // Blend multi-directional average (80%) with direct nearby background texture pixel (20%)
          const blendR = (rSum / weightSum) * 0.82 + pixels[texIdx] * 0.18;
          const blendG = (gSum / weightSum) * 0.82 + pixels[texIdx + 1] * 0.18;
          const blendB = (bSum / weightSum) * 0.82 + pixels[texIdx + 2] * 0.18;
          const blendA = (aSum / weightSum) * 0.82 + pixels[texIdx + 3] * 0.18;

          outputData[outIdx] = Math.round(blendR);
          outputData[outIdx + 1] = Math.round(blendG);
          outputData[outIdx + 2] = Math.round(blendB);
          outputData[outIdx + 3] = Math.round(blendA);
        } else {
          // Fallback to direct background texture pixel
          outputData[outIdx] = pixels[texIdx];
          outputData[outIdx + 1] = pixels[texIdx + 1];
          outputData[outIdx + 2] = pixels[texIdx + 2];
          outputData[outIdx + 3] = pixels[texIdx + 3];
        }
      }
    }
  }

  // Second Pass: Fast Boundary Guided Bilateral Diffusion for Seamless Edge Blending
  const finalData = new Uint8ClampedArray(outputData);
  const blendRadius = 2;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const i = y * width + x;
      if (isMask[i] === 1) {
        let r = 0, g = 0, b = 0, a = 0;
        let wTotal = 0;

        for (let dy = -blendRadius; dy <= blendRadius; dy++) {
          for (let dx = -blendRadius; dx <= blendRadius; dx++) {
            const ny = y + dy;
            const nx = x + dx;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              const nIdx = (ny * width + nx) * 4;
              const distSq = dx * dx + dy * dy;
              const spatialWeight = 1 / (distSq + 1);

              r += outputData[nIdx] * spatialWeight;
              g += outputData[nIdx + 1] * spatialWeight;
              b += outputData[nIdx + 2] * spatialWeight;
              a += outputData[nIdx + 3] * spatialWeight;
              wTotal += spatialWeight;
            }
          }
        }

        const outIdx = i * 4;
        if (wTotal > 0) {
          finalData[outIdx] = Math.round(r / wTotal);
          finalData[outIdx + 1] = Math.round(g / wTotal);
          finalData[outIdx + 2] = Math.round(b / wTotal);
          finalData[outIdx + 3] = Math.round(a / wTotal);
        }
      }
    }
  }

  return new ImageData(finalData, width, height);
}

export function performLocalInpainting(
  imgCtx: CanvasRenderingContext2D,
  maskCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: InpaintOptions = {}
): ImageData {
  const imgData = imgCtx.getImageData(0, 0, width, height);
  const maskData = maskCtx.getImageData(0, 0, width, height);
  return performInpaintingOnImageData(imgData, maskData, width, height, options);
}

/**
 * Creates a composite image where the mask is highlighted over the original image
 */
export function createCompositeImage(
  originalImg: HTMLImageElement,
  maskCanvas: HTMLCanvasElement,
  _highlightColor = 'rgba(255, 0, 80, 0.85)'
): string {
  const canvas = document.createElement('canvas');
  canvas.width = originalImg.naturalWidth || originalImg.width;
  canvas.height = originalImg.naturalHeight || originalImg.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Draw original image
  ctx.drawImage(originalImg, 0, 0, canvas.width, canvas.height);

  // Overlay mask
  ctx.drawImage(maskCanvas, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL('image/png');
}

/**
 * Creates a binary black/white mask (White = erase region, Black = keep region)
 */
export function createBinaryMaskImage(
  maskCanvas: HTMLCanvasElement,
  width: number,
  height: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Black background
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  // Get raw mask
  const tempCtx = maskCanvas.getContext('2d');
  if (tempCtx) {
    const maskData = tempCtx.getImageData(0, 0, width, height);
    const data = maskData.data;

    const binCanvas = document.createElement('canvas');
    binCanvas.width = width;
    binCanvas.height = height;
    const binCtx = binCanvas.getContext('2d');

    if (binCtx) {
      const binData = binCtx.createImageData(width, height);
      const bData = binData.data;

      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 10) {
          bData[i] = 255;
          bData[i + 1] = 255;
          bData[i + 2] = 255;
          bData[i + 3] = 255;
        } else {
          bData[i] = 0;
          bData[i + 1] = 0;
          bData[i + 2] = 0;
          bData[i + 3] = 255;
        }
      }
      binCtx.putImageData(binData, 0, 0);
      ctx.drawImage(binCanvas, 0, 0);
    }
  }

  return canvas.toDataURL('image/png');
}

/**
 * Download Data URL as image file
 */
export function downloadImage(dataUrl: string, filename = 'watermark-removed.png') {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Format bytes into human readable size
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Estimate base64 data size
 */
export function getBase64Size(base64String: string): number {
  const stringLength = base64String.length - (base64String.indexOf(',') + 1);
  const sizeInBytes = 4 * Math.ceil(stringLength / 3) * (3 / 4);
  return sizeInBytes;
}
