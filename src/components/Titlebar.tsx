import {
  FlaskConical,
  Globe,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import { Locale, StringDict } from '../i18n/strings';
import { isElectronRuntime } from '../lib/bridge';

interface TitlebarProps {
  t: StringDict;
  locale: Locale;
  theme: 'light' | 'dark';
  demoMode: boolean;
  isScanning: boolean;
  maximized: boolean;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
  onToggleDemo: () => void;
  onRefresh: () => void;
  onWindowAction: (action: 'minimize' | 'maximize' | 'close') => void;
}

export function Titlebar({
  t,
  locale,
  theme,
  demoMode,
  isScanning,
  maximized,
  onToggleTheme,
  onToggleLocale,
  onToggleDemo,
  onRefresh,
  onWindowAction,
}: TitlebarProps) {
  const showWindowControls = isElectronRuntime();

  return (
    <header
      className="drag-region flex h-12 shrink-0 items-center justify-between border-b px-4"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Brand mark */}
      <div className="flex items-center gap-2.5">
        <div
          className="flex h-7 w-7 items-center justify-center rounded-lg"
          style={{
            background: 'linear-gradient(135deg, #30D158 0%, #0A84FF 100%)',
          }}
        >
          <Shield className="h-4 w-4 text-white" aria-hidden="true" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold tracking-tight">{t.appName}</span>
          <span
            className="hidden text-xs sm:inline"
            style={{ color: 'var(--text-muted)' }}
          >
            {t.appTagline}
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="no-drag flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleDemo}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors"
          style={{
            backgroundColor: demoMode ? 'var(--accent-soft)' : 'transparent',
            color: demoMode ? 'var(--accent)' : 'var(--text-secondary)',
            border: `1px solid ${demoMode ? 'var(--accent)' : 'var(--border-subtle)'}`,
          }}
          title={demoMode ? t.demoMode : t.liveMode}
        >
          <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{demoMode ? t.demoMode : t.liveMode}</span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isScanning}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-subtle)',
          }}
          aria-label={t.refresh}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden md:inline">
            {isScanning ? t.scanning : t.refresh}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleLocale}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors"
          style={{
            color: 'var(--text-secondary)',
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
          aria-label="Switch language"
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{locale === 'zh' ? 'EN' : '中'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors"
          style={{
            color: 'var(--text-secondary)',
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
          aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
          title={theme === 'dark' ? t.themeLight : t.themeDark}
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {showWindowControls && (
          <div
            className="ml-2 flex items-center border-l pl-2"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => onWindowAction('minimize')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Minimize"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onWindowAction('maximize')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/10"
              style={{ color: 'var(--text-secondary)' }}
              aria-label={maximized ? 'Restore' : 'Maximize'}
            >
              {maximized ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onWindowAction('close')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[#d70015] hover:text-white"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
