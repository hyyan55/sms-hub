import { Info } from 'lucide-react';

interface DemoBannerProps {
  visible: boolean;
  compact?: boolean;
}

export function DemoBanner({ visible, compact = false }: DemoBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      className={`border border-[#D5B45C]/40 bg-[#D5B45C]/10 text-[#1E293B] dark:text-[#F8FAFC] rounded-xl ${
        compact ? 'px-4 py-3 text-xs' : 'px-5 py-4 text-sm'
      }`}
    >
      <div className="flex items-start gap-3">
        <Info className="w-4 h-4 text-[#D5B45C] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold tracking-tight text-[#8A6D1B] dark:text-[#D5B45C]">
            DEMO MODE ACTIVE — Fictional Sample Data
          </p>
          <p className="text-slate-600 dark:text-[#A8B5C7] leading-relaxed">
            Entries labeled <span className="font-mono font-semibold text-[#8A6D1B] dark:text-[#D5B45C]">DEMO</span> use
            reserved fictional documentation ranges and sample messages for testing. They are not real phone numbers
            and were not received from an external SMS carrier.
          </p>
        </div>
      </div>
    </div>
  );
}
