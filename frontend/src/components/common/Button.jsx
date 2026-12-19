import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-primary text-white border border-transparent hover:bg-primary-hover focus-visible:ring-primary/30',
  secondary:
    'bg-mint-pale text-primary border border-mint-soft hover:bg-mint-soft/70 focus-visible:ring-primary/25',
  outline:
    'bg-surface text-ink border border-border hover:bg-page focus-visible:ring-primary/20',
  ghost:
    'bg-transparent text-muted border border-transparent hover:bg-page hover:text-ink focus-visible:ring-primary/20',
  danger:
    'bg-error text-white border border-transparent hover:bg-[#c53a3a] focus-visible:ring-error/30',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  fullWidth = false,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  className = '',
  ...props
}) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-60 disabled:cursor-not-allowed ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        LeftIcon && <LeftIcon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{children}</span>
      {!isLoading && RightIcon && (
        <RightIcon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  );
}
