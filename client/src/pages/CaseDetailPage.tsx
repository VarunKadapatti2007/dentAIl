import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  Calendar,
  FileText,
  Image,
  Clock,
  CheckCircle,
  Upload,
} from 'lucide-react';
import { useCaseStore } from '../store/caseStore';
import { XRayUpload } from '../components/viewer/XRayUpload';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';

const statusColors: Record<string, string> = {
  pending: 'bg-text-muted/20 text-text-muted',
  analyzed: 'bg-accent-blue/20 text-accent-blue',
  reviewed: 'bg-accent-teal/20 text-accent-teal',
  exported: 'bg-accent-teal/20 text-accent-teal',
};

const statusIcons: Record<string, React.ReactNode> = {
  pending: <Clock className="w-4 h-4" />,
  analyzed: <FileText className="w-4 h-4" />,
  reviewed: <CheckCircle className="w-4 h-4" />,
  exported: <CheckCircle className="w-4 h-4" />,
};

export function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { selectedCase, caseXrays, loading, fetchCase, fetchCaseXrays } = useCaseStore();
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    if (id) {
      fetchCase(id);
      fetchCaseXrays(id);
    }
  }, [id, fetchCase, fetchCaseXrays]);

  if (loading || !selectedCase) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const patient = selectedCase.patient;

  return (
    <div className="max-w-5xl mx-auto w-full">
      <button
        onClick={() => navigate('/cases')}
        className="flex items-center gap-2 text-text-secondary hover:text-text-primary text-sm mb-8 transition-colors duration-150"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Cases
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Case header */}
          <div className="bg-bg-card border border-gray-600/50 rounded-xl p-8 min-h-[120px]">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h1 className="font-heading text-xl font-bold text-text-primary">{selectedCase.title}</h1>
                <p className="text-text-muted text-xs mt-1">Case ID: {selectedCase.id}</p>
              </div>
              <span
                className={cn(
                  'text-xs px-3 py-1 rounded-full font-medium capitalize flex items-center gap-1.5',
                  statusColors[selectedCase.status]
                )}
              >
                {statusIcons[selectedCase.status]}
                {selectedCase.status}
              </span>
            </div>

            {selectedCase.notes && (
              <div className="mt-4 pt-4 border-t border-gray-600/50">
                <p className="text-xs text-text-muted mb-1">Notes</p>
                <p className="text-sm text-text-secondary">{selectedCase.notes}</p>
              </div>
            )}
          </div>

          {/* Patient info */}
          {patient && (
            <div className="bg-bg-card border border-gray-600/50 rounded-xl p-6 min-h-[140px]">
              <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
                <User className="w-4 h-4 text-accent-teal" />
                Patient Information
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-text-muted">Name:</span>{' '}
                  <span className="text-text-primary">{patient.name}</span>
                </div>
                <div>
                  <span className="text-text-muted">Age:</span>{' '}
                  <span className="text-text-primary">{patient.age} yrs</span>
                </div>
                <div>
                  <span className="text-text-muted">Gender:</span>{' '}
                  <span className="text-text-primary capitalize">{patient.gender}</span>
                </div>
                <div>
                  <span className="text-text-muted">Phone:</span>{' '}
                  <span className="text-text-primary">{patient.phone}</span>
                </div>
              </div>
            </div>
          )}

          {/* X-rays section */}
          <div className="bg-bg-card border border-gray-600/50 rounded-xl p-6 min-h-[140px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                <Image className="w-4 h-4 text-accent-teal" />
                X-Rays ({caseXrays.length})
              </h3>
              <button
                onClick={() => setShowUpload(true)}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-accent-teal text-black text-xs font-bold rounded-xl hover:opacity-90 transition-opacity duration-150"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload X-Ray
              </button>
            </div>

            {caseXrays.length === 0 ? (
              <div
                className="border border-gray-600/50 border-dashed rounded-xl p-8 text-center cursor-pointer hover:border-accent-teal/30 transition-colors duration-150"
                onClick={() => setShowUpload(true)}
              >
                <Image className="w-8 h-8 text-text-muted mx-auto mb-2" />
                <p className="text-text-secondary text-sm">No X-rays uploaded yet</p>
                <p className="text-text-muted text-xs mt-1">Click to upload your first X-ray</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {caseXrays.map((xray) => (
                  <button
                    key={xray.id}
                    onClick={() => navigate(`/viewer/${xray.id}`)}
                    className="aspect-square bg-bg-secondary border border-gray-600/50 rounded-xl overflow-hidden cursor-pointer hover:border-accent-teal/30 transition-colors duration-150 relative group"
                  >
                    <img
                      src={xray.imageUrl}
                      alt="X-ray"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-150 flex items-center justify-center">
                      <span className="text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                        Open Viewer
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Timeline */}
        <div>
          <div className="bg-bg-card border border-gray-600/50 rounded-xl p-6 min-h-[140px]">
            <h3 className="text-sm font-semibold text-text-primary mb-4 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-accent-teal" />
              Timeline
            </h3>

            <div className="space-y-4">
              <TimelineItem
                label="Case Created"
                date={selectedCase.createdAt?.toDate ? selectedCase.createdAt.toDate().toLocaleString() : 'N/A'}
                active
              />
              {selectedCase.status !== 'pending' && (
                <TimelineItem
                  label="AI Analysis Complete"
                  date={selectedCase.updatedAt?.toDate ? selectedCase.updatedAt.toDate().toLocaleString() : ''}
                  active={selectedCase.status === 'analyzed' || selectedCase.status === 'reviewed' || selectedCase.status === 'exported'}
                />
              )}
              {(selectedCase.status === 'reviewed' || selectedCase.status === 'exported') && (
                <TimelineItem
                  label="Doctor Reviewed"
                  date=""
                  active
                />
              )}
              {selectedCase.status === 'exported' && (
                <TimelineItem
                  label="Report Exported"
                  date=""
                  active
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Upload modal */}
      <XRayUpload
        open={showUpload}
        onOpenChange={setShowUpload}
        caseId={selectedCase.id}
        patientId={selectedCase.patientId}
      />
    </div>
  );
}

function TimelineItem({ label, date, active }: { label: string; date: string; active: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex flex-col items-center">
        <div
          className={cn(
            'w-3 h-3 rounded-full border-2 mt-0.5',
            active ? 'bg-accent-teal border-accent-teal' : 'border-gray-600/50 bg-bg-secondary'
          )}
        />
        <div className="w-px h-6 bg-border" />
      </div>
      <div>
        <p className={cn('text-sm font-medium', active ? 'text-text-primary' : 'text-text-muted')}>
          {label}
        </p>
        {date && <p className="text-xs text-text-muted">{date}</p>}
      </div>
    </div>
  );
}
