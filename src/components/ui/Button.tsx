import React from 'react';
import { cn } from '@/lib/utils/cn';

type ButtonVariant = 'primary' | 'coral' | 'lime' | 'navy' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-[#2638C7] text-white hover:bg-[#1e2ea6] shadow-sm shadow-[#2638C7]/25',
    coral: 'bg-[#F16C50] text-white hover:bg-[#de593d] shadow-sm shadow-[#F16C50]/25',
    lime: 'bg-[#C9F34B] text-[#17182C] hover:bg-[#bce837] border border-[#17182C]/15 shadow-sm',
    navy: 'bg-[#17182C] text-white hover:bg-[#252745] shadow-sm',
    outline: 'bg-white text-[#17182C] border-2 border-[#17182C]/15 hover:border-[#2638C7] hover:text-[#2638C7]',
    ghost: 'bg-transparent text-[#17182C] hover:bg-[#17182C]/5',
    danger: 'bg-red-600 text-white hover:bg-red-700 shadow-sm',
  };

  const sizes: Record<ButtonSize, string> = {
    sm: 'px-3.5 py-1.5 text-xs rounded-full gap-1.5',
    md: 'px-5 py-2.5 text-sm rounded-full gap-2',
    lg: 'px-6 py-3.5 text-base rounded-full gap-2',
    xl: 'px-7 py-4 text-lg rounded-[22px] gap-2.5',
  };

  return (
    <button
      type={type}
      className={cn(
        'neo-pill-btn inline-flex items-center justify-center font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed text-center sm:whitespace-nowrap',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
