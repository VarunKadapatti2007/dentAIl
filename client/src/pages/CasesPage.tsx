import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderOpen, RefreshCw, Eye } from 'lucide-react';
import { useCaseStore } from '../store/caseStore';
import { usePatientStore } from '../store/patientStore';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { cn } from '../lib/utils';

const statusColors: Record<string, string> = {
  pending: 'bg-text-muted/20 text-text-muted',
  analyzed: 'bg-accent-blue/20 text-accent-blue',
  reviewed: 'bg-accent-teal/20 text-accent-teal',
  exported: 'bg-accent-teal/20 text-accent-teal',
};

export function CasesPage() {
  const navigate = useNavigate();
  const { cases, loading, error, fetchCases } = useCaseStore();
  const { patients, fetchPatients } = usePatientStore();

  useEffect(() => {
    fetchCases();
    fetchPatients();
  }, [fetchCases, fetchPatients]);

  const getPatientName = (patientId: string): string => {
    const patient = patients.find((p) => p.id === patientId);
    return patient?.name || 'Unknown Patient';
  };

  return (
    <div className="max-w-6xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
        <div className="text-center">
          <h1 className="font-heading text-2xl font-bold text-text-primary">Cases</h1>
          <p className="text-text-secondary text-sm mt-1 font-medium">
            {cases.length} case{cases.length !== 1 ? 's' : ''} total
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      ) : error ? (
        <div className="bg-bg-card border border-gray-600/50 rounded-xl p-12 flex flex-col items-center justify-center text-center min-h-[200px]">
          <p className="text-accent-red text-sm mb-4">{error}</p>
          <button
            onClick={() => fetchCases()}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-bg-secondary border border-gray-600/50 rounded-xl text-text-secondary text-sm font-medium hover:text-text-primary transition-colors duration-150"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      ) : cases.length === 0 ? (
        <div className="bg-bg-card border border-gray-600/50 border-dashed rounded-xl p-12 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-bg-secondary flex items-center justify-center mb-4">
            <FolderOpen className="w-8 h-8 text-text-muted" />
          </div>
          <h3 className="font-heading text-lg font-bold text-text-primary mb-2">No cases yet</h3>
          <p className="text-text-secondary text-sm max-w-md mb-4 font-medium text-center">
            Create a case from a patient's detail page to start tracking dental analyses.
          </p>
          <button
            onClick={() => navigate('/patients')}
            className="px-5 py-3 bg-accent-teal text-black font-bold text-sm rounded-xl hover:opacity-90 transition-opacity duration-150"
          >
            Go to Patients
          </button>
        </div>
      ) : (
        <div className="bg-bg-card border border-gray-600/50 rounded-xl overflow-hidden min-h-[200px]">
          {/* Table header */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-6 py-4 border-b border-gray-600/50 bg-bg-secondary text-xs font-medium text-text-muted uppercase tracking-wider">
            <div className="col-span-3">Patient</div>
            <div className="col-span-3">Case Title</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-2">Created</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          {/* Table rows */}
          {cases.map((c) => (
            <div
              key={c.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 px-6 py-5 border-b border-gray-600/50 last:border-b-0 hover:bg-bg-secondary/50 transition-colors duration-150 cursor-pointer"
              onClick={() => navigate(`/cases/${c.id}`)}
            >
              <div className="sm:col-span-3">
                <span className="sm:hidden text-xs text-text-muted">Patient: </span>
                <span className="text-sm text-text-primary font-medium">{getPatientName(c.patientId)}</span>
              </div>
              <div className="sm:col-span-3">
                <span className="sm:hidden text-xs text-text-muted">Title: </span>
                <span className="text-sm text-text-secondary">{c.title}</span>
              </div>
              <div className="sm:col-span-2">
                <span
                  className={cn(
                    'inline-block text-xs px-2 py-1 rounded-full font-medium capitalize',
                    statusColors[c.status] || 'bg-border text-text-muted'
                  )}
                >
                  {c.status}
                </span>
              </div>
              <div className="sm:col-span-2 text-sm text-text-muted">
                <span className="sm:hidden text-xs text-text-muted">Created: </span>
                {c.createdAt?.toDate ? c.createdAt.toDate().toLocaleDateString() : 'N/A'}
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/cases/${c.id}`);
                  }}
                  className="flex items-center gap-1 text-xs text-accent-teal hover:underline"
                >
                  <Eye className="w-3.5 h-3.5" />
                  View
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
