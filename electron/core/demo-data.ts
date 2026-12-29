import { computeQuietScore } from './risk-engine';
import { AuditEntry, PortEntry, StartupItem, SystemSnapshot } from './types';

function createInitialDemoStartups(): StartupItem[] {
  return [
    {
      id: 'hkcu_run::HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run::QuickSyncUpdater',
      name: 'QuickSyncUpdater',
      command: 'powershell.exe -WindowStyle Hidden -File "C:\\Users\\Demo\\AppData\\Local\\Temp\\quicksync-check.ps1"',
      executablePath: 'C:\\Users\\Demo\\AppData\\Local\\Temp\\quicksync-check.ps1',
      publisher: 'Unknown',
      signatureStatus: 'NotSigned',
      source: 'hkcu_run',
      location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
      enabled: true,
      risk: 'review',
      riskReasonEn:
        'Launches via script interpreter or temporary directory. Verify publisher before keeping enabled.',
      riskReasonZh: '通过脚本解释器或临时目录启动，建议核实来源后再决定保留或暂停。',
      impact: 'medium',
      canToggle: true,
      requiresAdmin: false,
    },
    {
      id: 'hklm_run::HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run::RtkAudUService',
      name: 'Realtek HD Audio Universal Service',
      command: '"C:\\Windows\\System32\\DriverStore\\FileRepository\\realtek\\RtkAudUService64.exe" -background',
      executablePath: 'C:\\Windows\\System32\\DriverStore\\FileRepository\\realtek\\RtkAudUService64.exe',
      publisher: 'Realtek Semiconductor Corp.',
      signatureStatus: 'Valid',
      source: 'hklm_run',
      location: 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
      enabled: true,
      risk: 'review',
      riskReasonEn:
        'Hardware driver or peripheral companion utility. Pausing may disable tray controls or hotkeys.',
      riskReasonZh: '硬件驱动或外设配套组件，暂停后可能影响音频面板或快捷键功能。',
      impact: 'low',
      canToggle: true,
      requiresAdmin: true,
    },
    {
      id: 'hkcu_run::HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run::Steam',
      name: 'Steam Client Bootstrapper',
      command: '"C:\\Program Files (x86)\\Steam\\steam.exe" -silent',
      executablePath: 'C:\\Program Files (x86)\\Steam\\steam.exe',
      publisher: 'Valve Corp.',
      signatureStatus: 'Valid',
      source: 'hkcu_run',
      location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
      enabled: true,
      risk: 'safe',
      riskReasonEn:
        'Optional desktop app or updater. Safe to pause at login; you can launch it manually anytime.',
      riskReasonZh: '常见第三方可选应用或更新程序，可安全暂停开机自启，需要时手动打开即可。',
      impact: 'high',
      canToggle: true,
      requiresAdmin: false,
    },
    {
      id: 'hkcu_run::HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run::Discord',
      name: 'Discord',
      command: '"C:\\Users\\Demo\\AppData\\Local\\Discord\\Update.exe" --processStart Discord.exe',
      executablePath: 'C:\\Users\\Demo\\AppData\\Local\\Discord\\Update.exe',
      publisher: 'Discord Inc.',
      signatureStatus: 'Valid',
      source: 'hkcu_run',
      location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
      enabled: true,
      risk: 'safe',
      riskReasonEn:
        'Optional desktop app or updater. Safe to pause at login; you can launch it manually anytime.',
      riskReasonZh: '常见第三方可选应用或更新程序，可安全暂停开机自启，需要时手动打开即可。',
      impact: 'high',
      canToggle: true,
      requiresAdmin: false,
    },
    {
      id: 'hkcu_run::HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run::Spotify',
      name: 'Spotify',
      command: '"C:\\Users\\Demo\\AppData\\Roaming\\Spotify\\Spotify.exe" --autostart --minimized',
      executablePath: 'C:\\Users\\Demo\\AppData\\Roaming\\Spotify\\Spotify.exe',
      publisher: 'Spotify AB',
      signatureStatus: 'Valid',
      source: 'hkcu_run',
      location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
      enabled: false,
      risk: 'safe',
      riskReasonEn:
        'Optional desktop app or updater. Safe to pause at login; you can launch it manually anytime.',
      riskReasonZh: '常见第三方可选应用或更新程序，可安全暂停开机自启，需要时手动打开即可。',
      impact: 'high',
      canToggle: true,
      requiresAdmin: false,
      vaultEntryId: 'demo_vault_1',
    },
    {
      id: 'startup_folder::C:\\Users\\Demo\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup::Snipaste.lnk',
      name: 'Snipaste',
      command: 'C:\\Tools\\Snipaste\\Snipaste.exe',
      executablePath: 'C:\\Tools\\Snipaste\\Snipaste.exe',
      publisher: 'Levitation Studio',
      signatureStatus: 'Valid',
      source: 'startup_folder',
      location: 'C:\\Users\\Demo\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup',
      enabled: true,
      risk: 'safe',
      riskReasonEn:
        'Optional desktop app or updater. Safe to pause at login; you can launch it manually anytime.',
      riskReasonZh: '常见第三方可选应用或更新程序，可安全暂停开机自启，需要时手动打开即可。',
      impact: 'low',
      canToggle: true,
      requiresAdmin: false,
    },
    {
      id: 'scheduled_task::\\Adobe\\::AdobeGCInvoker-1.0',
      name: 'AdobeGCInvoker-1.0',
      command: '"C:\\Program Files (x86)\\Common Files\\Adobe\\AdobeGCClient\\AGCInvokerUtility.exe"',
      executablePath: 'C:\\Program Files (x86)\\Common Files\\Adobe\\AdobeGCClient\\AGCInvokerUtility.exe',
      publisher: 'Adobe Inc.',
      signatureStatus: 'Valid',
      source: 'scheduled_task',
      location: '\\Adobe\\',
      enabled: false,
      risk: 'safe',
      riskReasonEn:
        'Optional desktop app or updater. Safe to pause at login; you can launch it manually anytime.',
      riskReasonZh: '常见第三方可选应用或更新程序，可安全暂停开机自启，需要时手动打开即可。',
      impact: 'medium',
      canToggle: true,
      requiresAdmin: true,
      vaultEntryId: 'demo_vault_2',
    },
    {
      id: 'hklm_run::HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run::SecurityHealth',
      name: 'Windows Security Notification',
      command: '%windir%\\system32\\SecurityHealthSystray.exe',
      executablePath: 'C:\\Windows\\System32\\SecurityHealthSystray.exe',
      publisher: 'Microsoft Windows',
      signatureStatus: 'Valid',
      source: 'hklm_run',
      location: 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
      enabled: true,
      risk: 'locked',
      riskReasonEn:
        'Protected Windows system or security component. Locked to prevent boot instability.',
      riskReasonZh: '受保护的 Windows 核心或安全组件，已锁定以防止系统异常。',
      impact: 'low',
      canToggle: false,
      requiresAdmin: true,
    },
  ];
}

function createInitialDemoPorts(): PortEntry[] {
  return [
    {
      id: 'TCP-0.0.0.0-445-4',
      protocol: 'TCP',
      localAddress: '0.0.0.0',
      localPort: 445,
      state: 'Listen',
      pid: 4,
      processName: 'System',
      executablePath: 'C:\\Windows\\System32\\ntoskrnl.exe',
      memoryMB: 1.2,
      risk: 'locked',
      riskReasonEn:
        'Core Windows networking or OS service. Terminating is blocked to keep Windows stable.',
      riskReasonZh: 'Windows 系统关键网络服务，已锁定禁止误杀以保障系统稳定。',
      category: 'system',
      canTerminate: false,
    },
    {
      id: 'TCP-127.0.0.1-3000-14208',
      protocol: 'TCP',
      localAddress: '127.0.0.1',
      localPort: 3000,
      state: 'Listen',
      pid: 14208,
      processName: 'node',
      executablePath: 'C:\\Program Files\\nodejs\\node.exe',
      memoryMB: 118.4,
      risk: 'safe',
      riskReasonEn:
        'Local developer runtime or database server. Safe to stop when freeing a conflicting port.',
      riskReasonZh: '本地开发服务或数据库进程，端口冲突时可安全释放。',
      category: 'dev',
      canTerminate: true,
    },
    {
      id: 'TCP-127.0.0.1-5173-18840',
      protocol: 'TCP',
      localAddress: '127.0.0.1',
      localPort: 5173,
      state: 'Listen',
      pid: 18840,
      processName: 'node',
      executablePath: 'C:\\Program Files\\nodejs\\node.exe',
      memoryMB: 92.6,
      risk: 'safe',
      riskReasonEn:
        'Local developer runtime or database server. Safe to stop when freeing a conflicting port.',
      riskReasonZh: '本地开发服务或数据库进程，端口冲突时可安全释放。',
      category: 'dev',
      canTerminate: true,
    },
    {
      id: 'TCP-127.0.0.1-5432-6104',
      protocol: 'TCP',
      localAddress: '127.0.0.1',
      localPort: 5432,
      state: 'Listen',
      pid: 6104,
      processName: 'postgres',
      executablePath: 'C:\\Program Files\\PostgreSQL\\16\\bin\\postgres.exe',
      memoryMB: 46.8,
      risk: 'safe',
      riskReasonEn:
        'Local developer runtime or database server. Safe to stop when freeing a conflicting port.',
      riskReasonZh: '本地开发服务或数据库进程，端口冲突时可安全释放。',
      category: 'dev',
      canTerminate: true,
    },
    {
      id: 'TCP-127.0.0.1-7890-9012',
      protocol: 'TCP',
      localAddress: '127.0.0.1',
      localPort: 7890,
      state: 'Listen',
      pid: 9012,
      processName: 'mihomo',
      executablePath: 'C:\\Program Files\\Clash Verge\\mihomo.exe',
      memoryMB: 64.2,
      risk: 'review',
      riskReasonEn:
        'Local proxy or network gateway listener. Stopping it will interrupt active routed connections.',
      riskReasonZh: '本地代理或网络网关监听端口，停止后将中断依赖该端口的网络连接。',
      category: 'network',
      canTerminate: true,
    },
    {
      id: 'TCP-127.0.0.1-8080-22190',
      protocol: 'TCP',
      localAddress: '127.0.0.1',
      localPort: 8080,
      state: 'Listen',
      pid: 22190,
      processName: 'python',
      executablePath: 'C:\\Users\\Demo\\AppData\\Local\\Programs\\Python\\Python312\\python.exe',
      memoryMB: 78.5,
      risk: 'safe',
      riskReasonEn:
        'Local developer runtime or database server. Safe to stop when freeing a conflicting port.',
      riskReasonZh: '本地开发服务或数据库进程，端口冲突时可安全释放。',
      category: 'dev',
      canTerminate: true,
    },
  ];
}

function createInitialDemoVault(): AuditEntry[] {
  return [
    {
      id: 'demo_vault_1',
      timestamp: new Date(Date.now() - 3600_000 * 3).toISOString(),
      action: 'disable_startup',
      targetName: 'Spotify',
      source: 'hkcu_run',
      location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
      reversible: true,
      restored: false,
      snapshot: {
        startupId:
          'hkcu_run::HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run::Spotify',
        registryPath: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
        valueName: 'Spotify',
        command:
          '"C:\\Users\\Demo\\AppData\\Roaming\\Spotify\\Spotify.exe" --autostart --minimized',
      },
    },
    {
      id: 'demo_vault_2',
      timestamp: new Date(Date.now() - 3600_000 * 18).toISOString(),
      action: 'disable_startup',
      targetName: 'AdobeGCInvoker-1.0',
      source: 'scheduled_task',
      location: '\\Adobe\\',
      reversible: true,
      restored: false,
      snapshot: {
        startupId: 'scheduled_task::\\Adobe\\::AdobeGCInvoker-1.0',
        taskPath: '\\Adobe\\',
        taskName: 'AdobeGCInvoker-1.0',
      },
    },
  ];
}

export class DemoStore {
  private startups: StartupItem[] = createInitialDemoStartups();
  private ports: PortEntry[] = createInitialDemoPorts();
  private auditLog: AuditEntry[] = createInitialDemoVault();

  getSnapshot(): SystemSnapshot {
    return buildSummarySnapshot({
      startups: this.startups,
      ports: this.ports,
      auditLog: this.auditLog,
      isDemoMode: true,
      isAdmin: true,
    });
  }

  toggleStartup(itemId: string, enable: boolean): boolean {
    const idx = this.startups.findIndex((s) => s.id === itemId);
    if (idx < 0 || !this.startups[idx].canToggle) return false;
    const item = this.startups[idx];

    if (!enable) {
      const entryId = `demo_vault_${Date.now()}`;
      this.startups[idx] = { ...item, enabled: false, vaultEntryId: entryId };
      this.auditLog.unshift({
        id: entryId,
        timestamp: new Date().toISOString(),
        action: 'disable_startup',
        targetName: item.name,
        source: item.source,
        location: item.location,
        reversible: true,
        restored: false,
        snapshot: { startupId: item.id, command: item.command },
      });
    } else {
      this.startups[idx] = { ...item, enabled: true, vaultEntryId: undefined };
      this.auditLog = this.auditLog.map((e) =>
        e.snapshot.startupId === item.id && !e.restored
          ? { ...e, restored: true }
          : e
      );
      this.auditLog.unshift({
        id: `demo_restore_${Date.now()}`,
        timestamp: new Date().toISOString(),
        action: 'restore_startup',
        targetName: item.name,
        source: item.source,
        location: item.location,
        reversible: false,
        restored: true,
        snapshot: { startupId: item.id },
      });
    }
    return true;
  }

  restoreVaultEntry(entryId: string): boolean {
    const entry = this.auditLog.find((e) => e.id === entryId);
    if (!entry || entry.restored) return false;
    const startupId = entry.snapshot.startupId;
    if (startupId) {
      return this.toggleStartup(startupId, true);
    }
    return false;
  }

  terminateProcess(pid: number): boolean {
    const target = this.ports.find((p) => p.pid === pid);
    if (!target || !target.canTerminate) return false;
    this.ports = this.ports.filter((p) => p.pid !== pid);
    this.auditLog.unshift({
      id: `demo_kill_${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: 'terminate_process',
      targetName: `${target.processName} (PID ${pid}, :${target.localPort})`,
      source: 'process',
      location: target.executablePath || `PID ${pid}`,
      reversible: false,
      restored: false,
      snapshot: { pid },
    });
    return true;
  }
}

export function buildSummarySnapshot(params: {
  startups: StartupItem[];
  ports: PortEntry[];
  auditLog: AuditEntry[];
  isDemoMode: boolean;
  isAdmin: boolean;
}): SystemSnapshot {
  const { startups, ports, auditLog, isDemoMode, isAdmin } = params;
  return {
    startups,
    ports,
    auditLog,
    summary: {
      totalStartups: startups.length,
      enabledStartups: startups.filter((s) => s.enabled).length,
      safeCount: startups.filter((s) => s.risk === 'safe').length,
      reviewCount: startups.filter((s) => s.risk === 'review').length,
      lockedCount: startups.filter((s) => s.risk === 'locked').length,
      listeningPorts: ports.length,
      devPorts: ports.filter((p) => p.category === 'dev').length,
      vaultActiveCount: auditLog.filter(
        (e) => e.action === 'disable_startup' && e.reversible && !e.restored
      ).length,
      quietScore: computeQuietScore(startups),
      isDemoMode,
      isAdmin,
      scannedAt: new Date().toISOString(),
    },
  };
}
