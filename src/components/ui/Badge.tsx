import React from 'react';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'new' | 'best-seller' | 'eco' | 'neutral';
  children: React.ReactNode;
}

export function Badge({
  children,
  variant = 'neutral',
  className = '',
  ...props
}: BadgeProps) {
  const baseClasses =
    'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-[-0.01em] border';

  const variants = {
    new: 'bg-[var(--highlight)] border-[var(--line)] text-[var(--ink)]',
    'best-seller': 'bg-[var(--ink)] border-[var(--ink)] text-white',
    eco: 'bg-[#DCEEE5] border-[var(--line)] text-[var(--ink)]',
    neutral: 'bg-[var(--surface)] border-[var(--line)] text-[var(--mute)]',
  };

  return (
    <span className={`${baseClasses} ${variants[variant]} ${className}`} {...props}>
      {children}
    </span>
  );
}
