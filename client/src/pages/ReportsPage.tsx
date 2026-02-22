import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FolderOpen,
  AlertTriangle,
  FileText,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import api from '../lib/axios';
import { cn } from '../lib/utils';

interface ReportSummary {
  totalPatients: number;
  casesThisMonth: number;
  findingsFlagged: number;
  exportedCases: number;
  totalCases: number;
}

interface ExportItem {
  id: string;
  title: string;
  patientId: string;
  patientName: string;
  updatedAt: unknown;
}

const statCards = [
  {
    key: 'totalPatients' as const,
    label: 'Total Patients',
    icon: Users,
    color: 'text-accent-teal',
    bgColor: 'bg-accent-teal/10',
  },
  {
    key: 'casesThisMonth' as const,
    label: 'Cases This Month',
    icon: FolderOpen,
    color: 'text-accent-blue',
    bgColor: 'bg-accent-blue/10',
  },
  {
    key: 'findingsFlagged' as const,
    label: 'Findings Flagged',
    icon: AlertTriangle,
    color: 'text-accent-red',
    bgColor: 'bg-accent-red/10',
  },
  {
    key: 'exportedCases' as const,
    label: 'Reports Exported',
    icon: FileText,
    color: 'text-accent-teal',
    bgColor: 'bg-accent-teal/10',
  },
];

function formatExportDate(t: unknown): string {
  if (!t) return '—';
  if (typeof t === 'object' && t !== null && '_seconds' in t) {
    return new Date((t as { _seconds: number })._seconds * 1000).toLocaleDateString();
  }
  if (typeof t === 'string' || typeof t === 'number') {
    return new Date(t).toLocaleDateString();
  }
  return '—';
}

export function ReportsPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [exports, setExports] = useState<ExportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const [summaryRes, exportsRes] = await Promise.all([
          api.get<ReportSummary>('/api/reports/summary'),
          api.get<ExportItem[]>('/api/reports/exports'),
        ]);
        if (!cancelled) {
          setSummary(summaryRes.data);
          setExports(exportsRes.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load reports');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchData();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <LoadingSpinner size="lg" />
          <p className="text-text-secondary text-sm">Loading reports...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="mb-10 text-center">
          <h1 className="font-heading text-2xl font-bold text-text-primary">Reports</h1>
          <p className="text-text-secondary text-sm mt-1 font-medium">Analytics and export history</p>
        </div>
        <div className="bg-bg-card border border-accent-red/30 rounded-xl p-8 text-center">
          <AlertTriangle className="w-12 h-12 text-accent-red mx-auto mb-3" />
          <p className="text-text-primary font-bold mb-1 text-center">Failed to load reports</p>
          <p className="text-text-muted text-sm font-medium text-center">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-text-primary">Reports</h1>
        <p className="text-text-secondary text-sm mt-1">Analytics and export history</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 mb-10">
        {statCards.map((stat) => (
          <div
            key={stat.key}
            className="bg-bg-card border border-gray-600/50 rounded-xl p-8 min-h-[160px] hover:border-accent-teal/30 transition-colors duration-150"
          >
            <div className="flex items-start gap-4">
              <div
                className={cn(
                  'w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0',
                  stat.bgColor,
                  stat.color
                )}
              >
                <stat.icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-text-secondary text-sm font-medium leading-tight">{stat.label}</span>
                <p className="font-heading text-2xl font-bold text-text-primary mt-3">
                  {summary ? String(summary[stat.key]) : '0'}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Exports */}
      <section className="bg-bg-card border border-gray-600/50 rounded-xl overflow-hidden min-h-[200px]">
        <div className="px-8 py-5 border-b border-gray-600/50 flex items-center gap-3">
          <FileText className="w-5 h-5 text-accent-teal" />
          <h2 className="font-heading text-lg font-bold text-text-primary">
            Recent Exported Reports
          </h2>
        </div>
        <div className="divide-y divide-border">
          {exports.length === 0 ? (
            <div className="px-8 py-16 text-center">
              <Calendar className="w-12 h-12 text-text-muted mx-auto mb-3" />
              <p className="text-text-secondary text-sm font-medium text-center">No reports exported yet</p>
              <p className="text-text-muted text-xs mt-1">
                Export a report from the X-Ray Viewer after analysis
              </p>
              <Link
                to="/cases"
                className="inline-flex items-center gap-2 mt-4 text-accent-teal text-sm font-medium hover:underline"
              >
                Go to Cases
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            exports.map((exp) => (
              <Link
                key={exp.id}
                to={`/cases/${exp.id}`}
                className="flex items-center justify-between px-8 py-5 hover:bg-bg-secondary transition-colors"
              >
                <div>
                  <p className="font-medium text-text-primary">{exp.title}</p>
                  <p className="text-xs text-text-muted">{exp.patientName}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-text-muted">
                    {formatExportDate(exp.updatedAt)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-text-muted" />
                </div>
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
