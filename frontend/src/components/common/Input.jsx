import { useId } from 'react';

export function Input({
  label,
  id,
  type = 'text',
  error,
  hint,
  icon: Icon,
  className = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-ink mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
        <input
          id={inputId}
          type={type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={`w-full h-10 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted/70 transition-colors focus:outline-none focus:ring-2 ${
            Icon ? 'pl-10 pr-3.5' : 'px-3.5'
          } ${
            error
              ? 'border-error focus:border-error focus:ring-error/15'
              : 'border-border hover:border-[#cbd5d0] focus:border-primary focus:ring-primary/15'
          } disabled:bg-page disabled:text-muted disabled:cursor-not-allowed ${className}`}
          {...props}
        />
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-xs text-error" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="mt-1.5 text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
