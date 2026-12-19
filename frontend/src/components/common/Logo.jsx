import { ShieldCheck } from 'lucide-react';

export function Logo({ size = 'md', className = '' }) {
  const sizes = {
    sm: { iconBox: 'h-7 w-7 rounded-md', icon: 'h-4 w-4', text: 'text-[15px]' },
    md: { iconBox: 'h-8 w-8 rounded-lg', icon: 'h-[18px] w-[18px]', text: 'text-[17px]' },
    lg: { iconBox: 'h-9 w-9 rounded-lg', icon: 'h-5 w-5', text: 'text-[19px]' },
  };
  const current = sizes[size] || sizes.md;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`inline-flex items-center justify-center bg-mint-pale text-primary border border-mint-soft ${current.iconBox}`}
      >
        <ShieldCheck className={current.icon} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className={`font-semibold tracking-tight text-ink ${current.text}`}>
        Warranty<span className="text-primary">Wise</span>
      </span>
    </div>
  );
}
