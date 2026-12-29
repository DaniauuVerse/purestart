import { app, BrowserWindow, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  checkIsAdmin,
  disableStartupReversible,
  enableStartupItem,
  restoreFromVault,
  scanWindowsPorts,
  scanWindowsStartups,
  terminateWindowsProcess,
} from './adapters/windows-system';
import { buildSummarySnapshot, DemoStore } from './core/demo-data';
import { ActionResult, StartupItem, SystemSnapshot } from './core/types';
import { AuditVault } from './core/vault';

let mainWindow: BrowserWindow | null = null;
let cachedStartups: StartupItem[] = [];
const demoStore = new DemoStore();
let vault: AuditVault;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1220,
    height: 780,
    minWidth: 960,
    minHeight: 620,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0F1115',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('purestart:window-state', { maximized: true });
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('purestart:window-state', { maximized: false });
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle(
    'purestart:scan-all',
    async (_event, demoMode: boolean): Promise<SystemSnapshot> => {
      if (demoMode) {
        return demoStore.getSnapshot();
      }
      const [rawStartups, ports, isAdmin] = await Promise.all([
        scanWindowsStartups(),
        scanWindowsPorts(process.pid),
        checkIsAdmin(),
      ]);
      const startups = vault.mergePausedStartups(rawStartups);
      cachedStartups = startups;
      return buildSummarySnapshot({
        startups,
        ports,
        auditLog: vault.list(),
        isDemoMode: false,
        isAdmin,
      });
    }
  );

  ipcMain.handle(
    'purestart:toggle-startup',
    async (
      _event,
      itemId: string,
      enable: boolean,
      demoMode: boolean
    ): Promise<ActionResult> => {
      if (demoMode) {
        const ok = demoStore.toggleStartup(itemId, enable);
        return ok
          ? {
              ok: true,
              messageEn: enable
                ? 'Demo startup item restored.'
                : 'Demo startup item paused and saved to Vault.',
              messageZh: enable
                ? '演示模式：已恢复该启动项。'
                : '演示模式：已暂停该启动项并记录快照。',
            }
          : {
              ok: false,
              messageEn: 'This item is protected and cannot be modified.',
              messageZh: '该项为系统锁定项，无法修改。',
            };
      }

      const item = cachedStartups.find((s) => s.id === itemId);
      if (!item) {
        return {
          ok: false,
          messageEn: 'Startup item not found in current scan. Refresh and try again.',
          messageZh: '当前扫描列表中未找到该项，请刷新后重试。',
        };
      }
      return enable
        ? enableStartupItem(item, vault)
        : disableStartupReversible(item, vault);
    }
  );

  ipcMain.handle(
    'purestart:restore-vault',
    async (
      _event,
      entryId: string,
      demoMode: boolean
    ): Promise<ActionResult> => {
      if (demoMode) {
        const ok = demoStore.restoreVaultEntry(entryId);
        return ok
          ? {
              ok: true,
              messageEn: 'Demo item restored from Audit Vault.',
              messageZh: '演示模式：已从回滚保险库还原该启动项。',
            }
          : {
              ok: false,
              messageEn: 'Entry already restored or unavailable.',
              messageZh: '该记录已恢复或不可还原。',
            };
      }
      return restoreFromVault(entryId, vault);
    }
  );

  ipcMain.handle(
    'purestart:terminate-process',
    async (
      _event,
      pid: number,
      processName: string,
      demoMode: boolean
    ): Promise<ActionResult> => {
      if (demoMode) {
        const ok = demoStore.terminateProcess(pid);
        return ok
          ? {
              ok: true,
              messageEn: `Demo process ${processName} (PID ${pid}) stopped.`,
              messageZh: `演示模式：已释放 ${processName} (PID ${pid}) 占用端口。`,
            }
          : {
              ok: false,
              messageEn: 'Protected system process cannot be terminated.',
              messageZh: '受保护的系统进程不可结束。',
            };
      }
      return terminateWindowsProcess(pid, processName, process.pid, vault);
    }
  );

  ipcMain.handle(
    'purestart:reveal-path',
    async (_event, targetPath: string): Promise<ActionResult> => {
      if (!targetPath || !fs.existsSync(targetPath)) {
        return {
          ok: false,
          messageEn: 'File path does not exist on this machine.',
          messageZh: '本机磁盘上找不到该文件路径（演示数据或已移除）。',
        };
      }
      shell.showItemInFolder(targetPath);
      return {
        ok: true,
        messageEn: 'Opened file location in Explorer.',
        messageZh: '已在资源管理器中定位文件。',
      };
    }
  );

  ipcMain.handle(
    'purestart:window-control',
    async (_event, action: 'minimize' | 'maximize' | 'close') => {
      if (!mainWindow) return;
      if (action === 'minimize') mainWindow.minimize();
      else if (action === 'maximize') {
        if (mainWindow.isMaximized()) mainWindow.unmaximize();
        else mainWindow.maximize();
      } else if (action === 'close') {
        mainWindow.close();
      }
    }
  );

  ipcMain.handle('purestart:window-state', async () => ({
    maximized: Boolean(mainWindow?.isMaximized()),
  }));
}

app.whenReady().then(() => {
  vault = new AuditVault(app.getPath('userData'));
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
