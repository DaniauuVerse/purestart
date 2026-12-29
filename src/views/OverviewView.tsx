import {
  AlertTriangle,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  Network,
  Power,
  ShieldCheck,
} from 'lucide-react';
import { StartupItem, SystemSnapshot } from '../../electron/core/types';
import { RiskBadge } from '../components/RiskBadge';
import { StringDict } from '../i18n/strings';

export type NavTab = 'overview' | 'startup' | 'ports' | 'vault';

interface OverviewViewProps {
  snapshot: SystemSnapshot;
  t: StringDict;
  onNavigate: (tab: NavTab) => void;
  onSelectStartup: (item: StartupItem) => void;
}

export function OverviewView({
  snapshot,
  t,
  onNavigate,
  onSelectStartup,
}: OverviewViewProps) {
  const { summary, startups } = snapshot;
  const reviewItems = startups.filter((s) => s.risk === 'review' && s.enabled);

  const scoreColor =
    summary.quietScore >= 80
      ? 'var(--safe-text)'
      : summary.quietScore >= 55
        ? 'var(--review-text)'
        : 'var(--danger-text)';

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - summary.quietScore / 100);

  const totalTri = Math.max(1, summary.totalStartups);
  const safePct = (summary.safeCount / totalTri) * 100;
  const reviewPct = (summary.reviewCount / totalTri) * 100;
  const lockedPct = (summary.lockedCount / totalTri) * 100;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      {/* Top Quiet Score + Tri-Zone Summary Card */}
      <section
        className="grid grid-cols-1 gap-6 rounded-2xl border p-6 lg:grid-cols-12"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-center gap-5 lg:col-span-6">
          <div className="relative h-24 w-24 shrink-0">
            <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={scoreColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className="tabular-nums text-2xl font-bold leading-none"
                style={{ color: scoreColor }}
              >
                {summary.quietScore}
              </span>
              <span
                className="mt-1 text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                / 100
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight">
              {t.quietScoreTitle}
            </h1>
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t.quietScoreSub}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span
                className="rounded-full px-2.5 py-0.5 font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-secondary)',
                }}
              >
                {summary.isAdmin ? t.adminBadge : t.standardBadge}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                {t.lastScanned}:{' '}
                {new Date(summary.scannedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Tri-zone bar */}
        <div
          className="flex flex-col justify-center border-t pt-5 lg:col-span-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs font-medium">
            <span>{t.triZoneTitle}</span>
            <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {summary.totalStartups}
            </span>
          </div>

          <div
            className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-canvas)' }}
          >
            {safePct > 0 && (
              <div
                style={{ width: `${safePct}%`, backgroundColor: 'var(--safe-text)' }}
                className="transition-all duration-300"
              />
            )}
            {reviewPct > 0 && (
              <div
                style={{
                  width: `${reviewPct}%`,
                  backgroundColor: 'var(--review-text)',
                }}
                className="transition-all duration-300"
              />
            )}
            {lockedPct > 0 && (
              <div
                style={{
                  width: `${lockedPct}%`,
                  backgroundColor: 'var(--locked-text)',
                }}
                className="transition-all duration-300"
              />
            )}
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-2 text-xs">
            <LegendDot
              color="var(--safe-text)"
              label={t.safeShort}
              count={summary.safeCount}
            />
            <LegendDot
              color="var(--review-text)"
              label={t.reviewShort}
              count={summary.reviewCount}
            />
            <LegendDot
              color="var(--locked-text)"
              label={t.lockedShort}
              count={summary.lockedCount}
            />
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          icon={<Power className="h-4 w-4" />}
          accent="var(--accent)"
          title={t.kpiEnabledStartups}
          value={summary.enabledStartups}
          sub={t.kpiTotalSuffix.replace('{n}', String(summary.totalStartups))}
          onClick={() => onNavigate('startup')}
        />
        <KpiCard
          icon={<AlertTriangle className="h-4 w-4" />}
          accent="var(--review-text)"
          title={t.kpiReviewNeeded}
          value={reviewItems.length}
          sub={t.kpiReviewSub}
          onClick={() => onNavigate('startup')}
        />
        <KpiCard
          icon={<Network className="h-4 w-4" />}
          accent="var(--safe-text)"
          title={t.kpiListeningPorts}
          value={summary.listeningPorts}
          sub={t.kpiDevPortsSub.replace('{n}', String(summary.devPorts))}
          onClick={() => onNavigate('ports')}
        />
        <KpiCard
          icon={<ArchiveRestore className="h-4 w-4" />}
          accent="var(--text-secondary)"
          title={t.kpiVaultStored}
          value={summary.vaultActiveCount}
          sub={t.kpiVaultSub}
          onClick={() => onNavigate('vault')}
        />
      </section>

      {/* Bottom 2-column grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Quick Actions */}
        <div
          className="rounded-2xl border p-5 lg:col-span-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <h2 className="text-sm font-semibold">{t.quickActionsTitle}</h2>
          <div className="mt-3.5 space-y-2.5">
            <QuickActionRow
              icon={<ShieldCheck className="h-4 w-4" />}
              title={t.quickActionStartup}
              desc={t.quickActionStartupDesc}
              onClick={() => onNavigate('startup')}
            />
            <QuickActionRow
              icon={<Network className="h-4 w-4" />}
              title={t.quickActionPorts}
              desc={t.quickActionPortsDesc}
              onClick={() => onNavigate('ports')}
            />
            <QuickActionRow
              icon={<ArchiveRestore className="h-4 w-4" />}
              title={t.quickActionVault}
              desc={t.quickActionVaultDesc}
              onClick={() => onNavigate('vault')}
            />
          </div>
        </div>

        {/* Items worth reviewing */}
        <div
          className="rounded-2xl border p-5 lg:col-span-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t.recentAttentionTitle}</h2>
            <span className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
              {reviewItems.length}
            </span>
          </div>

          {reviewItems.length === 0 ? (
            <div
              className="mt-4 flex items-center gap-3 rounded-xl border p-4 text-xs"
              style={{
                backgroundColor: 'var(--safe-bg)',
                borderColor: 'var(--safe-border)',
                color: 'var(--safe-text)',
              }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.allCalmMsg}</span>
            </div>
          ) : (
            <div className="mt-3.5 space-y-2">
              {reviewItems.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectStartup(item)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{item.name}</div>
                    <div
                      className="truncate text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {item.publisher} · {item.location}
                    </div>
                  </div>
                  <RiskBadge risk={item.risk} t={t} compact />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function LegendDot({
  color,
  label,
  count,
}: {
  color: string;
  label: string;
  count: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span className="tabular-nums font-semibold">{count}</span>
    </div>
  );
}

function KpiCard({
  icon,
  accent,
  title,
  value,
  sub,
  onClick,
}: {
  icon: React.ReactNode;
  accent: string;
  title: string;
  value: number;
  sub: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group cursor-pointer rounded-2xl border p-4 text-left transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          {title}
        </span>
        <span style={{ color: accent }}>{icon}</span>
      </div>
      <div className="tabular-nums mt-2.5 text-2xl font-bold tracking-tight">
        {value}
      </div>
      <div className="mt-1 truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
        {sub}
      </div>
    </button>
  );
}

function QuickActionRow({
  icon,
  title,
  desc,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
          }}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold">{title}</div>
          <div
            className="truncate text-[11px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {desc}
          </div>
        </div>
      </div>
      <ArrowRight
        className="h-4 w-4 shrink-0"
        style={{ color: 'var(--text-muted)' }}
      />
    </button>
  );
}
