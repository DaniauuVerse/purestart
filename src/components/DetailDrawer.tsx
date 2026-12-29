import {
  Check,
  Copy,
  FolderOpen,
  PauseCircle,
  PlayCircle,
  Power,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { PortEntry, StartupItem } from '../../electron/core/types';
import { Locale, StringDict } from '../i18n/strings';
import { RiskBadge } from './RiskBadge';

export type InspectorTarget =
  | { type: 'startup'; item: StartupItem }
  | { type: 'port'; item: PortEntry }
  | null;

interface DetailDrawerProps {
  target: InspectorTarget;
  locale: Locale;
  t: StringDict;
  onClose: () => void;
  onRevealPath: (path: string) => void;
  onToggleStartup: (item: StartupItem) => void;
  onStopPort: (item: PortEntry) => void;
}

export function DetailDrawer({
  target,
  locale,
  t,
  onClose,
  onRevealPath,
  onToggleStartup,
  onStopPort,
}: DetailDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!target) return null;

  const reason =
    locale === 'zh' ? target.item.riskReasonZh : target.item.riskReasonEn;
  const copyValue =
    target.type === 'startup'
      ? target.item.command
      : `${target.item.processName} (PID ${target.item.pid}) — ${target.item.localAddress}:${target.item.localPort}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <aside
      className="flex w-[312px] shrink-0 flex-col border-l"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      aria-label={t.inspectorTitle}
    >
      <div
        className="flex items-center justify-between border-b px-5 py-3.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          {t.inspectorTitle}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--text-secondary)' }}
          aria-label={t.inspectorClose}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Header */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate text-base font-semibold">
              {target.type === 'startup'
                ? target.item.name
                : `:${target.item.localPort} · ${target.item.processName}`}
            </h3>
            <RiskBadge risk={target.item.risk} t={t} compact />
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {target.type === 'startup'
              ? target.item.publisher
              : `${target.item.protocol} · PID ${target.item.pid} · ${target.item.memoryMB} MB`}
          </p>
        </div>

        {/* Risk rationale box */}
        <div
          className="rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            {t.inspectorRiskNote}
          </div>
          <p
            className="mt-1.5 text-xs leading-relaxed"
            style={{ color: 'var(--text-primary)' }}
          >
            {reason}
          </p>
        </div>

        {/* Metadata fields */}
        <div className="space-y-3.5 text-xs">
          {target.type === 'startup' ? (
            <>
              <Field label={t.inspectorPublisher}>
                <span>
                  {target.item.publisher} ·{' '}
                  {target.item.signatureStatus === 'Valid'
                    ? t.signatureValid
                    : target.item.signatureStatus === 'NotSigned'
                      ? t.signatureUnsigned
                      : t.signatureUnknown}
                </span>
              </Field>
              <Field label={t.inspectorLocation} mono>
                {target.item.location}
              </Field>
              <Field label={t.inspectorCommand} mono>
                {target.item.command}
              </Field>
              {target.item.executablePath && (
                <Field label={t.inspectorPath} mono>
                  {target.item.executablePath}
                </Field>
              )}
            </>
          ) : (
            <>
              <Field label={t.inspectorAddress} mono>
                {`${target.item.protocol} ${target.item.localAddress}:${target.item.localPort} (${target.item.state})`}
              </Field>
              <Field label={t.inspectorMemory} mono>
                {`${target.item.memoryMB.toFixed(1)} MB · PID ${target.item.pid}`}
              </Field>
              {target.item.executablePath && (
                <Field label={t.inspectorPath} mono>
                  {target.item.executablePath}
                </Field>
              )}
            </>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <div
        className="space-y-2 border-t p-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#30D158]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? t.copied : t.copyCommand}</span>
          </button>

          {target.item.executablePath && (
            <button
              type="button"
              onClick={() => onRevealPath(target.item.executablePath)}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="truncate">{t.revealInExplorer}</span>
            </button>
          )}
        </div>

        {target.type === 'startup' ? (
          target.item.canToggle && (
            <button
              type="button"
              onClick={() => onToggleStartup(target.item)}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{
                backgroundColor: target.item.enabled ? 'var(--accent)' : '#248A3D',
              }}
            >
              {target.item.enabled ? (
                <PauseCircle className="h-4 w-4" />
              ) : (
                <PlayCircle className="h-4 w-4" />
              )}
              <span>{target.item.enabled ? t.pause : t.resume}</span>
            </button>
          )
        ) : (
          target.item.canTerminate && (
            <button
              type="button"
              onClick={() => onStopPort(target.item)}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--danger-solid)' }}
            >
              <Power className="h-4 w-4" />
              <span>{t.stopPort}</span>
            </button>
          )
        )}
      </div>
    </aside>
  );
}

function Field({
  label,
  mono = false,
  children,
}: {
  label: string;
  mono?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div
        className="mb-1 text-[11px] font-medium"
        style={{ color: 'var(--text-muted)' }}
      >
        {label}
      </div>
      <div
        className={`selectable break-all rounded-lg px-2.5 py-2 leading-relaxed ${
          mono ? 'font-mono text-[11px]' : 'text-xs'
        }`}
        style={{
          backgroundColor: 'var(--bg-canvas)',
          color: 'var(--text-primary)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
