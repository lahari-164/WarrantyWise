import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, Settings } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getInitials } from '../../utils/formatters';

export function Topbar({ onOpenMenu, onRequestLogout }) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const displayName = user?.name || 'User';
  const initials = getInitials(displayName);

  return (
    <header className="sticky top-0 z-20 h-16 bg-surface border-b border-border px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-muted hover:text-ink hover:bg-page transition-colors"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link
          to="/reminders"
          aria-label="View reminders"
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-page transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
        >
          <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </Link>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-lg hover:bg-page transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          >
            <span
              className="h-8 w-8 rounded-full bg-mint-soft text-primary-hover text-xs font-semibold inline-flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {initials}
            </span>
            <span className="hidden sm:block text-sm font-medium text-ink max-w-[140px] truncate">
              {displayName}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-muted transition-transform duration-150 ${
                menuOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 rounded-xl bg-surface border border-border shadow-[var(--shadow-dropdown)] py-1.5 z-50"
            >
              <div className="px-3.5 py-2.5 border-b border-border/70">
                <p className="text-sm font-medium text-ink truncate">{displayName}</p>
                <p className="text-xs text-muted truncate mt-0.5">{user?.email}</p>
              </div>

              <div className="py-1">
                <Link
                  to="/settings"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-ink hover:bg-page transition-colors"
                >
                  <Settings className="h-4 w-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
                  <span>Profile &amp; Settings</span>
                </Link>
              </div>

              <div className="pt-1 border-t border-border/70">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onRequestLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-error hover:bg-[#FEF2F2] transition-colors"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
