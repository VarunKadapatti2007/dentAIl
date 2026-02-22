import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useViewerStore } from '../store/viewerStore';
import { XRayCanvas } from '../components/viewer/XRayCanvas';
import { LayerPanel } from '../components/viewer/LayerPanel';
import { FindingsPanel } from '../components/viewer/FindingsPanel';
import { ScanningOverlay } from '../components/viewer/ScanningOverlay';
import { ViewerControls } from '../components/viewer/ViewerControls';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import api from '../lib/axios';
import { cn } from '../lib/utils';
import type { Annotation } from '../types';

interface XRayResponse {
  id: string;
  caseId: string;
  patientId: string;
  doctorId: string;
  imageUrl: string;
  imagePath: string;
  xrayType: string;
  width: number;
  height: number;
  status: string;
  case?: { title: string } | null;
  patient?: { name: string } | null;
}

export function ViewerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { xray, annotation, analyzing, setXRay, setAnnotation } = useViewerStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [caseTitle, setCaseTitle] = useState('');
  const [patientName, setPatientName] = useState('');
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setAnnotation(null);

    api
      .get<XRayResponse>(`/api/xrays/${id}`)
      .then((res) => {
        const data = res.data;
        setXRay({
          id: data.id,
          caseId: data.caseId,
          patientId: data.patientId,
          doctorId: data.doctorId,
          imageUrl: data.imageUrl,
          imagePath: data.imagePath,
          xrayType: data.xrayType as 'panoramic' | 'periapical' | 'bitewing' | 'cephalometric',
          width: data.width,
          height: data.height,
          status: data.status as 'uploaded' | 'processing' | 'analyzed' | 'failed',
          createdAt: null as never,
        });
        setCaseTitle(data.case?.title || 'Unknown Case');
        setPatientName(data.patient?.name || 'Unknown Patient');
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Failed to load X-ray';
        setError(message);
      })
      .finally(() => setLoading(false));
  }, [id, setXRay, setAnnotation]);

  // Load existing annotation when xray is already analyzed
  useEffect(() => {
    if (!xray || xray.status !== 'analyzed' || annotation) return;
    api
      .get<Annotation>(`/api/xrays/${id}/annotation`)
      .then((res) => setAnnotation(res.data))
      .catch(() => {});
  }, [id, xray, annotation, setAnnotation]);

  const updateCanvasSize = useCallback(() => {
    if (canvasContainerRef.current) {
      const rect = canvasContainerRef.current.getBoundingClientRect();
      setCanvasSize({ width: rect.width, height: rect.height });
    }
  }, []);

  useEffect(() => {
    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, [updateCanvasSize]);

  // Also update on loading change (container becomes visible)
  useEffect(() => {
    if (!loading) {
      // Small delay to let DOM render
      const timer = setTimeout(updateCanvasSize, 50);
      return () => clearTimeout(timer);
    }
  }, [loading, updateCanvasSize]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <LoadingSpinner size="lg" />
          <p className="text-text-secondary text-sm font-medium text-center">Loading X-ray...</p>
        </div>
      </div>
    );
  }

  if (error || !xray) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="text-accent-red text-sm mb-4">{error || 'X-ray not found'}</p>
          <button
            onClick={() => navigate('/cases')}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-bg-card border border-gray-600/50 rounded-xl text-text-secondary text-sm font-medium hover:text-text-primary transition-colors duration-150 mx-auto"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Cases
          </button>
        </div>
      </div>
    );
  }

  const statusColor =
    xray.status === 'analyzed'
      ? 'bg-accent-teal/20 text-accent-teal'
      : xray.status === 'processing'
        ? 'bg-accent-amber/20 text-accent-amber'
        : xray.status === 'failed'
          ? 'bg-accent-red/20 text-accent-red'
          : 'bg-text-muted/20 text-text-muted';

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top info bar */}
      <div className="flex items-center gap-2.5 px-3 py-1.5 bg-bg-secondary border-b border-gray-600/50 flex-shrink-0">
        <button
          onClick={() => navigate(-1)}
          className="p-1 text-text-muted hover:text-text-primary transition-colors duration-150"
          aria-label="Go back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-border" />
        <span className="text-xs text-text-primary font-medium truncate">{patientName}</span>
        <span className="text-text-muted text-[10px]">|</span>
        <span className="text-xs text-text-secondary truncate">{caseTitle}</span>
        <span className="text-text-muted text-[10px]">|</span>
        <span className="text-[11px] text-text-muted capitalize">{xray.xrayType}</span>
        <span
          className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize ml-auto', statusColor)}
        >
          {xray.status}
        </span>
      </div>

      {/* Main content area */}
      <div className="flex flex-1 min-h-0">
        {/* Left panel */}
        <div className="hidden lg:block w-64 bg-bg-secondary border-r border-gray-600/50 flex-shrink-0">
          <LayerPanel />
        </div>

        {/* Canvas area */}
        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          <div
            ref={canvasContainerRef}
            className="flex-1 min-h-0 bg-bg-primary overflow-hidden relative"
          >
            <ErrorBoundary>
              {canvasSize.width > 0 && canvasSize.height > 0 && (
                <XRayCanvas
                  containerWidth={canvasSize.width}
                  containerHeight={canvasSize.height}
                />
              )}
            </ErrorBoundary>
            {analyzing && <ScanningOverlay />}
          </div>
          <div className="flex-shrink-0">
            <ViewerControls />
          </div>
        </div>

        {/* Right panel - scrollable */}
        <div className="hidden lg:flex lg:flex-col w-72 bg-bg-secondary border-l border-gray-600/50 flex-shrink-0 min-h-0">
          <FindingsPanel />
        </div>
      </div>
    </div>
  );
}
