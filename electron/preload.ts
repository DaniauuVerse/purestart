import { contextBridge, ipcRenderer } from 'electron';
import { PureStartApi } from './core/types';

const api: PureStartApi = {
  scanAll: (demoMode) => ipcRenderer.invoke('purestart:scan-all', demoMode),
  toggleStartup: (itemId, enable, demoMode) =>
    ipcRenderer.invoke('purestart:toggle-startup', itemId, enable, demoMode),
  restoreVaultEntry: (entryId, demoMode) =>
    ipcRenderer.invoke('purestart:restore-vault', entryId, demoMode),
  terminateProcess: (pid, processName, demoMode) =>
    ipcRenderer.invoke(
      'purestart:terminate-process',
      pid,
      processName,
      demoMode
    ),
  revealPath: (targetPath) =>
    ipcRenderer.invoke('purestart:reveal-path', targetPath),
  windowControl: (action) =>
    ipcRenderer.invoke('purestart:window-control', action),
  getWindowState: () => ipcRenderer.invoke('purestart:window-state'),
  onWindowStateChange: (cb) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      state: { maximized: boolean }
    ) => cb(state);
    ipcRenderer.on('purestart:window-state', listener);
    return () => {
      ipcRenderer.removeListener('purestart:window-state', listener);
    };
  },
};

contextBridge.exposeInMainWorld('purestart', api);
