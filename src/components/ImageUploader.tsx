import React, { useState, useRef, useEffect } from 'react';
import { Upload, Clipboard, CheckCircle2, ShieldCheck, Film } from 'lucide-react';

interface ImageUploaderProps {
  onImageSelected: (dataUrl: string) => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageSelected }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [pasteNotice, setPasteNotice] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle Clipboard Paste
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length > 0) {
        const file = e.clipboardData.files[0];
        if (file.type.startsWith('image/')) {
          processFile(file);
          setPasteNotice(true);
          setTimeout(() => setPasteNotice(false), 3000);
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/') && !file.name.toLowerCase().endsWith('.gif')) {
      alert('请上传有效的图片或 GIF 动图文件 (GIF, PNG, JPG, WEBP 等)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        onImageSelected(e.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-12 flex flex-col justify-center min-h-[calc(100vh-120px)]">
      {/* Primary Dropzone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative group cursor-pointer border-2 border-dashed rounded-3xl p-6 sm:p-12 text-center transition-all duration-300 ${
          isDragging
            ? 'border-indigo-500 bg-indigo-500/10 shadow-2xl shadow-indigo-500/20 scale-[1.01]'
            : 'border-slate-700/80 hover:border-indigo-500/70 bg-slate-900/60 hover:bg-slate-900/90 shadow-xl'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.gif"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 p-0.5 shadow-lg shadow-indigo-500/25 group-hover:scale-110 transition-transform duration-300">
            <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center">
              <Upload className="w-8 h-8 sm:w-10 sm:h-10 text-indigo-400 group-hover:text-white transition-colors" />
            </div>
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 mb-2 bg-gradient-to-r from-indigo-500/20 via-purple-500/20 to-pink-500/20 border border-indigo-500/30 rounded-full text-indigo-300 text-xs font-semibold">
              <Film className="w-3.5 h-3.5 text-pink-400" />
              <span>现已全新支持 GIF 动图多帧时间轴去水印！</span>
            </div>

            <h2 className="text-lg sm:text-2xl font-bold text-white mb-2">
              点击或拖拽图片 / GIF 动图到此处上传
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
              支持 <span className="text-indigo-300 font-semibold">GIF 动图</span>、PNG、JPG、JPEG、WEBP 等多种格式
              <span className="hidden sm:inline">，支持 <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-xs text-indigo-300">Ctrl + V</kbd> 剪贴板直接粘贴</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 mt-2 text-xs text-slate-400">
            <span className="px-2.5 sm:px-3 py-1 bg-slate-800/80 border border-slate-700/80 rounded-full flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-pink-400" />
              GIF 时间轴与任意帧选定
            </span>
            <span className="px-2.5 sm:px-3 py-1 bg-slate-800/80 border border-slate-700/80 rounded-full flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              智能背景融合抹除
            </span>
            <span className="px-2.5 sm:px-3 py-1 bg-slate-800/80 border border-slate-700/80 rounded-full flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              无损完整展示
            </span>
            <span className="px-2.5 sm:px-3 py-1 bg-slate-800/80 border border-slate-700/80 rounded-full flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              高清 / GIF 动图直接下载
            </span>
          </div>
        </div>

        {pasteNotice && (
          <div className="absolute top-4 right-4 bg-emerald-500 text-white text-xs px-3 py-1.5 rounded-lg shadow-lg flex items-center gap-1 animate-bounce">
            <Clipboard className="w-3.5 h-3.5" /> 已从剪贴板加载！
          </div>
        )}
      </div>

      <div className="mt-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4 text-slate-400" />
        <span>本地高速运行，所有图片与 GIF 均在浏览器内安全处理，绝不上传第三方服务器</span>
      </div>
    </div>
  );
};
