export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center bg-surface border border-border rounded-xl px-6 py-12 ${className}`}
    >
      {Icon && (
        <div className="h-11 w-11 rounded-lg bg-mint-pale border border-mint-soft text-primary flex items-center justify-center mb-4">
          <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1.5 text-sm text-muted max-w-md">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
