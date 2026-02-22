import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FolderOpen,
  ScanLine,
  BarChart3,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Cpu,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuth } from '../../hooks/useAuth';
import api from '../../lib/axios';

interface NavItem {
  label: string;
  icon: React.ReactNode;
  path: string;
  disabled?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" />, path: '/' },
  { label: 'Patients', icon: <Users className="w-5 h-5" />, path: '/patients' },
  { label: 'Cases', icon: <FolderOpen className="w-5 h-5" />, path: '/cases' },
  { label: 'Reports', icon: <BarChart3 className="w-5 h-5" />, path: '/reports' },
  { label: 'Settings', icon: <Settings className="w-5 h-5" />, path: '/settings' },
];

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modelLastTrained, setModelLastTrained] = useState<string | null>(null);
  const { logout, doctorProfile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get<{ lastTrainedAt: string | null }>('/api/reports/model-status')
      .then((res) => setModelLastTrained(res.data.lastTrainedAt ?? null))
      .catch(() => setModelLastTrained(null));
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="w-8 h-8 bg-accent-teal/20 rounded-xl flex items-center justify-center flex-shrink-0">
          <ScanLine className="w-4 h-4 text-accent-teal" />
        </div>
        {!collapsed && (
          <span className="font-heading text-lg font-bold text-text-primary whitespace-nowrap">
            Dental<span className="text-accent-teal">AI</span>
          </span>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 py-5 px-3 space-y-2">
        {navItems.map((item) => (
          <NavLink
            key={`${item.path}-${item.label}`}
            to={item.disabled ? '#' : item.path}
            onClick={(e) => {
              if (item.disabled) e.preventDefault();
              setMobileOpen(false);
            }}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors duration-150',
                item.disabled
                  ? 'text-text-muted cursor-not-allowed opacity-50'
                  : isActive
                    ? 'bg-accent-teal/10 text-accent-teal'
                    : 'text-text-secondary hover:bg-bg-card hover:text-text-primary'
              )
            }
            end={item.path === '/'}
          >
            {item.icon}
            {!collapsed && <span className="whitespace-nowrap">{item.label}</span>}
            {!collapsed && item.disabled && (
              <span className="ml-auto text-[10px] bg-border px-1.5 py-0.5 rounded-xl text-text-muted">
                Soon
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Model status */}
      {!collapsed && (
        <div className="px-4 py-3 mx-3 mb-2 rounded-xl bg-bg-card border border-gray-600/50">
          <div className="flex items-center gap-2 mb-1">
            <Cpu className="w-4 h-4 text-accent-teal flex-shrink-0" />
            <span className="text-xs font-bold text-text-muted uppercase tracking-wider">Model</span>
          </div>
          <p className="text-xs text-text-secondary">
            {modelLastTrained
              ? `Last improved ${formatRelativeTime(modelLastTrained)}`
              : 'Not yet improved'}
          </p>
        </div>
      )}

      {/* User / Logout */}
      <div className="border-t border-gray-600/50 p-4">
        {!collapsed && doctorProfile && (
          <div className="px-2 mb-3">
            <p className="text-sm font-bold text-text-primary truncate">{doctorProfile.name}</p>
            <p className="text-xs font-medium text-text-muted truncate">{doctorProfile.clinic}</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-text-secondary hover:bg-accent-red/10 hover:text-accent-red transition-colors duration-150 w-full"
          aria-label="Sign out"
        >
          <LogOut className="w-5 h-5" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>

      {/* Collapse toggle (desktop only) */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="hidden md:flex items-center justify-center py-3 border-t border-gray-600/50 text-text-muted hover:text-text-secondary transition-colors duration-150"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>
    </div>
  );

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed top-5 left-5 z-50 p-3 bg-bg-card border border-gray-600/50 rounded-xl text-text-secondary"
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute left-0 top-0 bottom-0 w-64 bg-bg-secondary border-r border-gray-600/50 shadow-[4px_0_12px_rgba(0,0,0,0.25)] z-50 overflow-y-auto">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-text-muted hover:text-text-primary"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col bg-bg-secondary border-r border-gray-600/50 transition-all duration-300 flex-shrink-0 shadow-[4px_0_12px_rgba(0,0,0,0.25)]',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
