import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import { Topbar } from '../components/layout/Topbar';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useAuth } from '../hooks/useAuth';

export function AppLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const handleConfirmLogout = () => {
    setLogoutDialogOpen(false);
    logout('You have been signed out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-page text-ink">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onRequestLogout={() => setLogoutDialogOpen(true)}
      />

      <div className="lg:pl-[232px] flex flex-col min-h-screen">
        <Topbar
          onOpenMenu={() => setSidebarOpen(true)}
          onRequestLogout={() => setLogoutDialogOpen(true)}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 w-full max-w-[1280px] mx-auto">
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        isOpen={logoutDialogOpen}
        title="Sign out of WarrantyWise?"
        description="You will need to sign in again to access your products, warranties, and maintenance records."
        confirmLabel="Logout"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutDialogOpen(false)}
      />
    </div>
  );
}
