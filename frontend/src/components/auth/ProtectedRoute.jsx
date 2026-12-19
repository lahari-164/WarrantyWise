import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { PageLoader } from '../common/Loader';
import { ErrorState } from '../common/ErrorState';

function AuthRestoreError({ message, onRetry }) {
  return (
    <main className="min-h-screen bg-page p-4 flex items-center justify-center">
      <div className="w-full max-w-lg">
        <ErrorState
          title="Unable to verify your session"
          message={message}
          retryLabel="Retry session check"
          onRetry={onRetry}
        />
      </div>
    </main>
  );
}

// Blocks unauthenticated visitors from private pages and preserves their intended URL
export function ProtectedRoute() {
  const { isAuthenticated, isInitializing, authRestoreError, retryAuthRestore } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <PageLoader message="Checking your session..." />;
  }

  if (authRestoreError) {
    return <AuthRestoreError message={authRestoreError} onRetry={retryAuthRestore} />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

// Keeps signed-in users away from Login and Register pages
export function PublicOnlyRoute() {
  const { isAuthenticated, isInitializing, authRestoreError, retryAuthRestore } = useAuth();

  if (isInitializing) {
    return <PageLoader message="Loading WarrantyWise..." />;
  }

  if (authRestoreError) {
    return <AuthRestoreError message={authRestoreError} onRetry={retryAuthRestore} />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
