import React from 'react';
import type { LucideIcon } from 'lucide-react';

/** White rounded card used across the Worker Portal. */
export const Card: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className = '',
  children,
}) => (
  <section
    className={`bg-white border border-[#DCE6F7] rounded-2xl shadow-[0_1px_3px_rgba(11,31,82,0.05)] ${className}`}
  >
    {children}
  </section>
);

export const CardHeader: React.FC<{
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}> = ({ icon: Icon, title, subtitle, right }) => (
  <div className="flex items-start justify-between gap-3">
    <div className="flex items-start gap-2.5 min-w-0">
      <Icon className="w-5 h-5 text-[#0B1F52] shrink-0 mt-0.5" />
      <div className="min-w-0">
        <h2 className="font-display text-lg font-bold text-[#0B1F52] leading-tight">{title}</h2>
        {subtitle && <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>}
      </div>
    </div>
    {right}
  </div>
);

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** Round avatar with initials (no photos of patients are stored). */
export const InitialsAvatar: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'w-12 h-12 text-base',
}) => (
  <span
    aria-hidden="true"
    className={`inline-flex items-center justify-center rounded-full bg-[#EBF2FF] text-[#1E50C8] font-bold shrink-0 ${className}`}
  >
    {initials(name)}
  </span>
);

export const Pill: React.FC<{
  tone: 'green' | 'blue' | 'amber' | 'red' | 'slate';
  dot?: boolean;
  children: React.ReactNode;
}> = ({ tone, dot, children }) => {
  const tones = {
    green: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    blue: 'text-[#1E50C8] bg-[#EBF2FF] border-[#C9DAFB]',
    amber: 'text-amber-800 bg-amber-50 border-amber-200',
    red: 'text-red-800 bg-red-50 border-red-200',
    slate: 'text-slate-700 bg-slate-50 border-slate-200',
  } as const;
  const dots = {
    green: 'bg-emerald-500',
    blue: 'bg-[#1E50C8]',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    slate: 'bg-slate-400',
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${tones[tone]}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dots[tone]}`} />}
      {children}
    </span>
  );
};

export const FieldLabel: React.FC<{
  htmlFor?: string;
  required?: boolean;
  children: React.ReactNode;
}> = ({ htmlFor, required, children }) => (
  <label htmlFor={htmlFor} className="block text-sm font-semibold text-[#0B1F52] mb-1.5">
    {children}
    {required && <span className="text-red-600"> *</span>}
  </label>
);

export const inputClass =
  'w-full px-3 py-2.5 text-sm bg-white border border-[#C9DAFB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8] disabled:bg-slate-50 disabled:text-slate-400';
