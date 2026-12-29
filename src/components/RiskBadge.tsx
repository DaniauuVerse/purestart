import { AlertTriangle, Lock, ShieldCheck } from 'lucide-react';
import { RiskLevel } from '../../electron/core/types';
import { StringDict } from '../i18n/strings';

interface RiskBadgeProps {
  risk: RiskLevel;
  t: StringDict;
  compact?: boolean;
}

export function RiskBadge({ risk, t, compact = false }: RiskBadgeProps) {
  const styles: Record<
    RiskLevel,
    { bg: string; color: string; border: string; label: string; Icon: typeof ShieldCheck }
  > = {
    safe: {
      bg: 'var(--safe-bg)',
      color: 'var(--safe-text)',
      border: 'var(--safe-border)',
      label: compact ? t.safeShort : t.safe,
      Icon: ShieldCheck,
    },
    review: {
      bg: 'var(--review-bg)',
      color: 'var(--review-text)',
      border: 'var(--review-border)',
      label: compact ? t.reviewShort : t.review,
      Icon: AlertTriangle,
    },
    locked: {
      bg: 'var(--locked-bg)',
      color: 'var(--locked-text)',
      border: 'var(--locked-border)',
      label: compact ? t.lockedShort : t.locked,
      Icon: Lock,
    },
  };

  const cfg = styles[risk];
  const Icon = cfg.Icon;

  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{
        backgroundColor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
      }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
