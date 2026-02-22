import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Patient } from '../../types';

interface PatientCardProps {
  patient: Patient;
}

const avatarColors = [
  'bg-accent-teal/20 text-accent-teal',
  'bg-accent-blue/20 text-accent-blue',
  'bg-accent-amber/20 text-accent-amber',
  'bg-purple-500/20 text-purple-400',
  'bg-pink-500/20 text-pink-400',
  'bg-accent-teal/20 text-accent-teal',
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function PatientCard({ patient }: PatientCardProps) {
  const navigate = useNavigate();
  const colorClass = getAvatarColor(patient.name);
  const initials = getInitials(patient.name);

  return (
    <button
      onClick={() => navigate(`/patients/${patient.id}`)}
      className="w-full bg-bg-card border border-gray-600/50 rounded-xl p-6 min-h-[120px] hover:border-accent-teal/30 transition-colors duration-150 text-left group"
    >
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${colorClass}`}>
          <span className="text-sm font-bold">{initials}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-text-primary truncate">{patient.name}</h3>
            <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-accent-teal transition-colors duration-150 flex-shrink-0" />
          </div>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs font-medium text-text-secondary">{patient.age} yrs</span>
            <span className="text-text-muted">·</span>
            <span className="text-xs font-medium text-text-secondary capitalize">{patient.gender}</span>
          </div>
          <p className="text-xs text-text-muted mt-2 truncate">{patient.phone}</p>
        </div>
      </div>
    </button>
  );
}
