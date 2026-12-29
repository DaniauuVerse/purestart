import {
  ArchiveRestore,
  CheckCircle2,
  Clock,
  PauseCircle,
  Power,
  RotateCcw,
} from 'lucide-react';
import { AuditEntry } from '../../electron/core/types';
import { StringDict } from '../i18n/strings';

interface VaultViewProps {
  entries: AuditEntry[];
  t: StringDict;
  onRestore: (entry: AuditEntry) => void;
}

export function VaultView({ entries, t, onRestore }: VaultViewProps) {
  const actionLabel = (action: AuditEntry['action']): string => {
    if (action === 'disable_startup') return t.actionDisable;
    if (action === 'restore_startup') return t.actionRestore;
    return t.actionTerminate;
  };

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col p-6">
      <div
        className="rounded-2xl border p-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <ArchiveRestore className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold">{t.vaultHeader}</h1>
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t.vaultSubtitle}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto">
        {entries.length === 0 ? (
          <div
            className="flex h-48 items-center justify-center rounded-2xl border px-6 text-center text-xs"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            {t.emptyVault}
          </div>
        ) : (
          entries.map((entry) => {
            const canRestore =
              entry.action === 'disable_startup' &&
              entry.reversible &&
              !entry.restored;

            return (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-4 rounded-2xl border px-4 py-3.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      color:
                        entry.action === 'restore_startup'
                          ? 'var(--safe-text)'
                          : entry.action === 'terminate_process'
                            ? 'var(--danger-text)'
                            : 'var(--accent)',
                    }}
                  >
                    {entry.action === 'disable_startup' ? (
                      <PauseCircle className="h-4 w-4" />
                    ) : entry.action === 'restore_startup' ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Power className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-xs font-semibold">
                        {entry.targetName}
                      </span>
                      <span
                        className="rounded-md px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {actionLabel(entry.action)}
                      </span>
                    </div>
                    <div
                      className="mt-1 truncate font-mono text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {entry.location}
                    </div>
                    <div
                      className="mt-1 inline-flex items-center gap-1 text-[10px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Clock className="h-3 w-3" />
                      <span>{new Date(entry.timestamp).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {canRestore ? (
                    <button
                      type="button"
                      onClick={() => onRestore(entry)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t.restore}</span>
                    </button>
                  ) : entry.action === 'disable_startup' && entry.restored ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--safe-bg)',
                        color: 'var(--safe-text)',
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t.restoredLabel}</span>
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
