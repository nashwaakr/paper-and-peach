import React, { useId } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className = '', ...props }, ref) => {
    const id = useId();

    return (
      <div className="flex flex-col gap-1.5 w-full">
        <label htmlFor={id} className="text-xs font-medium tracking-[-0.01em] text-[var(--ink)]">
          {label}
        </label>
        <input
          id={id}
          ref={ref}
          className={`
            w-full px-4 py-3 min-h-[44px]
            bg-[var(--surface)] text-[var(--ink)] placeholder:text-[var(--mute)]
            border border-[var(--line)]
            rounded-[12px]
            focus:outline-none focus:border-[var(--ink)]
            disabled:opacity-45 disabled:cursor-not-allowed
            transition-colors duration-150
            ${error ? 'border-[#B91C1C] focus:border-[#B91C1C]' : ''}
            ${className}
          `}
          {...props}
        />
        {error && (
          <span className="text-xs font-medium text-[#B91C1C]">{error}</span>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
