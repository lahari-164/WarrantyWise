import { useId } from 'react';
import { ChevronDown } from 'lucide-react';

export function Select({
  label,
  id,
  options = [],
  placeholder,
  error,
  hint,
  className = '',
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const errorId = `${selectId}-error`;
  const hintId = `${selectId}-hint`;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-medium text-ink mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={`w-full h-10 appearance-none rounded-lg bg-surface border pl-3.5 pr-9 text-sm text-ink transition-colors focus:outline-none focus:ring-2 ${
            error
              ? 'border-error focus:border-error focus:ring-error/15'
              : 'border-border hover:border-[#cbd5d0] focus:border-primary focus:ring-primary/15'
          } disabled:bg-page disabled:text-muted disabled:cursor-not-allowed ${className}`}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => {
            const value = typeof opt === 'object' ? opt.value : opt;
            const text = typeof opt === 'object' ? opt.label : opt;
            return (
              <option key={value} value={value}>
                {text}
              </option>
            );
          })}
        </select>
        <ChevronDown
          className="h-4 w-4 text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
          strokeWidth={1.75}
          aria-hidden="true"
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
