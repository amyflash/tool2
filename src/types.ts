export type ToolType = 'brush' | 'eraser' | 'rect' | 'pan';

export type InpaintEngine = 'local';

export type ViewMode = 'sideBySide' | 'resultOnly' | 'originalOnly';

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface FrameRangeSelection {
  mode: 'all' | 'single' | 'fromCurrent' | 'toCurrent' | 'custom';
  startIndex: number;
  endIndex: number;
}

export interface InpaintHistoryItem {
  id: string;
  originalDataUrl: string;
  maskDataUrl: string;
  resultDataUrl: string;
  engineUsed: 'local';
  timestamp: number;
  brushSize: number;
  isGif?: boolean;
  frameCount?: number;
}
