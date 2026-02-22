import { useState } from 'react';
import { Eye, EyeOff, ThumbsUp } from 'lucide-react';
import { useViewerStore } from '../../store/viewerStore';
import { cn } from '../../lib/utils';
import api from '../../lib/axios';
import { toast } from '../ui/Toast';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import type { Annotation } from '../../types';

interface LayerToggle {
  key: 'teeth' | 'rootCanal' | 'restorations' | 'crowding' | 'heatmap';
  label: string;
  sublabel?: string;
}

const layerToggles: LayerToggle[] = [
  { key: 'teeth', label: 'Teeth & Numbering' },
  { key: 'rootCanal', label: 'Root Canal Treated' },
  { key: 'restorations', label: 'Restorations', sublabel: 'Implants/Crowns/Fill.' },
  { key: 'crowding', label: 'Crowding Candidates' },
  { key: 'heatmap', label: 'Concerns / Heatmap' },
];

export function LayerPanel() {
  const { layers, displaySettings, toggleLayer, setDisplaySetting, xray, annotation, setAnnotation } =
    useViewerStore();
  const [approvingAll, setApprovingAll] = useState(false);

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Layers */}
      <div className="p-4 border-b border-border">
        <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">
          Layers
        </h3>
        <div className="space-y-1">
          {layerToggles.map((lt) => {
            const active = layers[lt.key];
            return (
              <button
                key={lt.key}
                onClick={() => toggleLayer(lt.key)}
                className={cn(
                  'flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm transition-colors duration-150',
                  active
                    ? 'bg-accent-teal/10 text-text-primary'
                    : 'text-text-muted hover:bg-bg-card hover:text-text-secondary'
                )}
              >
                {active ? (
                  <Eye className="w-4 h-4 text-accent-teal flex-shrink-0" />
                ) : (
                  <EyeOff className="w-4 h-4 flex-shrink-0" />
                )}
                <div className="text-left">
                  <span className="block leading-tight">{lt.label}</span>
                  {lt.sublabel && (
                    <span className="block text-[10px] text-text-muted leading-tight">{lt.sublabel}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Display */}
      <div className="p-4 border-b border-border">
        <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">
          Display
        </h3>
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs text-text-secondary mb-1">
              <span>Opacity</span>
              <span>{displaySettings.opacity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={displaySettings.opacity}
              onChange={(e) => setDisplaySetting('opacity', Number(e.target.value))}
              className="w-full h-1.5 bg-border rounded-full appearance-none cursor-pointer accent-accent-teal"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-text-secondary mb-1">
              <span>Brightness</span>
              <span>{displaySettings.brightness}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={200}
              value={displaySettings.brightness}
              onChange={(e) => setDisplaySetting('brightness', Number(e.target.value))}
              className="w-full h-1.5 bg-border rounded-full appearance-none cursor-pointer accent-accent-teal"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-text-secondary mb-1">
              <span>Contrast</span>
              <span>{displaySettings.contrast}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={200}
              value={displaySettings.contrast}
              onChange={(e) => setDisplaySetting('contrast', Number(e.target.value))}
              className="w-full h-1.5 bg-border rounded-full appearance-none cursor-pointer accent-accent-teal"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={displaySettings.showLabels}
              onChange={(e) => setDisplaySetting('showLabels', e.target.checked)}
              className="w-4 h-4 rounded border-border bg-bg-card accent-accent-teal"
            />
            <span className="text-xs text-text-secondary">Show tooth numbers</span>
          </label>
        </div>
      </div>

      {/* Tools */}
      <div className="p-4">
        <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">
          Tools
        </h3>
        <div className="space-y-1">
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-text-muted">
            <div className="w-4 h-4 rounded border border-accent-teal/50 bg-accent-teal/10" />
            <span>Select</span>
            <span className="ml-auto text-[10px] text-text-muted">Click tooth</span>
          </div>
          <button
            onClick={async () => {
              if (!xray || !annotation || annotation.teeth.length === 0) return;
              const allApproved = annotation.teeth.every((t) => t.approved);
              if (allApproved) return;
              setApprovingAll(true);
              try {
                const teeth = annotation.teeth.map((t) => ({ id: t.id, approved: true }));
                const res = await api.patch<Annotation>(`/api/xrays/${xray.id}/annotation`, {
                  teeth,
                });
                setAnnotation(res.data);
                toast({
                  title: 'All teeth approved',
                  description: `${teeth.length} teeth marked as approved`,
                  variant: 'success',
                });
              } catch (err) {
                const message = err instanceof Error ? err.message : 'Failed to approve';
                toast({ title: 'Approve failed', description: message, variant: 'error' });
              } finally {
                setApprovingAll(false);
              }
            }}
            disabled={
              approvingAll || !annotation || !xray || xray.status !== 'analyzed' || annotation.teeth.every((t) => t.approved)
            }
            className={cn(
              'flex items-center gap-2 w-full px-2.5 py-2 rounded-lg text-sm transition-colors',
              annotation && xray?.status === 'analyzed' && annotation.teeth.some((t) => !t.approved)
                ? 'text-accent-teal hover:bg-accent-teal/10'
                : 'text-text-muted opacity-60 cursor-not-allowed'
            )}
          >
            <ThumbsUp className="w-4 h-4 flex-shrink-0" />
            <span>Approve All</span>
            {approvingAll && (
              <LoadingSpinner size="sm" className="ml-auto" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
