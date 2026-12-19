import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function PasswordInput({
  label,
  id,
  error,
  hint,
  icon: Icon,
  className = '',
  ...props
}) {
  const [visible, setVisible] = useState(false);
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
          type={visible ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={`w-full h-10 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted/70 transition-colors focus:outline-none focus:ring-2 ${
            Icon ? 'pl-10 pr-10' : 'pl-3.5 pr-10'
          } ${
            error
              ? 'border-error focus:border-error focus:ring-error/15'
              : 'border-border hover:border-[#cbd5d0] focus:border-primary focus:ring-primary/15'
          } disabled:bg-page disabled:text-muted disabled:cursor-not-allowed ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-muted hover:text-ink hover:bg-page transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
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
