import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { ToastProvider } from './components/common/ToastProvider';
import { PageLoader } from './components/common/Loader';
import { ProtectedRoute, PublicOnlyRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Lazy-load authenticated pages so chart libraries (Recharts) and module code split cleanly
const DashboardPage = lazy(() =>
  import('./pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ProductsPage = lazy(() =>
  import('./pages/products/ProductsPage').then((m) => ({ default: m.ProductsPage }))
);
const AddProductPage = lazy(() =>
  import('./pages/products/AddProductPage').then((m) => ({ default: m.AddProductPage }))
);
const EditProductPage = lazy(() =>
  import('./pages/products/EditProductPage').then((m) => ({ default: m.EditProductPage }))
);
const ProductDetailsPage = lazy(() =>
  import('./pages/products/ProductDetailsPage').then((m) => ({ default: m.ProductDetailsPage }))
);
const WarrantyTrackerPage = lazy(() =>
  import('./pages/warranty/WarrantyTrackerPage').then((m) => ({ default: m.WarrantyTrackerPage }))
);
const DocumentsPage = lazy(() =>
  import('./pages/documents/DocumentsPage').then((m) => ({ default: m.DocumentsPage }))
);
const MaintenancePage = lazy(() =>
  import('./pages/maintenance/MaintenancePage').then((m) => ({ default: m.MaintenancePage }))
);
const ExpensesPage = lazy(() =>
  import('./pages/expenses/ExpensesPage').then((m) => ({ default: m.ExpensesPage }))
);
const RemindersPage = lazy(() =>
  import('./pages/reminders/RemindersPage').then((m) => ({ default: m.RemindersPage }))
);
const ProfileSettingsPage = lazy(() =>
  import('./pages/settings/ProfileSettingsPage').then((m) => ({ default: m.ProfileSettingsPage }))
);

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ToastProvider />
        <Suspense fallback={<PageLoader message="Loading WarrantyWise..." />}>
          <Routes>
            {/* Public-only authentication routes */}
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            {/* Protected application routes sharing the sidebar + topbar shell */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/products/new" element={<AddProductPage />} />
                <Route path="/products/:id/edit" element={<EditProductPage />} />
                <Route path="/products/:id" element={<ProductDetailsPage />} />
                <Route path="/warranty-tracker" element={<WarrantyTrackerPage />} />
                <Route path="/documents" element={<DocumentsPage />} />
                <Route path="/maintenance" element={<MaintenancePage />} />
                <Route path="/expenses" element={<ExpensesPage />} />
                <Route path="/reminders" element={<RemindersPage />} />
                <Route path="/settings" element={<ProfileSettingsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
