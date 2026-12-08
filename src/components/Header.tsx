import React from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';

interface HeaderProps {
  onReset: () => void;
  hasImage: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onReset,
  hasImage,
}) => {
  return (
    <header className="bg-slate-900/95 border-b border-slate-800 text-white backdrop-blur-md sticky top-0 z-40 px-3 sm:px-4 py-2.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand & Logo */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 p-0.5 flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="text-sm sm:text-lg font-bold bg-gradient-to-r from-white via-slate-200 to-indigo-200 bg-clip-text text-transparent truncate">
                图片 & GIF 去水印工具
              </h1>
              <span className="hidden xs:inline-block px-1.5 sm:px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full shrink-0">
                支持 GIF 动图
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden md:block">
              支持静态图片与多帧 GIF 动图时间轴去水印，周边背景自然融合
            </p>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2">
          {/* Reset / Clear Button when image is loaded */}
          {hasImage && (
            <button
              onClick={onReset}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all shrink-0"
              title="重新上传图片"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">换一张图</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
