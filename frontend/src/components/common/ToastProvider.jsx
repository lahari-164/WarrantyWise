import { Toaster } from 'react-hot-toast';

export function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      gutter={10}
      containerStyle={{ zIndex: 9999 }}
      toastOptions={{
        duration: 4000,
        style: {
          background: '#FFFFFF',
          color: '#202B28',
          border: '1px solid #E2E8E5',
          borderRadius: '10px',
          fontSize: '13px',
          fontWeight: 500,
          padding: '10px 14px',
          boxShadow: '0 4px 20px rgba(32, 43, 40, 0.08)',
        },
        success: {
          iconTheme: {
            primary: '#16805D',
            secondary: '#F0F8F4',
          },
        },
        error: {
          iconTheme: {
            primary: '#DC4545',
            secondary: '#FEF2F2',
          },
        },
      }}
    />
  );
}
