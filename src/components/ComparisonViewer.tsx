import React, { useState } from 'react';
import {
  Columns,
  Image as ImageIcon,
  Download,
  RotateCcw,
  Sparkles,
  Eye
} from 'lucide-react';
import { ViewMode } from '../types';
import { downloadImage } from '../utils/inpainting';

interface ComparisonViewerProps {
  originalUrl: string;
  resultUrl: string;
  onContinueEditing: (newBaseUrl: string) => void;
  onReEditMask: () => void;
  isGif?: boolean;
}

export const ComparisonViewer: React.FC<ComparisonViewerProps> = ({
  originalUrl,
  resultUrl,
  onContinueEditing,
  onReEditMask,
  isGif = false,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('sideBySide');
  const [isHoldingOriginal, setIsHoldingOriginal] = useState<boolean>(false);
  const [downloadFormat, setDownloadFormat] = useState<'png' | 'jpg' | 'webp' | 'gif'>(isGif ? 'gif' : 'png');

  // Download converted image format
  const handleDownload = () => {
    if (isGif || downloadFormat === 'gif') {
      downloadImage(resultUrl, `watermark-removed-${Date.now()}.gif`);
      return;
    }

    if (downloadFormat === 'png') {
      downloadImage(resultUrl, `watermark-removed-${Date.now()}.png`);
      return;
    }

    // Convert dataUrl to format using offscreen canvas
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (downloadFormat === 'jpg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);
        const mime = downloadFormat === 'jpg' ? 'image/jpeg' : 'image/webp';
        const convertedDataUrl = canvas.toDataURL(mime, 0.92);
        downloadImage(convertedDataUrl, `watermark-removed-${Date.now()}.${downloadFormat}`);
      }
    };
    img.src = resultUrl;
  };

  return (
    <div className="flex flex-col h-[calc(100vh-57px)] bg-slate-950 text-white overflow-hidden">
      {/* Top Comparison Controls Header */}
      <div className="bg-slate-900 border-b border-slate-800 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 z-10">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl border border-slate-700/80 text-xs font-medium">
            <button
              onClick={() => setViewMode('sideBySide')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg transition-all text-xs ${
                viewMode === 'sideBySide'
                  ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>左右双屏对比</span>
            </button>

            <button
              onClick={() => setViewMode('resultOnly')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg transition-all text-xs ${
                viewMode === 'resultOnly'
                  ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>仅看修复效果</span>
            </button>
          </div>

          <button
            onMouseDown={() => setIsHoldingOriginal(true)}
            onMouseUp={() => setIsHoldingOriginal(false)}
            onMouseLeave={() => setIsHoldingOriginal(false)}
            onTouchStart={() => setIsHoldingOriginal(true)}
            onTouchEnd={() => setIsHoldingOriginal(false)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 text-slate-300 rounded-xl text-xs font-medium transition-all active:bg-amber-600 active:text-white"
          >
            <Eye className="w-3.5 h-3.5 text-amber-400" />
            <span>长按查看原图</span>
          </button>
        </div>
      </div>

      {/* Center Stage: Side-by-side or Result view */}
      <div className="flex-1 relative overflow-hidden bg-slate-950 flex items-center justify-center p-3 sm:p-4">
        {/* Held Original View Override */}
        {isHoldingOriginal ? (
          <div className="relative max-h-full max-w-full flex items-center justify-center">
            <img
              src={originalUrl}
              alt="Original"
              className="max-h-[calc(100vh-180px)] object-contain rounded-xl shadow-2xl border border-amber-500/50"
              referrerPolicy="no-referrer"
            />
            <div className="absolute top-3 left-3 bg-amber-500 text-slate-950 text-xs font-bold px-3 py-1 rounded-md shadow-lg">
              原图 (松开查看修复图)
            </div>
          </div>
        ) : viewMode === 'sideBySide' ? (
          /* Side by Side Dual View */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 w-full h-full max-h-[calc(100vh-180px)] max-w-6xl">
            <div className="relative bg-slate-900 rounded-2xl border border-slate-800 p-2 flex items-center justify-center overflow-hidden">
              <span className="absolute top-3 left-3 bg-slate-800/90 text-slate-300 text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-md border border-slate-700 z-10 backdrop-blur-sm">
                处理前 (原图)
              </span>
              <img
                src={originalUrl}
                alt="Original"
                className="max-h-full max-w-full object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="relative bg-slate-900 rounded-2xl border border-indigo-900/60 p-2 flex items-center justify-center overflow-hidden">
              <span className="absolute top-3 left-3 bg-indigo-600 text-white text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-md shadow-lg z-10">
                处理后 (高清修复图)
              </span>
              <img
                src={resultUrl}
                alt="Repaired Result"
                className="max-h-full max-w-full object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        ) : (
          /* Result Only View */
          <div className="relative max-h-full max-w-full flex items-center justify-center">
            <img
              src={resultUrl}
              alt="Result Only"
              className="max-h-[calc(100vh-180px)] object-contain rounded-xl shadow-2xl border border-slate-800"
              referrerPolicy="no-referrer"
            />
          </div>
        )}
      </div>

      {/* Bottom Export & Actions Bar */}
      <div className="bg-slate-900 border-t border-slate-800 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 z-10">
        {/* Re-edit / Continue Stack */}
        <div className="flex items-center gap-2">
          <button
            onClick={onReEditMask}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-medium transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重新调整涂抹</span>
          </button>

          <button
            onClick={() => onContinueEditing(resultUrl)}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-950/80 hover:bg-indigo-900/80 border border-indigo-800/80 text-indigo-200 rounded-xl text-xs font-medium transition-all"
            title="将当前修复图作为新原图，继续抹除其他位置的水印"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">在此结果上继续抹除</span>
            <span className="sm:hidden">继续二次抹除</span>
          </button>
        </div>

        {/* Download Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Format Selector */}
          <div className="flex items-center gap-1 bg-slate-800 px-2 py-1 rounded-xl border border-slate-700 text-xs">
            <span className="text-slate-400 text-[11px] hidden xs:inline">格式:</span>
            {isGif ? (
              <span className="px-2 py-0.5 rounded font-mono uppercase text-[11px] font-bold bg-indigo-600 text-white">
                GIF 动图
              </span>
            ) : (
              (['png', 'jpg', 'webp'] as const).map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setDownloadFormat(fmt)}
                  className={`px-1.5 sm:px-2 py-0.5 rounded font-mono uppercase text-[10px] sm:text-[11px] font-bold transition-colors ${
                    downloadFormat === fmt
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {fmt}
                </button>
              ))
            )}
          </div>

          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2 sm:py-2.5 bg-gradient-to-r from-indigo-500 via-purple-600 to-pink-600 hover:opacity-95 text-white font-bold rounded-xl text-xs shadow-lg shadow-indigo-600/25 transition-all hover:scale-[1.02]"
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{isGif ? '下载无水印 GIF' : '下载图片'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
