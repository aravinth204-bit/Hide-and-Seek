import { Wifi } from 'lucide-react';

interface StatusIndicatorProps {
  label?: string;
}

export function StatusIndicator({ label = 'Online Ready' }: StatusIndicatorProps) {
  return (
    <div className="status-pill" aria-live="polite">
      <span className="status-dot" aria-hidden="true" />
      <Wifi size={14} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
