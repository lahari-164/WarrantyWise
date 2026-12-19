import { AuthBackground } from '../components/auth/AuthBackground';
import { Logo } from '../components/common/Logo';

const CURRENT_YEAR = new Date().getFullYear();

export function AuthLayout({ children }) {
  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between bg-surface">
      <AuthBackground />

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-6 sm:px-6">
        <div className="w-full max-w-[420px]">
          <div className="flex justify-center mb-5">
            <Logo size="lg" />
          </div>

          <div className="bg-surface/95 border border-border rounded-xl p-6 sm:p-7 shadow-[var(--shadow-card)]">
            {children}
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-3.5 px-4 text-center">
        <p className="text-xs text-muted">
          &copy; {CURRENT_YEAR} WarrantyWise. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
