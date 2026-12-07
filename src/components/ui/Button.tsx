import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'md' | 'sm' | 'lg';
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const baseClasses =
    'inline-flex items-center justify-center font-medium tracking-[-0.01em] rounded-full transition-all duration-150 min-h-[44px] active:scale-[0.98] disabled:opacity-45 disabled:active:scale-100';

  const variants = {
    primary:
      'bg-[var(--ink)] text-white border border-[var(--ink)] hover:bg-[#2B2B2B]',
    secondary:
      'bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white',
    danger:
      'bg-[#B91C1C] text-white border border-[#B91C1C] hover:opacity-90',
    ghost:
      'bg-transparent text-[var(--mute)] hover:text-[var(--ink)] hover:bg-[var(--surface)]',
  };

  const sizes = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 h-[46px] text-sm',
    lg: 'px-7 h-[48px] text-sm sm:text-base',
  };

  return (
    <button
      type={type}
      className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
