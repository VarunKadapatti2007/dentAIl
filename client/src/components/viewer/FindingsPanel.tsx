import { useState, useCallback, useRef } from 'react';
import { useViewerStore } from '../../store/viewerStore';
import { useCaseStore } from '../../store/caseStore';
import { cn } from '../../lib/utils';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { toast } from '../ui/Toast';
import api from '../../lib/axios';
import type { Annotation, ToothAnnotation, ToothCondition } from '../../types';
import {
  FileSearch,
  Play,
  FileText,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ChevronRight,
  ThumbsUp,
  Trash2,
  Plus,
} from 'lucide-react';

const CONDITION_TYPES: ToothCondition['type'][] = [
  'root_canal',
  'implant',
  'crown',
  'filling',
  'caries',
  'lesion',
];

function AddConditionButton({
  selectedTooth,
  annotation,
  setAnnotation,
  updateAnnotation,
}: {
  selectedTooth: ToothAnnotation;
  annotation: Annotation | null;
  setAnnotation: (a: Annotation) => void;
  updateAnnotation: (u: { teeth: Array<{ id: string; conditions: ToothCondition[] }> }) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  if (!annotation) return null;
  const currentTypes = selectedTooth.conditions.map((c) => c.type);
  const available = CONDITION_TYPES.filter((t) => !currentTypes.includes(t));
  return (
    <div className="mt-2">
      {available.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1.5 text-[11px] text-accent-teal hover:underline"
          >
            <Plus className="w-3 h-3" />
            Add condition
          </button>
          {open && (
            <div className="mt-1 flex flex-wrap gap-1">
              {available.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={async () => {
                    setOpen(false);
                    const next: ToothCondition[] = [
                      ...selectedTooth.conditions,
                      { type, confidence: 1 },
                    ];
                    const teeth = annotation.teeth.map((t) =>
                      t.id === selectedTooth.id ? { ...t, conditions: next } : t
                    );
                    setAnnotation({ ...annotation, teeth });
                    try {
                      await updateAnnotation({
                        teeth: [{ id: selectedTooth.id, conditions: next }],
                      });
                      toast({ title: 'Condition added', variant: 'success' });
                    } catch {
                      setAnnotation({ ...annotation, teeth: annotation.teeth });
                    }
                  }}
                  className="px-2 py-1 rounded-lg bg-bg-card border border-gray-600/50 text-xs text-text-primary hover:border-accent-teal/50"
                >
                  {type.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function FindingsPanel() {
  const {
    xray,
    annotation,
    analyzing,
    setAnalyzing,
    selectedToothId,
    setSelectedTooth,
    setAnnotation,
    setXRay,
    addToothMode,
    setAddToothMode,
    setPendingNewToothBbox,
    pendingNewToothBbox,
  } = useViewerStore();
  const [addToothNumber, setAddToothNumber] = useState<string>('');
  const [addToothArch, setAddToothArch] = useState<'upper' | 'lower'>('upper');
  const { updateCase } = useCaseStore();
  const [savingNotes, setSavingNotes] = useState(false);
  const [savingApproval, setSavingApproval] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const notesOnFocusRef = useRef<string>('');

  const selectedTooth = annotation?.teeth.find((t) => t.id === selectedToothId);

  const updateAnnotation = useCallback(
    async (updates: {
      teeth?: Array<{
        id: string;
        doctorNotes?: string;
        approved?: boolean;
        bbox?: { x: number; y: number; w: number; h: number };
        conditions?: ToothCondition[];
        _delete?: boolean;
      }>;
      teethAdd?: Array<{
        toothNumber: number;
        fdiNumber: string;
        arch: 'upper' | 'lower';
        bbox: { x: number; y: number; w: number; h: number };
        conditions?: ToothCondition[];
        status?: string;
      }>;
      findings?: Array<{ id: string; approved?: boolean }>;
      isDoctorApproved?: boolean;
    }) => {
      if (!xray || !annotation) return;
      try {
        const res = await api.patch<Annotation>(`/api/xrays/${xray.id}/annotation`, updates);
        setAnnotation(res.data);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to save';
        toast({ title: 'Save failed', description: message, variant: 'error' });
        throw err;
      }
    },
    [xray, annotation, setAnnotation]
  );

  const handleExport = async () => {
    if (!xray || !annotation) return;
    setExporting(true);
    try {
      const res = await api.get(`/api/xrays/${xray.id}/export`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dental-report-${Date.now()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: 'Report exported', variant: 'success' });
      if (xray.caseId) {
        updateCase(xray.caseId, { status: 'exported' }).catch(() => {});
      }
    } catch (err: unknown) {
      let message = 'Export failed';
      if (err instanceof Error) message = err.message;
      if (err && typeof err === 'object' && 'response' in err) {
        const res = (err as { response?: { data?: Blob } }).response;
        if (res?.data instanceof Blob) {
          try {
            const text = await res.data.text();
            const parsed = JSON.parse(text || '{}');
            if (parsed.error) message = parsed.error;
          } catch {
            /* use default message */
          }
        }
      }
      toast({ title: 'Export failed', description: message, variant: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const handleAnalyze = async () => {
    if (!xray) return;
    setAnalyzing(true);
    try {
      const res = await api.post<Annotation>(`/api/xrays/${xray.id}/analyze`);
      setAnnotation(res.data);
      setXRay({ ...xray, status: 'analyzed' });
      const teethCount = res.data.teeth.length;
      toast({
        title: 'Analysis complete',
        description: `${teethCount} teeth detected`,
        variant: 'success',
      });
    } catch (err: unknown) {
      let message = 'Analysis failed';
      if (err && typeof err === 'object' && 'response' in err) {
        const res = (err as { response?: { data?: { error?: string } } }).response;
        if (res?.data?.error) message = res.data.error;
      } else if (err instanceof Error) {
        message = err.message;
      }
      toast({ title: 'Analysis failed', description: message, variant: 'error' });
      setXRay({ ...xray, status: 'failed' });
    } finally {
      setAnalyzing(false);
    }
  };

  const teethWithConditions = annotation
    ? annotation.teeth.filter((t) => t.conditions.length > 0)
    : [];
  const approvedCount = annotation ? annotation.teeth.filter((t) => t.approved).length : 0;

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
      {/* Tooth detail when selected */}
      {selectedTooth && (
        <div className="p-5 border-b border-gray-600/50">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-heading text-sm font-bold text-text-primary text-center">
              Tooth #{selectedTooth.toothNumber}
              <span className="text-text-muted font-normal ml-1">
                (FDI: {selectedTooth.fdiNumber})
              </span>
            </h3>
            <div className="flex items-center gap-1">
              <button
                onClick={async () => {
                  if (!annotation || !xray) return;
                  if (!window.confirm('Remove this tooth from the annotation?')) return;
                  try {
                    await updateAnnotation({
                      teeth: [{ id: selectedTooth.id, _delete: true }],
                    });
                    setSelectedTooth(null);
                    toast({ title: 'Tooth removed', variant: 'success' });
                  } catch {
                    /* toast in updateAnnotation */
                  }
                }}
                className="p-1 rounded text-text-muted hover:text-accent-red hover:bg-accent-red/10 transition-colors"
                aria-label="Delete tooth"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setSelectedTooth(null)}
                className="text-xs text-text-muted hover:text-text-primary transition-colors duration-150"
              >
                Close
              </button>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-text-muted">Arch</span>
              <span className="text-text-primary capitalize">{selectedTooth.arch}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Status</span>
              <span className="text-text-primary capitalize">{selectedTooth.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Confidence</span>
              <span className="text-text-primary">
                {(selectedTooth.confidence * 100).toFixed(0)}%
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-gray-600/50">
            <p className="text-xs font-semibold text-text-secondary mb-2">
              Conditions
            </p>
            {selectedTooth.conditions.length > 0 ? (
              selectedTooth.conditions.map((cond, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between py-1.5 px-2 rounded-xl bg-bg-card mb-1 group"
                >
                  <span className="text-xs text-text-primary capitalize">
                    {cond.type.replace(/_/g, ' ')}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-text-muted">
                      {(cond.confidence * 100).toFixed(0)}%
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = selectedTooth.conditions.filter((_, j) => j !== i);
                        if (!annotation) return;
                        const teeth = annotation.teeth.map((t) =>
                          t.id === selectedTooth.id ? { ...t, conditions: next } : t
                        );
                        setAnnotation({ ...annotation, teeth });
                        try {
                          await updateAnnotation({
                            teeth: [{ id: selectedTooth.id, conditions: next }],
                          });
                          toast({ title: 'Condition removed', variant: 'success' });
                        } catch {
                          setAnnotation({ ...annotation, teeth: annotation.teeth });
                        }
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-text-muted hover:text-accent-red transition-all"
                      aria-label="Remove condition"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[11px] text-text-muted">None</p>
            )}
            <AddConditionButton
              selectedTooth={selectedTooth}
              annotation={annotation}
              setAnnotation={setAnnotation}
              updateAnnotation={updateAnnotation}
            />
          </div>

          {/* Doctor notes */}
          <div className="mt-3 pt-3 border-t border-gray-600/50">
            <p className="text-xs font-semibold text-text-secondary mb-1.5">Doctor Notes</p>
            <textarea
              placeholder="Add notes about this tooth..."
              rows={2}
              value={selectedTooth.doctorNotes ?? ''}
              onFocus={() => {
                notesOnFocusRef.current = selectedTooth.doctorNotes ?? '';
              }}
              onChange={(e) => {
                const value = e.target.value;
                if (!annotation) return;
                const teeth = annotation.teeth.map((t) =>
                  t.id === selectedTooth.id ? { ...t, doctorNotes: value } : t
                );
                setAnnotation({ ...annotation, teeth });
              }}
              onBlur={async () => {
                if (!selectedTooth) return;
                const notes = annotation?.teeth.find((t) => t.id === selectedTooth.id)?.doctorNotes ?? '';
                if (notes === notesOnFocusRef.current) return;
                setSavingNotes(true);
                try {
                  await updateAnnotation({
                    teeth: [{ id: selectedTooth.id, doctorNotes: notes }],
                  });
                  toast({ title: 'Notes saved', variant: 'success' });
                } catch {
                  /* toast already shown */
                } finally {
                  setSavingNotes(false);
                }
              }}
              className="w-full px-2 py-1.5 bg-bg-card border border-gray-600/50 rounded-xl text-xs text-text-primary placeholder:text-text-muted resize-none focus:outline-none focus:ring-1 focus:ring-accent-teal/50"
            />
            {savingNotes && (
              <p className="text-[10px] text-accent-teal mt-1 flex items-center gap-1">
                <LoadingSpinner size="sm" /> Saving...
              </p>
            )}
            <button
              onClick={async () => {
                if (!selectedTooth) return;
                setSavingApproval(true);
                try {
                  await updateAnnotation({
                    teeth: [{ id: selectedTooth.id, approved: !selectedTooth.approved }],
                  });
                  toast({
                    title: selectedTooth.approved ? 'Approval removed' : 'Tooth approved',
                    variant: 'success',
                  });
                } catch {
                  /* toast already shown */
                } finally {
                  setSavingApproval(false);
                }
              }}
              disabled={savingApproval}
              className={cn(
                'mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold transition-colors',
                selectedTooth.approved
                  ? 'bg-accent-teal/20 text-accent-teal border border-accent-teal/40'
                  : 'bg-bg-card border border-gray-600/50 text-text-secondary hover:border-accent-teal/50 hover:text-accent-teal'
              )}
            >
              <ThumbsUp className="w-3 h-3" />
              {selectedTooth.approved ? 'Approved' : 'Approve tooth'}
            </button>
          </div>
        </div>
      )}

      {/* Findings summary */}
      <div className="p-5 border-b border-gray-600/50">
        <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
          Findings Summary
        </h3>

        {annotation ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs">
              <AlertTriangle className="w-3.5 h-3.5 text-accent-amber" />
              <span className="text-text-secondary">
                {teethWithConditions.length} teeth need review
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <CheckCircle className="w-3.5 h-3.5 text-accent-teal" />
              <span className="text-text-secondary">{approvedCount} teeth approved</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <XCircle className="w-3.5 h-3.5 text-accent-red" />
              <span className="text-text-secondary">
                {annotation.findings.length} conditions flagged
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-6">
            <FileSearch className="w-8 h-8 text-text-muted mb-2" />
            <p className="text-xs text-text-secondary">Run AI Analysis to see findings</p>
          </div>
        )}
      </div>

      {/* Concern list */}
      {annotation && teethWithConditions.length > 0 && (
        <div className="p-5 border-b border-gray-600/50">
          <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
            Concern List
          </h3>
          <div className="space-y-1">
            {teethWithConditions.map((tooth, index) => (
              <button
                key={`${tooth.id}-${index}`}
                onClick={() => setSelectedTooth(tooth.id)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium hover:bg-bg-card transition-colors duration-150 text-left"
              >
                <div>
                  <span className="text-text-primary font-medium">
                    Tooth #{tooth.toothNumber}
                  </span>
                  <span className="text-text-muted ml-1.5">
                    {tooth.conditions[0].type.replace(/_/g, ' ')} (
                    {(tooth.conditions[0].confidence * 100).toFixed(0)}%)
                  </span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Crowding info */}
      {annotation && annotation.crowdingRegions.length > 0 && (
        <div className="p-5 border-b border-gray-600/50">
          <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
            Crowding
          </h3>
          {annotation.crowdingRegions.map((region) => (
            <div key={region.id} className="text-xs mb-2">
              <p className="text-text-primary">{region.label}</p>
              <p className="text-text-muted mt-0.5">
                {region.arch} arch · Score: {(region.score * 10).toFixed(1)}/10
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Tools */}
      {annotation && (
        <div className="p-5 border-b border-gray-600/50">
          <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
            Tools
          </h3>
          {!addToothMode ? (
            <div className="space-y-2">
              <p className="text-[11px] text-text-muted mb-2">
                Select a tooth to edit its box, add notes, or add/remove conditions. Add a missed tooth below.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!xray) return;
                  const w = xray.width || 800;
                  const h = xray.height || 600;
                  setPendingNewToothBbox({
                    x: w / 2 - 40,
                    y: h / 2 - 40,
                    w: 80,
                    h: 80,
                  });
                  setAddToothMode(true);
                  setSelectedTooth(null);
                }}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium border border-accent-teal/50 text-accent-teal hover:bg-accent-teal/10 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add missed tooth
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] text-text-secondary">
                Drag and resize the box on the image to cover the missed tooth, then confirm.
              </p>
              {pendingNewToothBbox ? (
                <>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const num = parseInt(addToothNumber, 10);
                        if (!xray || !annotation || !pendingNewToothBbox || Number.isNaN(num) || num < 1 || num > 32) {
                          toast({ title: 'Enter tooth number (1–32)', variant: 'error' });
                          return;
                        }
                        const fdiMap: Record<number, string> = {
                          1: '18', 2: '17', 3: '16', 4: '15', 5: '14', 6: '13', 7: '12', 8: '11',
                          9: '21', 10: '22', 11: '23', 12: '24', 13: '25', 14: '26', 15: '27', 16: '28',
                          17: '38', 18: '37', 19: '36', 20: '35', 21: '34', 22: '33', 23: '32', 24: '31',
                          25: '41', 26: '42', 27: '43', 28: '44', 29: '45', 30: '46', 31: '47', 32: '48',
                        };
                        updateAnnotation({
                          teethAdd: [{
                            toothNumber: num,
                            fdiNumber: fdiMap[num] || String(num),
                            arch: addToothArch,
                            bbox: pendingNewToothBbox,
                          }],
                        })
                          .then(() => {
                            setAddToothMode(false);
                            setPendingNewToothBbox(null);
                            setAddToothNumber('');
                            toast({ title: 'Tooth added', variant: 'success' });
                          })
                          .catch(() => {});
                      }}
                      className="flex-1 py-2 rounded-xl text-xs font-bold bg-accent-teal text-black hover:opacity-90"
                    >
                      Add tooth
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddToothMode(false);
                        setPendingNewToothBbox(null);
                        setAddToothNumber('');
                      }}
                      className="py-2 px-3 rounded-xl text-xs font-medium border border-gray-600/50 text-text-muted hover:text-text-primary"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-text-muted mb-0.5">Tooth # (1–32)</label>
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={addToothNumber}
                        onChange={(e) => setAddToothNumber(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-bg-card border border-gray-600/50 text-xs text-text-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-text-muted mb-0.5">Arch</label>
                      <select
                        value={addToothArch}
                        onChange={(e) => setAddToothArch(e.target.value as 'upper' | 'lower')}
                        className="w-full px-2 py-1.5 rounded-lg bg-bg-card border border-gray-600/50 text-xs text-text-primary"
                      >
                        <option value="upper">Upper</option>
                        <option value="lower">Lower</option>
                      </select>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAddToothMode(false)}
                    className="flex-1 py-2 rounded-xl text-xs font-medium border border-gray-600/50"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI Status */}
      <div className="p-5 border-b border-gray-600/50">
        <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
          AI Status
        </h3>
        <div className="flex items-center gap-2 text-xs mb-3">
          <div
            className={`w-2 h-2 rounded-full ${
              xray?.status === 'analyzed'
                ? 'bg-accent-teal'
                : xray?.status === 'processing'
                  ? 'bg-accent-amber animate-pulse'
                  : xray?.status === 'failed'
                    ? 'bg-accent-red'
                    : 'bg-text-muted'
            }`}
          />
          <span className="text-text-secondary capitalize">
            {xray?.status || 'Not analyzed'}
          </span>
          {annotation?.processingTime && (
            <span className="text-text-muted ml-auto">
              {annotation.processingTime}ms
            </span>
          )}
        </div>
        <button
          onClick={handleAnalyze}
          disabled={analyzing || xray?.status === 'analyzed'}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-accent-teal text-black text-xs font-bold rounded-xl hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity duration-150"
        >
          {analyzing ? (
            <>
              <LoadingSpinner size="sm" />
              Analyzing...
            </>
          ) : xray?.status === 'analyzed' ? (
            <>
              <CheckCircle className="w-3.5 h-3.5" />
              Analysis Complete
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Run AI Analysis
            </>
          )}
        </button>
        {annotation && xray?.status === 'analyzed' && (
          <button
            onClick={async () => {
              setSavingReview(true);
              try {
                await updateAnnotation({ isDoctorApproved: !annotation.isDoctorApproved });
                toast({
                  title: annotation.isDoctorApproved ? 'Review status removed' : 'Marked as reviewed',
                  description: annotation.isDoctorApproved ? undefined : 'This case will be used for model improvement.',
                  variant: 'success',
                });
              } catch {
                /* toast already shown */
              } finally {
                setSavingReview(false);
              }
            }}
            disabled={savingReview}
            className={cn(
              'mt-2 w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-colors',
              annotation.isDoctorApproved
                ? 'bg-accent-teal/20 text-accent-teal border border-accent-teal/40'
                : 'border border-accent-teal/60 text-accent-teal hover:bg-accent-teal/10'
            )}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            {annotation.isDoctorApproved ? 'Reviewed' : 'Mark as reviewed'}
          </button>
        )}
      </div>

      {/* Export */}
      <div className="p-5">
        <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider mb-3">
          Export
        </h3>
        <button
          onClick={handleExport}
          disabled={exporting || !annotation || xray?.status !== 'analyzed'}
          className={cn(
            'w-full flex items-center justify-center gap-2 py-2 border text-xs font-bold rounded-xl transition-colors',
            exporting || !annotation || xray?.status !== 'analyzed'
              ? 'border-gray-600/50 text-text-muted opacity-50 cursor-not-allowed'
              : 'border-accent-teal/60 text-accent-teal hover:bg-accent-teal/10'
          )}
        >
          {exporting ? (
            <>
              <LoadingSpinner size="sm" />
              Generating...
            </>
          ) : (
            <>
              <FileText className="w-3.5 h-3.5" />
              Export Report
            </>
          )}
        </button>
      </div>
    </div>
  );
}
