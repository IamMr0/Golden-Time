import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from './cn';

const field =
  'w-full border-3 border-line bg-surface px-3 text-ink placeholder:text-muted disabled:bg-gray-1 disabled:text-muted aria-invalid:shadow-brutal-sm';

export function Input({ className, mono, ...props }: InputHTMLAttributes<HTMLInputElement> & { mono?: boolean }) {
  return <input className={cn(field, 'h-11', mono && 'font-mono tabular', className)} {...props} />;
}

export function Select({ className, mono, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { mono?: boolean }) {
  return <select className={cn(field, 'h-11 cursor-pointer', mono && 'font-mono tabular', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(field, 'min-h-28 py-2', className)} {...props} />;
}

export function Label({ children, htmlFor, className }: { children: React.ReactNode; htmlFor?: string; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn('mb-1.5 block text-xs font-bold uppercase tracking-wider', className)}>
      {children}
    </label>
  );
}

export function FieldError({ id, children }: { id?: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm font-bold">
      ✕ {children}
    </p>
  );
}

/** Native date input in the brutal style; values are "yyyy-MM-dd". */
export function DatePicker(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return <Input type="date" mono {...props} />;
}
