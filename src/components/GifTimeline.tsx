import React, { useEffect, useRef } from 'react';
import { Play, Pause, ChevronLeft, ChevronRight, SkipBack, SkipForward, Film, Sliders, Check } from 'lucide-react';
import { ParsedGif } from '../utils/gifHandler';
import { FrameRangeSelection } from '../types';

interface GifTimelineProps {
  parsedGif: ParsedGif;
  currentFrameIndex: number;
  onSelectFrame: (frameIndex: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  frameRange: FrameRangeSelection;
  onRangeChange: (range: FrameRangeSelection) => void;
}

export const GifTimeline: React.FC<GifTimelineProps> = ({
  parsedGif,
  currentFrameIndex,
  onSelectFrame,
  isPlaying,
  onTogglePlay,
  frameRange,
  onRangeChange,
}) => {
  const thumbnailContainerRef = useRef<HTMLDivElement>(null);
  const totalFrames = parsedGif.frames.length;

  // Auto-scroll active thumbnail into view
  useEffect(() => {
    if (thumbnailContainerRef.current) {
      const activeThumb = thumbnailContainerRef.current.querySelector(
        `[data-frame-index="${currentFrameIndex}"]`
      ) as HTMLElement | null;
      if (activeThumb) {
        activeThumb.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center',
        });
      }
    }
  }, [currentFrameIndex]);

  // Determine active frame's time offset
  let currentTimeMs = 0;
  for (let i = 0; i < currentFrameIndex; i++) {
    currentTimeMs += parsedGif.frames[i]?.delay || 100;
  }
  const totalDurationMs = parsedGif.totalDurationMs || 1000;

  // Check if a frame is within the active inpainting range
  const isFrameInRange = (index: number): boolean => {
    if (frameRange.mode === 'all') return true;
    if (frameRange.mode === 'single') return index === frameRange.startIndex;
    return index >= frameRange.startIndex && index <= frameRange.endIndex;
  };

  const handleModeSelect = (mode: FrameRangeSelection['mode']) => {
    let start = 0;
    let end = totalFrames - 1;

    if (mode === 'all') {
      start = 0;
      end = totalFrames - 1;
    } else if (mode === 'single') {
      start = currentFrameIndex;
      end = currentFrameIndex;
    } else if (mode === 'fromCurrent') {
      start = currentFrameIndex;
      end = totalFrames - 1;
    } else if (mode === 'toCurrent') {
      start = 0;
      end = currentFrameIndex;
    } else if (mode === 'custom') {
      start = frameRange.startIndex;
      end = frameRange.endIndex;
    }

    onRangeChange({
      mode,
      startIndex: Math.max(0, Math.min(start, totalFrames - 1)),
      endIndex: Math.max(0, Math.min(end, totalFrames - 1)),
    });
  };

  // Calculate affected frames count
  let affectedFramesCount = totalFrames;
  if (frameRange.mode === 'single') {
    affectedFramesCount = 1;
  } else if (frameRange.mode !== 'all') {
    affectedFramesCount = Math.max(1, frameRange.endIndex - frameRange.startIndex + 1);
  }

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-3 flex flex-col gap-3 shadow-lg">
      {/* Row 1: Header Info & Playback Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
        {/* Left: GIF Frame / Time Info */}
        <div className="flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5 px-2.5 py-1 bg-indigo-500/20 text-indigo-300 font-semibold rounded-lg border border-indigo-500/30">
            <Film className="w-3.5 h-3.5 text-indigo-400" />
            第 {currentFrameIndex + 1} / {totalFrames} 帧
          </span>
          <span className="text-slate-400 font-mono text-[11px]">
            {(currentTimeMs / 1000).toFixed(2)}s / {(totalDurationMs / 1000).toFixed(2)}s
          </span>
        </div>

        {/* Center: Play / Pause & Step Controls */}
        <div className="flex items-center gap-1 bg-slate-950/80 px-2 py-1 rounded-xl border border-slate-800">
          <button
            onClick={() => onSelectFrame(0)}
            className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
            title="跳至第一帧"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onSelectFrame(Math.max(0, currentFrameIndex - 1))}
            disabled={currentFrameIndex <= 0}
            className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="上一帧"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={onTogglePlay}
            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg flex items-center gap-1 text-xs font-semibold shadow transition-all"
            title={isPlaying ? '暂停 (空格)' : '播放 (空格)'}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3 h-3 fill-current" />
                <span>暂停</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>播放</span>
              </>
            )}
          </button>
          <button
            onClick={() => onSelectFrame(Math.min(totalFrames - 1, currentFrameIndex + 1))}
            disabled={currentFrameIndex >= totalFrames - 1}
            className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="下一帧"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onSelectFrame(totalFrames - 1)}
            className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
            title="跳至最后一帧"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Hint to scrub and pause */}
        <div className="text-[11px] text-slate-400 hidden sm:block">
          拖动或点选下方帧预览，在水印出现的时刻涂抹
        </div>
      </div>

      {/* Row 2: Timeline Slider */}
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={0}
          max={totalFrames - 1}
          value={currentFrameIndex}
          onChange={(e) => onSelectFrame(parseInt(e.target.value, 10))}
          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
        />
      </div>

      {/* Row 3: Horizontal Frame Thumbnails Strip */}
      <div
        ref={thumbnailContainerRef}
        className="flex items-center gap-1.5 overflow-x-auto py-1 px-0.5 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-900/50 max-h-20"
      >
        {parsedGif.frames.map((frame, index) => {
          const isSelected = index === currentFrameIndex;
          const inRange = isFrameInRange(index);

          return (
            <button
              key={index}
              data-frame-index={index}
              onClick={() => onSelectFrame(index)}
              className={`relative shrink-0 rounded-lg overflow-hidden border-2 transition-all group ${
                isSelected
                  ? 'border-indigo-500 ring-2 ring-indigo-500/50 scale-105 z-10'
                  : inRange
                  ? 'border-emerald-500/70 hover:border-emerald-400'
                  : 'border-slate-800 opacity-60 hover:opacity-90 hover:border-slate-600'
              }`}
            >
              <img
                src={frame.previewUrl}
                alt={`帧 ${index + 1}`}
                className="w-12 h-12 object-contain bg-slate-950"
              />
              <span
                className={`absolute bottom-0 inset-x-0 text-[9px] font-mono text-center leading-tight py-0.5 ${
                  isSelected
                    ? 'bg-indigo-600 text-white font-bold'
                    : inRange
                    ? 'bg-emerald-950/80 text-emerald-300'
                    : 'bg-black/70 text-slate-400'
                }`}
              >
                #{index + 1}
              </span>
              {inRange && (
                <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400 ring-1 ring-black" />
              )}
            </button>
          );
        })}
      </div>

      {/* Row 4: Watermark Effect Scope Selector (水印生效帧范围) */}
      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
          <div className="flex items-center gap-1 text-slate-300 font-semibold">
            <Sliders className="w-3.5 h-3.5 text-indigo-400" />
            <span>涂抹水印生效范围:</span>
          </div>

          <span className="text-[11px] text-emerald-400 font-medium">
            将消除 {affectedFramesCount} 帧水印 ({frameRange.mode === 'all' ? '全部帧' : `第 ${frameRange.startIndex + 1} ~ ${frameRange.endIndex + 1} 帧`})
          </span>
        </div>

        {/* Quick Range Options */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          <button
            onClick={() => handleModeSelect('all')}
            className={`px-2 py-1.5 rounded-lg text-xs font-medium border flex items-center justify-center gap-1 transition-all ${
              frameRange.mode === 'all'
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
            }`}
          >
            {frameRange.mode === 'all' && <Check className="w-3 h-3" />}
            <span>全部帧</span>
          </button>

          <button
            onClick={() => handleModeSelect('fromCurrent')}
            className={`px-2 py-1.5 rounded-lg text-xs font-medium border flex items-center justify-center gap-1 transition-all ${
              frameRange.mode === 'fromCurrent'
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
            }`}
            title="从当前帧开始到动图结束应用"
          >
            {frameRange.mode === 'fromCurrent' && <Check className="w-3 h-3" />}
            <span>当前帧至结尾</span>
          </button>

          <button
            onClick={() => handleModeSelect('toCurrent')}
            className={`px-2 py-1.5 rounded-lg text-xs font-medium border flex items-center justify-center gap-1 transition-all ${
              frameRange.mode === 'toCurrent'
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
            }`}
            title="从第1帧到当前帧应用"
          >
            {frameRange.mode === 'toCurrent' && <Check className="w-3 h-3" />}
            <span>开头至当前帧</span>
          </button>

          <button
            onClick={() => handleModeSelect('single')}
            className={`px-2 py-1.5 rounded-lg text-xs font-medium border flex items-center justify-center gap-1 transition-all ${
              frameRange.mode === 'single'
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
            }`}
            title="仅消除当前这1帧的水印"
          >
            {frameRange.mode === 'single' && <Check className="w-3 h-3" />}
            <span>仅当前帧 (#{currentFrameIndex + 1})</span>
          </button>

          <button
            onClick={() => handleModeSelect('custom')}
            className={`px-2 py-1.5 rounded-lg text-xs font-medium border flex items-center justify-center gap-1 transition-all ${
              frameRange.mode === 'custom'
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
            }`}
          >
            {frameRange.mode === 'custom' && <Check className="w-3 h-3" />}
            <span>自定义区间</span>
          </button>
        </div>

        {/* Custom Range Sliders/Inputs when custom is selected */}
        {frameRange.mode === 'custom' && (
          <div className="flex items-center gap-3 pt-1 border-t border-slate-800/80 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">起始帧:</span>
              <input
                type="number"
                min={1}
                max={frameRange.endIndex + 1}
                value={frameRange.startIndex + 1}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(parseInt(e.target.value || '1', 10) - 1, frameRange.endIndex));
                  onRangeChange({ ...frameRange, startIndex: val });
                }}
                className="w-16 px-2 py-1 bg-slate-900 border border-slate-700 rounded text-center text-white font-mono"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">结束帧:</span>
              <input
                type="number"
                min={frameRange.startIndex + 1}
                max={totalFrames}
                value={frameRange.endIndex + 1}
                onChange={(e) => {
                  const val = Math.max(frameRange.startIndex, Math.min(parseInt(e.target.value || `${totalFrames}`, 10) - 1, totalFrames - 1));
                  onRangeChange({ ...frameRange, endIndex: val });
                }}
                className="w-16 px-2 py-1 bg-slate-900 border border-slate-700 rounded text-center text-white font-mono"
              />
            </div>

            <span className="text-slate-400 text-[11px] ml-auto">
              (共 {totalFrames} 帧)
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
