import { useEffect, useState } from 'react';
import { Users, FolderOpen, ScanLine, AlertTriangle, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import api from '../lib/axios';
interface StatCard {
  key: string;
  label: string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
}

const statCards: StatCard[] = [
  { key: 'totalPatients', label: 'Total Patients', icon: Users, color: 'text-accent-teal', bgColor: 'bg-accent-teal/10' },
  { key: 'casesThisMonth', label: 'Cases This Month', icon: FolderOpen, color: 'text-accent-blue', bgColor: 'bg-accent-blue/10' },
  { key: 'xraysAnalyzed', label: 'X-Rays Analyzed', icon: ScanLine, color: 'text-accent-amber', bgColor: 'bg-accent-amber/10' },
  { key: 'findingsFlagged', label: 'Findings Flagged', icon: AlertTriangle, color: 'text-accent-red', bgColor: 'bg-accent-red/10' },
];

interface ReportSummary {
  totalPatients: number;
  casesThisMonth: number;
  xraysAnalyzed: number;
  findingsFlagged: number;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<ReportSummary>('/api/reports/summary')
      .then((res) => setSummary(res.data))
      .catch(() => setSummary(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-text-primary">Dashboard</h1>
        <p className="text-text-secondary text-sm mt-1">Overview of your dental practice</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((stat) => (
          <div
            key={stat.key}
            className="bg-bg-card border border-border rounded-xl p-5 hover:border-border/80 transition-colors duration-150"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-text-secondary text-sm">{stat.label}</span>
              <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', stat.bgColor, stat.color)}>
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
            <p className="font-heading text-3xl font-bold text-text-primary">
              {loading ? '—' : String(summary?.[stat.key as keyof ReportSummary] ?? 0)}
            </p>
          </div>
        ))}
      </div>

      {/* Empty State CTA */}
      <div className="bg-bg-card border border-border border-dashed rounded-xl p-12 flex flex-col items-center justify-center text-center">
        {/* Tooth illustration */}
        <div className="w-20 h-20 rounded-full bg-bg-secondary flex items-center justify-center mb-6">
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            className="text-text-muted"
          >
            <path
              d="M12 2C9.5 2 7.5 3.5 7 5.5C6.5 7.5 5 8.5 4 10C3 11.5 3 13.5 4 15C5 16.5 5.5 18 6 20C6.5 22 8 22 9 20.5C10 19 11 18 12 18C13 18 14 19 15 20.5C16 22 17.5 22 18 20C18.5 18 19 16.5 20 15C21 13.5 21 11.5 20 10C19 8.5 17.5 7.5 17 5.5C16.5 3.5 14.5 2 12 2Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="12"
              y="14"
              textAnchor="middle"
              fill="currentColor"
              fontSize="8"
              fontWeight="bold"
            >
              ?
            </text>
          </svg>
        </div>

        <h3 className="font-heading text-lg font-semibold text-text-primary mb-2">
          No X-rays analyzed yet
        </h3>
        <p className="text-text-secondary text-sm max-w-md mb-6">
          Start by adding a patient and uploading your first dental X-ray.
          Our AI will detect teeth, identify conditions, and generate annotations.
        </p>
        <button
          onClick={() => navigate('/patients')}
          className="flex items-center gap-2 px-5 py-2.5 bg-accent-teal text-bg-primary font-semibold text-sm rounded-lg hover:opacity-90 transition-opacity duration-150"
        >
          <Upload className="w-4 h-4" />
          Get Started
        </button>
      </div>
    </div>
  );
}
