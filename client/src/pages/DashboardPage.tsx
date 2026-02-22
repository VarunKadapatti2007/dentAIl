import { useEffect, useState } from 'react';
import { Users, FolderOpen, AlertTriangle } from 'lucide-react';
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
  { key: 'findingsFlagged', label: 'Findings Flagged', icon: AlertTriangle, color: 'text-accent-red', bgColor: 'bg-accent-red/10' },
];

interface ReportSummary {
  totalPatients: number;
  casesThisMonth: number;
  findingsFlagged: number;
}

export function DashboardPage() {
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
    <div className="max-w-6xl mx-auto w-full font-body">
      <div className="mb-10 text-center">
        <h1 className="font-heading text-4xl font-bold text-text-primary">Dashboard</h1>
        <p className="text-text-secondary text-base mt-2 font-semibold">Overview of your dental practice</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {statCards.map((stat) => (
          <div
            key={stat.key}
            className="bg-bg-card border border-gray-600/50 rounded-xl p-8 min-h-[160px] shadow-lg shadow-black/30 hover:shadow-xl hover:shadow-black/40 transition-shadow duration-200"
          >
            <div className="flex items-start gap-4">
              <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0', stat.bgColor, stat.color)}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-text-secondary text-base font-semibold leading-tight">{stat.label}</span>
                <p className="font-heading text-4xl font-bold text-text-primary mt-3">
                  {loading ? '—' : String(summary?.[stat.key as keyof ReportSummary] ?? 0)}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
