import type { ButtonHTMLAttributes } from 'react';

type ButtonVariant = 'accent' | 'primary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variants: Record<ButtonVariant, string> = {
  accent: 'bg-accent text-primary hover:brightness-95',
  primary: 'bg-primary text-white hover:bg-primary/90',
  ghost: 'bg-transparent text-primary hover:bg-primary/5',
};

export function Button({
  variant = 'accent',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
