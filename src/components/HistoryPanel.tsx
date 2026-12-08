import React from 'react';
import { History, RotateCcw, Download, Sparkles, Zap, Trash2 } from 'lucide-react';
import { InpaintHistoryItem } from '../types';
import { downloadImage } from '../utils/inpainting';

interface HistoryPanelProps {
  history: InpaintHistoryItem[];
  onSelectHistoryItem: (item: InpaintHistoryItem) => void;
  onClearHistory: () => void;
  isOpen: boolean;
  onClose: () => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  history,
  onSelectHistoryItem,
  onClearHistory,
  isOpen,
  onClose
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-80 bg-slate-900 border-l border-slate-800 shadow-2xl z-50 flex flex-col justify-between">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-indigo-400" />
          <h3 className="font-bold text-sm text-white">修复历史记录 ({history.length})</h3>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded bg-slate-800"
        >
          关闭
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {history.length === 0 ? (
          <div className="text-center text-slate-500 py-12 text-xs">
            暂无历史修复记录，抹除水印后自动保存
          </div>
        ) : (
          history.map((item, index) => (
            <div
              key={item.id}
              onClick={() => onSelectHistoryItem(item)}
              className="bg-slate-950 border border-slate-800 hover:border-indigo-500/50 p-2.5 rounded-xl cursor-pointer transition-all hover:shadow-lg group"
            >
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 bg-slate-900 rounded-lg overflow-hidden flex-shrink-0 border border-slate-800">
                  <img
                    src={item.resultDataUrl}
                    alt={`Step ${index + 1}`}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-200">
                      步骤 #{index + 1}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {new Date(item.timestamp).toLocaleTimeString()}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadImage(item.resultDataUrl, `history-step-${index + 1}.png`);
                      }}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      下载
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      {history.length > 0 && (
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={onClearHistory}
            className="w-full py-2 bg-red-950/60 hover:bg-red-900/80 border border-red-800/60 text-red-300 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>清空历史记录</span>
          </button>
        </div>
      )}
    </div>
  );
};
