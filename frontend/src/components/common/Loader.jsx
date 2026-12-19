import { Loader2 } from 'lucide-react';

export function Spinner({ size = 'md', className = '' }) {
  const sizeClass = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
  }[size] || 'h-6 w-6';

  return (
    <Loader2
      className={`animate-spin text-primary ${sizeClass} ${className}`}
      aria-label="Loading"
      role="status"
    />
  );
}

export function PageLoader({ message = 'Loading...' }) {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-page px-4">
      <Spinner size="lg" />
      <p className="mt-3 text-sm text-muted">{message}</p>
    </div>
  );
}
