const VARIANT_STYLES = {
  success: 'bg-mint-pale text-success border-mint-soft',
  warning: 'bg-[#FEF6E7] text-warning border-[#F3DFB5]',
  error: 'bg-[#FEF2F2] text-error border-[#F8D0D0]',
  info: 'bg-[#EFF6FF] text-[#2F6B8F] border-[#CFE0EC]',
  neutral: 'bg-page text-muted border-border',
  primary: 'bg-mint-pale text-primary border-mint-soft',
};

// Maps backend status keys directly to consistent labels and colors
const STATUS_PRESETS = {
  active: { label: 'Active', variant: 'success' },
  expiring_soon: { label: 'Expiring Soon', variant: 'warning' },
  expired: { label: 'Expired', variant: 'error' },
  no_warranty: { label: 'No Warranty', variant: 'neutral' },
  not_purchased: { label: 'Not Purchased', variant: 'neutral' },
  gap: { label: 'Coverage Gap', variant: 'error' },
  completed: { label: 'Completed', variant: 'success' },
  upcoming: { label: 'Upcoming', variant: 'info' },
  overdue: { label: 'Overdue', variant: 'error' },
};

export function Badge({ status, variant, children, className = '' }) {
  const preset = status ? STATUS_PRESETS[status] : null;
  const resolvedVariant = variant || preset?.variant || 'neutral';
  const label = children ?? preset?.label ?? status;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${
        VARIANT_STYLES[resolvedVariant] || VARIANT_STYLES.neutral
      } ${className}`}
    >
      {label}
    </span>
  );
}
