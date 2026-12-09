import React from 'react';
import { AlertCircle } from 'lucide-react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Input({
  label,
  error,
  hint,
  id,
  className = '',
  ...rest
}: InputProps) {
  const inputId = id || `input-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-[#D8DFF2]">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        className={`w-full min-h-[44px] rounded-xl bg-[#0A0D1A] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667191] border transition-colors duration-150 focus:outline-none ${
          error
            ? 'border-rose-400/70 focus:border-rose-400'
            : 'border-white/[0.1] hover:border-white/[0.18] focus:border-[#22D3EE]/80'
        } ${className}`}
        {...rest}
      />
      {error ? (
        <p id={`${inputId}-error`} className="flex items-center gap-1.5 text-xs text-rose-300">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-[#7E89A9]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Textarea({
  label,
  error,
  hint,
  id,
  className = '',
  ...rest
}: TextareaProps) {
  const fieldId = id || `textarea-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-sm font-medium text-[#D8DFF2]">
        {label}
      </label>
      <textarea
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-xl bg-[#0A0D1A] px-3.5 py-3 text-sm text-white placeholder:text-[#667191] border transition-colors duration-150 focus:outline-none ${
          error
            ? 'border-rose-400/70 focus:border-rose-400'
            : 'border-white/[0.1] hover:border-white/[0.18] focus:border-[#22D3EE]/80'
        } ${className}`}
        {...rest}
      />
      {error ? (
        <p className="flex items-center gap-1.5 text-xs text-rose-300">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="text-xs text-[#7E89A9]">{hint}</p>
      ) : null}
    </div>
  );
}
