import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#7C5CFF] via-[#5B6CFF] to-[#3B82F6] text-white shadow-[0_8px_28px_rgba(124,92,255,0.3)] hover:brightness-110 active:scale-[0.985] border border-white/15',
  secondary:
    'bg-white/[0.05] text-[#EEF1FA] border border-white/[0.11] hover:bg-white/[0.09] hover:border-white/[0.18] active:scale-[0.985]',
  ghost:
    'bg-transparent text-[#A9B2CC] hover:text-white hover:bg-white/[0.05] border border-transparent',
  danger:
    'bg-rose-500/12 text-rose-300 border border-rose-400/25 hover:bg-rose-500/20 hover:text-rose-200',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 py-2 text-xs font-medium rounded-lg gap-1.5',
  md: 'min-h-[42px] px-5 py-2.5 text-sm font-medium rounded-xl gap-2',
  lg: 'min-h-[48px] px-6 py-3 text-sm font-semibold rounded-xl gap-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-[transform,background-color,border-color,color,filter] duration-150 ease-out disabled:opacity-45 disabled:pointer-events-none cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
