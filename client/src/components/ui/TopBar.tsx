import { Bell } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export function TopBar() {
  const { doctorProfile } = useAuth();

  const initials = doctorProfile?.name
    ? doctorProfile.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '??';

  return (
    <header className="h-14 border-b border-border bg-bg-secondary flex items-center justify-end px-4 sm:px-6 flex-shrink-0">
      <div className="flex items-center gap-4">
        {/* Notification bell */}
        <button
          className="relative p-2 text-text-muted hover:text-text-secondary transition-colors duration-150 rounded-lg hover:bg-bg-card"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
        </button>

        {/* Divider */}
        <div className="w-px h-6 bg-border" />

        {/* User info */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:block text-right">
            <p className="text-sm font-medium text-text-primary leading-tight">
              {doctorProfile?.name || 'Doctor'}
            </p>
            <p className="text-xs text-text-muted leading-tight">
              {doctorProfile?.clinic || 'Clinic'}
            </p>
          </div>
          <div className="w-8 h-8 rounded-full bg-accent-teal/20 flex items-center justify-center">
            <span className="text-xs font-semibold text-accent-teal">{initials}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
