import { useState } from 'react';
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
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuth } from '../../hooks/useAuth';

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

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { logout, doctorProfile } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-border">
        <div className="w-8 h-8 bg-accent-teal/20 rounded-lg flex items-center justify-center flex-shrink-0">
          <ScanLine className="w-4 h-4 text-accent-teal" />
        </div>
        {!collapsed && (
          <span className="font-heading text-lg font-bold text-text-primary whitespace-nowrap">
            Dental<span className="text-accent-teal">AI</span>
          </span>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 py-4 px-2 space-y-1">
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
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150',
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
              <span className="ml-auto text-[10px] bg-border px-1.5 py-0.5 rounded text-text-muted">
                Soon
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User / Logout */}
      <div className="border-t border-border p-3">
        {!collapsed && doctorProfile && (
          <div className="px-2 mb-3">
            <p className="text-sm font-medium text-text-primary truncate">{doctorProfile.name}</p>
            <p className="text-xs text-text-muted truncate">{doctorProfile.clinic}</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-text-secondary hover:bg-accent-red/10 hover:text-accent-red transition-colors duration-150 w-full"
          aria-label="Sign out"
        >
          <LogOut className="w-5 h-5" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>

      {/* Collapse toggle (desktop only) */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="hidden md:flex items-center justify-center py-3 border-t border-border text-text-muted hover:text-text-secondary transition-colors duration-150"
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
        className="md:hidden fixed top-4 left-4 z-50 p-2 bg-bg-card border border-border rounded-lg text-text-secondary"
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
          <div className="absolute left-0 top-0 bottom-0 w-60 bg-bg-secondary border-r border-border z-50">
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
          'hidden md:flex flex-col bg-bg-secondary border-r border-border transition-all duration-300 flex-shrink-0',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
