import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 border-3 border-line font-display font-bold uppercase tracking-wide select-none disabled:cursor-not-allowed disabled:border-gray-2 disabled:bg-gray-1 disabled:text-muted disabled:shadow-none';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-ink-inverse brutal-press',
  secondary: 'bg-surface text-ink brutal-press',
  ghost: 'bg-transparent text-ink hover:bg-gray-1',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-14 px-7 text-base',
};

/** Class names for a button look, so links can share it. */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', extra?: string): string {
  return cn(base, variants[variant], sizes[size], extra);
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}
