import { DemoStore } from '../../electron/core/demo-data';
import { ActionResult, PureStartApi, SystemSnapshot } from '../../electron/core/types';

declare global {
  interface Window {
    purestart?: PureStartApi;
  }
}

// Browser preview fallback when opened outside Electron (e.g. Vite preview)
const fallbackDemo = new DemoStore();

export function isElectronRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.purestart);
}

export const desktopApi: PureStartApi = {
  async scanAll(demoMode: boolean): Promise<SystemSnapshot> {
    if (window.purestart) {
      return window.purestart.scanAll(demoMode);
    }
    return fallbackDemo.getSnapshot();
  },

  async toggleStartup(
    itemId: string,
    enable: boolean,
    demoMode: boolean
  ): Promise<ActionResult> {
    if (window.purestart) {
      return window.purestart.toggleStartup(itemId, enable, demoMode);
    }
    const ok = fallbackDemo.toggleStartup(itemId, enable);
    return ok
      ? {
          ok: true,
          messageEn: enable ? 'Demo item restored.' : 'Demo item paused to Vault.',
          messageZh: enable ? '演示模式：已恢复该启动项。' : '演示模式：已暂停并存入回滚保险库。',
        }
      : {
          ok: false,
          messageEn: 'Protected item cannot be modified.',
          messageZh: '受保护项不可修改。',
        };
  },

  async restoreVaultEntry(
    entryId: string,
    demoMode: boolean
  ): Promise<ActionResult> {
    if (window.purestart) {
      return window.purestart.restoreVaultEntry(entryId, demoMode);
    }
    const ok = fallbackDemo.restoreVaultEntry(entryId);
    return ok
      ? {
          ok: true,
          messageEn: 'Demo item restored from Vault.',
          messageZh: '演示模式：已从保险库还原。',
        }
      : {
          ok: false,
          messageEn: 'Already restored.',
          messageZh: '该条目已还原。',
        };
  },

  async terminateProcess(
    pid: number,
    processName: string,
    demoMode: boolean
  ): Promise<ActionResult> {
    if (window.purestart) {
      return window.purestart.terminateProcess(pid, processName, demoMode);
    }
    const ok = fallbackDemo.terminateProcess(pid);
    return ok
      ? {
          ok: true,
          messageEn: `Demo stopped ${processName} (PID ${pid}).`,
          messageZh: `演示模式：已释放 ${processName} (PID ${pid}) 端口。`,
        }
      : {
          ok: false,
          messageEn: 'Protected process cannot be stopped.',
          messageZh: '受保护的系统进程不可结束。',
        };
  },

  async revealPath(targetPath: string): Promise<ActionResult> {
    if (window.purestart) {
      return window.purestart.revealPath(targetPath);
    }
    return {
      ok: false,
      messageEn: 'Explorer reveal is available in the desktop app.',
      messageZh: '资源管理器定位仅在 Electron 桌面端可用。',
    };
  },

  async windowControl(action: 'minimize' | 'maximize' | 'close'): Promise<void> {
    if (window.purestart) {
      await window.purestart.windowControl(action);
    }
  },

  async getWindowState(): Promise<{ maximized: boolean }> {
    if (window.purestart) {
      return window.purestart.getWindowState();
    }
    return { maximized: false };
  },

  onWindowStateChange(cb: (state: { maximized: boolean }) => void): () => void {
    if (window.purestart) {
      return window.purestart.onWindowStateChange(cb);
    }
    return () => {};
  },
};
