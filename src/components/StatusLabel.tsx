import { AlertTriangle, CheckCircle2, MinusCircle } from 'lucide-react';

interface StatusLabelProps {
  status: string;
}

export function StatusLabel({ status }: StatusLabelProps) {
  const normalized = status.toLowerCase();

  if (normalized === 'active' || normalized === 'operational' || normalized === 'success' || normalized === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
      </span>
    );
  }

  if (normalized === 'degraded' || normalized === 'partial' || normalized === 'pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-[#D5B45C] whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-[#A8B5C7] whitespace-nowrap shrink-0">
      <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
    </span>
  );
}
