import { ZoomIn, ZoomOut, Maximize } from 'lucide-react';
import { useViewerStore } from '../../store/viewerStore';

export function ViewerControls() {
  const { transform, setTransform, resetView } = useViewerStore();

  const zoomIn = () => {
    const newScale = Math.min(transform.scale * 1.2, 8);
    setTransform({ ...transform, scale: newScale });
  };

  const zoomOut = () => {
    const newScale = Math.max(transform.scale / 1.2, 0.5);
    setTransform({ ...transform, scale: newScale });
  };

  return (
    <div className="flex items-center justify-center gap-2 py-1.5 px-3 bg-bg-secondary border-t border-gray-600/50">
      <button
        onClick={zoomOut}
        className="p-1.5 rounded-xl text-text-muted hover:text-text-primary hover:bg-bg-card transition-colors duration-150"
        aria-label="Zoom out"
      >
        <ZoomOut className="w-4 h-4" />
      </button>

      <span className="text-xs text-text-secondary min-w-[3rem] text-center font-mono">
        {Math.round(transform.scale * 100)}%
      </span>

      <button
        onClick={zoomIn}
        className="p-1.5 rounded-xl text-text-muted hover:text-text-primary hover:bg-bg-card transition-colors duration-150"
        aria-label="Zoom in"
      >
        <ZoomIn className="w-4 h-4" />
      </button>

      <div className="w-px h-4 bg-border mx-1" />

      <button
        onClick={resetView}
        className="p-1.5 rounded-xl text-text-muted hover:text-text-primary hover:bg-bg-card transition-colors duration-150"
        aria-label="Fit to screen"
      >
        <Maximize className="w-4 h-4" />
      </button>
    </div>
  );
}
