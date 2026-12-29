import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { StringDict } from '../i18n/strings';

export interface ConfirmState {
  kind: 'pause_startup' | 'stop_port';
  title: string;
  body: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

interface ConfirmModalProps {
  state: ConfirmState | null;
  busy: boolean;
  t: StringDict;
  onClose: () => void;
}

export function ConfirmModal({ state, busy, t, onClose }: ConfirmModalProps) {
  useEffect(() => {
    if (!state) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state, busy, onClose]);

  if (!state) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: state.destructive
                ? 'var(--danger-bg)'
                : 'var(--accent-soft)',
              color: state.destructive ? 'var(--danger-text)' : 'var(--accent)',
            }}
          >
            {state.destructive ? (
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-modal-title"
              className="text-base font-semibold leading-snug"
            >
              {state.title}
            </h2>
            <p
              className="mt-2 text-sm leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {state.body}
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="cursor-pointer rounded-xl border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
              backgroundColor: 'transparent',
            }}
          >
            {t.confirmCancel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void state.onConfirm()}
            className="cursor-pointer rounded-xl px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              backgroundColor: state.destructive
                ? 'var(--danger-solid)'
                : 'var(--accent)',
            }}
          >
            {state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
