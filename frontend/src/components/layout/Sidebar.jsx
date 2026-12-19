import { NavLink } from 'react-router-dom';
import {
  Bell,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { Logo } from '../common/Logo';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/products', label: 'My Products', icon: Package },
  { to: '/warranty-tracker', label: 'Warranty Tracker', icon: ShieldCheck },
  { to: '/documents', label: 'Documents', icon: FileText },
  { to: '/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/expenses', label: 'Expenses', icon: IndianRupee },
  { to: '/reminders', label: 'Reminders', icon: Bell },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
];

export function Sidebar({ isOpen, onClose, onRequestLogout }) {
  const navContent = (
    <div className="flex h-full flex-col bg-surface border-r border-border">
      <div className="h-16 px-5 flex items-center justify-between border-b border-border/70 shrink-0">
        <Logo size="md" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-muted hover:text-ink hover:bg-page transition-colors"
        >
          <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-mint-pale text-primary'
                    : 'text-muted hover:bg-page hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-primary' : 'text-muted'}`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-border/70 shrink-0">
        <button
          type="button"
          onClick={() => {
            onClose();
            onRequestLogout();
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted hover:bg-[#FEF2F2] hover:text-error transition-colors duration-150"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar (~230px) */}
      <aside className="hidden lg:block lg:fixed lg:inset-y-0 lg:left-0 lg:w-[232px] z-30">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-ink/30 transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-[232px] max-w-[82vw] z-50 shadow-[var(--shadow-dropdown)]">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
