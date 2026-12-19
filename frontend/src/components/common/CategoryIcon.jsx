import {
  Armchair,
  Box,
  Car,
  CookingPot,
  Laptop,
  Smartphone,
  Tv,
  WashingMachine,
} from 'lucide-react';

const SIZE_CLASSES = {
  sm: { box: 'h-8 w-8 rounded-lg', icon: 'h-4 w-4' },
  md: { box: 'h-9 w-9 rounded-lg', icon: 'h-[18px] w-[18px]' },
  lg: { box: 'h-12 w-12 rounded-xl', icon: 'h-6 w-6' },
};

function renderIcon(category, iconClass) {
  switch (category) {
    case 'Electronics':
      return <Tv className={iconClass} strokeWidth={1.75} />;
    case 'Home Appliances':
      return <WashingMachine className={iconClass} strokeWidth={1.75} />;
    case 'Mobile & Accessories':
      return <Smartphone className={iconClass} strokeWidth={1.75} />;
    case 'Computers & Laptops':
      return <Laptop className={iconClass} strokeWidth={1.75} />;
    case 'Furniture':
      return <Armchair className={iconClass} strokeWidth={1.75} />;
    case 'Vehicles & Accessories':
      return <Car className={iconClass} strokeWidth={1.75} />;
    case 'Kitchen Appliances':
      return <CookingPot className={iconClass} strokeWidth={1.75} />;
    default:
      return <Box className={iconClass} strokeWidth={1.75} />;
  }
}

export function CategoryIcon({ category, size = 'md', className = '' }) {
  const current = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 bg-mint-pale text-primary border border-mint-soft ${current.box} ${className}`}
      aria-hidden="true"
    >
      {renderIcon(category, current.icon)}
    </span>
  );
}
