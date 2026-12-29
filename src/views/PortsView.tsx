import { Lock, Power, Search } from 'lucide-react';
import { RefObject, useMemo, useState } from 'react';
import { PortCategory, PortEntry } from '../../electron/core/types';
import { RiskBadge } from '../components/RiskBadge';
import { StringDict } from '../i18n/strings';

type PortFilter = 'all' | PortCategory;

interface PortsViewProps {
  entries: PortEntry[];
  selectedId: string | null;
  searchRef: RefObject<HTMLInputElement | null>;
  t: StringDict;
  onSelect: (entry: PortEntry) => void;
  onStop: (entry: PortEntry) => void;
}

export function PortsView({
  entries,
  selectedId,
  searchRef,
  t,
  onSelect,
  onStop,
}: PortsViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PortFilter>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter !== 'all' && entry.category !== filter) return false;
      if (!q) return true;
      return (
        String(entry.localPort).includes(q) ||
        String(entry.pid).includes(q) ||
        entry.processName.toLowerCase().includes(q) ||
        entry.executablePath.toLowerCase().includes(q) ||
        entry.localAddress.toLowerCase().includes(q)
      );
    });
  }, [entries, query, filter]);

  const chips: { id: PortFilter; label: string }[] = [
    { id: 'all', label: t.filterAll },
    { id: 'dev', label: t.filterDev },
    { id: 'network', label: t.filterNetwork },
    { id: 'system', label: t.filterSystem },
  ];

  return (
    <div className="flex h-full flex-col p-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPortPlaceholder}
            className="w-full rounded-xl border py-2 pl-9 pr-3 text-xs outline-none transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div
        className="mt-4 flex-1 overflow-auto rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        {filtered.length === 0 ? (
          <div
            className="flex h-48 items-center justify-center text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            {t.emptyPorts}
          </div>
        ) : (
          <table className="w-full table-fixed border-collapse text-left text-xs">
            <thead>
              <tr
                className="sticky top-0 z-10 border-b text-[11px] font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <th className="w-[104px] px-3.5 py-3">{t.colPort}</th>
                <th className="px-3 py-3">{t.colProcess}</th>
                <th className="w-[92px] px-2.5 py-3">{t.colPidMem}</th>
                <th className="w-[96px] px-2.5 py-3">{t.colRisk}</th>
                <th className="w-[104px] px-3.5 py-3 text-right">{t.colAction}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => {
                const selected = entry.id === selectedId;
                return (
                  <tr
                    key={entry.id}
                    onClick={() => onSelect(entry)}
                    className="cursor-pointer border-b transition-colors last:border-b-0"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: selected
                        ? 'var(--bg-surface-active)'
                        : 'transparent',
                    }}
                  >
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="tabular-nums rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          :{entry.localPort}
                        </span>
                        <span
                          className="font-mono text-[10px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {entry.protocol}
                        </span>
                      </div>
                      <div
                        className="mt-0.5 truncate font-mono text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {entry.localAddress}
                      </div>
                    </td>
                    <td className="min-w-0 px-3 py-3">
                      <div className="truncate font-semibold">
                        {entry.processName}
                      </div>
                      <div
                        className="mt-0.5 truncate font-mono text-[11px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {entry.executablePath || '—'}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 font-mono text-[11px] tabular-nums">
                      <div>PID {entry.pid}</div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        {entry.memoryMB.toFixed(1)} MB
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3">
                      <RiskBadge risk={entry.risk} t={t} compact />
                    </td>
                    <td
                      className="whitespace-nowrap px-3.5 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!entry.canTerminate ? (
                        <span
                          className="inline-flex items-center gap-1 text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Lock className="h-3 w-3" />
                          {t.protectedLabel}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onStop(entry)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors"
                          style={{
                            borderColor: 'var(--danger-bg)',
                            backgroundColor: 'var(--danger-bg)',
                            color: 'var(--danger-text)',
                          }}
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{t.stopPort}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
