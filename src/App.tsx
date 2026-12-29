import {
  ArchiveRestore,
  FlaskConical,
  LayoutDashboard,
  Network,
  Power,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AuditEntry,
  PortEntry,
  StartupItem,
  SystemSnapshot,
} from '../electron/core/types';
import { ConfirmModal, ConfirmState } from './components/ConfirmModal';
import { DetailDrawer, InspectorTarget } from './components/DetailDrawer';
import { Titlebar } from './components/Titlebar';
import { Locale, STRINGS } from './i18n/strings';
import { desktopApi, isElectronRuntime } from './lib/bridge';
import { NavTab, OverviewView } from './views/OverviewView';
import { PortsView } from './views/PortsView';
import { StartupView } from './views/StartupView';
import { VaultView } from './views/VaultView';

interface ToastState {
  ok: boolean;
  text: string;
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('purestart:theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: light)').matches
      ? 'light'
      : 'dark';
  });

  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem('purestart:locale');
    if (saved === 'zh' || saved === 'en') return saved;
    return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  });

  const [demoMode, setDemoMode] = useState<boolean>(() => !isElectronRuntime());
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [inspector, setInspector] = useState<InspectorTarget>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const searchRef = useRef<HTMLInputElement | null>(null);
  const t = STRINGS[locale];

  const showToast = useCallback((ok: boolean, text: string) => {
    setToast({ ok, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('purestart:theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('purestart:locale', locale);
  }, [locale]);

  useEffect(() => {
    void desktopApi.getWindowState().then((s) => setMaximized(s.maximized));
    return desktopApi.onWindowStateChange((s) => setMaximized(s.maximized));
  }, []);

  const refreshScan = useCallback(
    async (mode: boolean) => {
      setIsScanning(true);
      try {
        const next = await desktopApi.scanAll(mode);
        setSnapshot(next);
        // Keep inspector synced with latest state
        setInspector((prev) => {
          if (!prev) return null;
          if (prev.type === 'startup') {
            const match = next.startups.find((s) => s.id === prev.item.id);
            return match ? { type: 'startup', item: match } : null;
          }
          const match = next.ports.find((p) => p.id === prev.item.id);
          return match ? { type: 'port', item: match } : null;
        });
      } catch (err) {
        showToast(
          false,
          err instanceof Error ? err.message : 'Scan failed unexpectedly.'
        );
      } finally {
        setIsScanning(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void refreshScan(demoMode);
  }, [demoMode, refreshScan]);

  // Global keyboard shortcuts: Ctrl+K focuses search, Escape closes inspector
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (activeTab === 'overview' || activeTab === 'vault') {
          setActiveTab('startup');
          window.setTimeout(() => searchRef.current?.focus(), 40);
        } else {
          searchRef.current?.focus();
        }
      } else if (e.key === 'Escape' && !confirmState && inspector) {
        setInspector(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, confirmState, inspector]);

  const handleToggleStartup = useCallback(
    (item: StartupItem) => {
      if (!item.canToggle) return;

      if (!item.enabled) {
        // Restoring is non-destructive, execute directly
        void (async () => {
          const res = await desktopApi.toggleStartup(item.id, true, demoMode);
          showToast(res.ok, locale === 'zh' ? res.messageZh : res.messageEn);
          await refreshScan(demoMode);
        })();
        return;
      }

      setConfirmState({
        kind: 'pause_startup',
        title: t.confirmPauseTitle,
        body: t.confirmPauseBody.replace('{name}', item.name),
        confirmLabel: t.confirmPauseBtn,
        destructive: false,
        onConfirm: async () => {
          setModalBusy(true);
          try {
            const res = await desktopApi.toggleStartup(item.id, false, demoMode);
            showToast(res.ok, locale === 'zh' ? res.messageZh : res.messageEn);
            await refreshScan(demoMode);
            setConfirmState(null);
          } finally {
            setModalBusy(false);
          }
        },
      });
    },
    [demoMode, locale, refreshScan, showToast, t]
  );

  const handleStopPort = useCallback(
    (entry: PortEntry) => {
      if (!entry.canTerminate) return;
      setConfirmState({
        kind: 'stop_port',
        title: t.confirmStopTitle,
        body: t.confirmStopBody
          .replace('{name}', entry.processName)
          .replace('{pid}', String(entry.pid))
          .replace('{port}', String(entry.localPort)),
        confirmLabel: t.confirmStopBtn,
        destructive: true,
        onConfirm: async () => {
          setModalBusy(true);
          try {
            const res = await desktopApi.terminateProcess(
              entry.pid,
              entry.processName,
              demoMode
            );
            showToast(res.ok, locale === 'zh' ? res.messageZh : res.messageEn);
            await refreshScan(demoMode);
            setConfirmState(null);
          } finally {
            setModalBusy(false);
          }
        },
      });
    },
    [demoMode, locale, refreshScan, showToast, t]
  );

  const handleRestoreVault = useCallback(
    async (entry: AuditEntry) => {
      const res = await desktopApi.restoreVaultEntry(entry.id, demoMode);
      showToast(res.ok, locale === 'zh' ? res.messageZh : res.messageEn);
      await refreshScan(demoMode);
    },
    [demoMode, locale, refreshScan, showToast]
  );

  const handleRevealPath = useCallback(
    async (targetPath: string) => {
      const res = await desktopApi.revealPath(targetPath);
      if (!res.ok) {
        showToast(false, locale === 'zh' ? res.messageZh : res.messageEn);
      }
    },
    [locale, showToast]
  );

  const navItems: {
    id: NavTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'overview', label: t.navOverview, icon: LayoutDashboard },
    {
      id: 'startup',
      label: t.navStartup,
      icon: Power,
      badge: snapshot?.summary.enabledStartups,
    },
    {
      id: 'ports',
      label: t.navPorts,
      icon: Network,
      badge: snapshot?.summary.listeningPorts,
    },
    {
      id: 'vault',
      label: t.navVault,
      icon: ArchiveRestore,
      badge: snapshot?.summary.vaultActiveCount || undefined,
    },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <Titlebar
        t={t}
        locale={locale}
        theme={theme}
        demoMode={demoMode}
        isScanning={isScanning}
        maximized={maximized}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onToggleLocale={() => setLocale((prev) => (prev === 'zh' ? 'en' : 'zh'))}
        onToggleDemo={() => {
          setInspector(null);
          setDemoMode((prev) => !prev);
        }}
        onRefresh={() => void refreshScan(demoMode)}
        onWindowAction={(a) => void desktopApi.windowControl(a)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside
          className="flex w-56 shrink-0 flex-col justify-between border-r p-3"
          style={{
            backgroundColor: 'var(--bg-sidebar)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <nav className="space-y-1" aria-label="Primary Navigation">
            {navItems.map((nav) => {
              const Icon = nav.icon;
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    boxShadow: active ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className="h-4 w-4"
                      style={{
                        color: active ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    />
                    <span>{nav.label}</span>
                  </span>
                  {typeof nav.badge === 'number' && (
                    <span
                      className="tabular-nums rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-soft)'
                          : 'var(--bg-canvas)',
                        color: active ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      {nav.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Calm Footer */}
          <div
            className="rounded-xl border p-3 text-[11px]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <div className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--safe-text)' }}>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Safety-First</span>
            </div>
            <p className="mt-1 leading-relaxed">{t.zeroTelemetryNote}</p>
          </div>
        </aside>

        {/* Main content area */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {demoMode && (
            <div
              className="flex items-center gap-2 border-b px-6 py-2 text-xs"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
              }}
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span>{t.demoBanner}</span>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto">
            {!snapshot ? (
              <div
                className="flex h-full items-center justify-center text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                {t.scanning}
              </div>
            ) : activeTab === 'overview' ? (
              <OverviewView
                snapshot={snapshot}
                t={t}
                onNavigate={(tab) => setActiveTab(tab)}
                onSelectStartup={(item) => {
                  setActiveTab('startup');
                  setInspector({ type: 'startup', item });
                }}
              />
            ) : activeTab === 'startup' ? (
              <StartupView
                items={snapshot.startups}
                selectedId={
                  inspector?.type === 'startup' ? inspector.item.id : null
                }
                searchRef={searchRef}
                t={t}
                onSelect={(item) => setInspector({ type: 'startup', item })}
                onToggle={handleToggleStartup}
              />
            ) : activeTab === 'ports' ? (
              <PortsView
                entries={snapshot.ports}
                selectedId={inspector?.type === 'port' ? inspector.item.id : null}
                searchRef={searchRef}
                t={t}
                onSelect={(item) => setInspector({ type: 'port', item })}
                onStop={handleStopPort}
              />
            ) : (
              <VaultView
                entries={snapshot.auditLog}
                t={t}
                onRestore={(e) => void handleRestoreVault(e)}
              />
            )}
          </div>
        </main>

        {/* Right-hand Detail Drawer */}
        <DetailDrawer
          target={inspector}
          locale={locale}
          t={t}
          onClose={() => setInspector(null)}
          onRevealPath={(p) => void handleRevealPath(p)}
          onToggleStartup={handleToggleStartup}
          onStopPort={handleStopPort}
        />
      </div>

      {/* Confirm modal */}
      <ConfirmModal
        state={confirmState}
        busy={modalBusy}
        t={t}
        onClose={() => setConfirmState(null)}
      />

      {/* Floating toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-md rounded-xl border px-4 py-2.5 text-xs font-medium shadow-lg"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: toast.ok ? 'var(--safe-border)' : 'var(--danger-bg)',
            color: toast.ok ? 'var(--safe-text)' : 'var(--danger-text)',
          }}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
