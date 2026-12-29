import { Lock, PauseCircle, PlayCircle, Search } from 'lucide-react';
import { RefObject, useMemo, useState } from 'react';
import { RiskLevel, StartupItem, StartupSource } from '../../electron/core/types';
import { RiskBadge } from '../components/RiskBadge';
import { StringDict } from '../i18n/strings';

type StartupFilter = 'all' | 'enabled' | 'paused' | RiskLevel;

interface StartupViewProps {
  items: StartupItem[];
  selectedId: string | null;
  searchRef: RefObject<HTMLInputElement | null>;
  t: StringDict;
  onSelect: (item: StartupItem) => void;
  onToggle: (item: StartupItem) => void;
}

export function StartupView({
  items,
  selectedId,
  searchRef,
  t,
  onSelect,
  onToggle,
}: StartupViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StartupFilter>('all');

  const sourceLabel = (src: StartupSource): string => {
    switch (src) {
      case 'hkcu_run':
        return t.sourceHkcu;
      case 'hklm_run':
        return t.sourceHklm;
      case 'startup_folder':
        return t.sourceFolder;
      case 'scheduled_task':
        return t.sourceTask;
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'enabled' && !item.enabled) return false;
      if (filter === 'paused' && item.enabled) return false;
      if (
        (filter === 'safe' || filter === 'review' || filter === 'locked') &&
        item.risk !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.publisher.toLowerCase().includes(q) ||
        item.command.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [items, query, filter]);

  const filterChips: { id: StartupFilter; label: string }[] = [
    { id: 'all', label: t.filterAll },
    { id: 'enabled', label: t.filterEnabled },
    { id: 'paused', label: t.filterPaused },
    { id: 'safe', label: t.safeShort },
    { id: 'review', label: t.reviewShort },
    { id: 'locked', label: t.lockedShort },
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
            placeholder={t.searchStartupPlaceholder}
            className="w-full rounded-xl border py-2 pl-9 pr-3 text-xs outline-none transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filterChips.map((chip) => {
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
            {t.emptyStartups}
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
                <th className="px-3.5 py-3">{t.colName}</th>
                <th className="w-[118px] px-2.5 py-3">{t.colSource}</th>
                <th className="w-[92px] px-2.5 py-3">{t.colRisk}</th>
                <th className="w-[78px] px-2.5 py-3">{t.colStatus}</th>
                <th className="w-[100px] px-3.5 py-3 text-right">{t.colAction}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const selected = item.id === selectedId;
                return (
                  <tr
                    key={item.id}
                    onClick={() => onSelect(item)}
                    className="cursor-pointer border-b transition-colors last:border-b-0"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: selected
                        ? 'var(--bg-surface-active)'
                        : 'transparent',
                    }}
                  >
                    <td className="min-w-0 px-3.5 py-3">
                      <div className="truncate font-semibold">{item.name}</div>
                      <div
                        className="mt-0.5 truncate text-[11px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {item.publisher}
                        {item.signatureStatus === 'NotSigned'
                          ? ` · ${t.signatureUnsigned}`
                          : ''}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3">
                      <span
                        className="inline-block max-w-full truncate rounded-md px-2 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {sourceLabel(item.source)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3">
                      <RiskBadge risk={item.risk} t={t} compact />
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: item.enabled
                              ? 'var(--safe-text)'
                              : 'var(--text-muted)',
                          }}
                        />
                        <span
                          style={{
                            color: item.enabled
                              ? 'var(--text-primary)'
                              : 'var(--text-muted)',
                          }}
                        >
                          {item.enabled ? t.statusEnabled : t.statusPaused}
                        </span>
                      </span>
                    </td>
                    <td
                      className="whitespace-nowrap px-3.5 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!item.canToggle ? (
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
                          onClick={() => onToggle(item)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors"
                          style={{
                            borderColor: item.enabled
                              ? 'var(--border-strong)'
                              : 'var(--safe-border)',
                            backgroundColor: item.enabled
                              ? 'transparent'
                              : 'var(--safe-bg)',
                            color: item.enabled
                              ? 'var(--text-primary)'
                              : 'var(--safe-text)',
                          }}
                        >
                          {item.enabled ? (
                            <PauseCircle className="h-3.5 w-3.5" />
                          ) : (
                            <PlayCircle className="h-3.5 w-3.5" />
                          )}
                          <span>{item.enabled ? t.pause : t.resume}</span>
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

      <p className="mt-2.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
        {t.elevationHint}
      </p>
    </div>
  );
}
