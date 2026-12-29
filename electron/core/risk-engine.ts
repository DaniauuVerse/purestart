import {
  ImpactLevel,
  PortCategory,
  RiskLevel,
  SignatureStatus,
  StartupItem,
  StartupSource,
} from './types';

const LOCKED_STARTUP_PATTERNS = [
  /securityhealth/i,
  /windows\s*defender/i,
  /msmpeng/i,
  /ctfmon/i,
  /winlogon/i,
  /userinit/i,
  /explorer\.exe$/i,
  /onedrivesetup/i,
];

const LOCKED_PROCESS_NAMES = new Set([
  'system',
  'idle',
  'registry',
  'smss',
  'csrss',
  'wininit',
  'winlogon',
  'services',
  'lsass',
  'svchost',
  'dwm',
  'explorer',
  'msmpeng',
  'securityhealthservice',
  'fontdrvhost',
  'memory compression',
  'spoolsv',
  'searchindexer',
  'taskhostw',
  'sihost',
  'ctfmon',
]);

const KNOWN_SAFE_OPTIONAL_APPS = [
  /steam/i,
  /discord/i,
  /spotify/i,
  /epicgames/i,
  /wechat/i,
  /\bqq(\.exe)?\b/i,
  /dingtalk/i,
  /feishu|lark/i,
  /slack/i,
  /notion/i,
  /onedrive/i,
  /dropbox/i,
  /adobe|ccxprocess|creative\s*cloud/i,
  /edgeupdate|msedge|googleupdate|chrome/i,
  /clash|v2ray|mihomo|flclash/i,
  /everything/i,
  /snipaste|pixpin/i,
  /powertoys/i,
  /telegram/i,
  /bilibili|netease|cloudmusic/i,
  /riotclient|battlenet|ubisoft/i,
  /wps|ksolaunch/i,
  /baidu|xunlei|thunder/i,
];

const HARDWARE_REVIEW_PATTERNS = [
  /realtek|rtkaud|ravcpl/i,
  /nvidia|nvcontainer|nvdisplay/i,
  /intel|igfx|hkcmd/i,
  /amd|radeon|cncmd/i,
  /logi|logitech|razer|corsair/i,
  /synaptics|syntpenh|elan/i,
  /dolby|nahimic|waves/i,
];

const SCRIPT_OR_TEMP_PATTERNS = [
  /\\temp\\/i,
  /\\downloads\\/i,
  /\.(bat|cmd|vbs|vbe|js|jse|ps1|hta|scr)\b/i,
  /\b(wscript|cscript|mshta|powershell|pwsh|cmd)\.exe\b/i,
];

const DEV_PROCESS_PATTERNS = [
  /^node$/i,
  /^deno$/i,
  /^bun$/i,
  /^python(\d+(\.\d+)?)?$/i,
  /^uvicorn$/i,
  /^java(w)?$/i,
  /^go$/i,
  /^cargo$/i,
  /^dotnet$/i,
  /^ruby$/i,
  /^php(-cgi)?$/i,
  /^vite$/i,
  /^esbuild$/i,
  /^nginx$/i,
  /^caddy$/i,
  /^postgres$/i,
  /^mysqld$/i,
  /^mongod$/i,
  /^redis-server$/i,
  /^docker/i,
  /^wsl/i,
  /^code$/i,
];

const HIGH_IMPACT_PATTERNS = [
  /steam|epicgames|discord|spotify|teams|slack|adobe|ccxprocess|wechat|qq|chrome|msedge|onedrive|wps/i,
];

export function extractExecutablePath(command: string): string {
  const trimmed = (command || '').trim();
  if (!trimmed) return '';

  // Quoted executable path: "C:\Program Files\App\app.exe" --flag
  if (trimmed.startsWith('"')) {
    const endQuote = trimmed.indexOf('"', 1);
    if (endQuote > 1) {
      return trimmed.slice(1, endQuote).trim();
    }
  }

  // Unquoted path containing executable extension
  const exeMatch = trimmed.match(
    /^([A-Za-z]:\\[^*?"<>|\r\n]+?\.(?:exe|com|bat|cmd|ps1|vbs|msc|lnk|dll))(?:\s|$)/i
  );
  if (exeMatch) {
    return exeMatch[1].trim();
  }

  // Environment variable path like %SystemRoot%\system32\foo.exe
  const envMatch = trimmed.match(
    /^(%[A-Za-z0-9_()]+%\\[^*?"<>|\r\n]+?\.(?:exe|com|bat|cmd|ps1|vbs|lnk))(?:\s|$)/i
  );
  if (envMatch) {
    return envMatch[1].trim();
  }

  return trimmed.split(/\s+/)[0] || trimmed;
}

export function inferImpact(
  name: string,
  command: string,
  source: StartupSource
): ImpactLevel {
  const combined = `${name} ${command}`;
  if (HIGH_IMPACT_PATTERNS.some((re) => re.test(combined))) {
    return 'high';
  }
  if (source === 'scheduled_task') {
    return 'low';
  }
  return 'medium';
}

export interface RiskAssessment {
  risk: RiskLevel;
  riskReasonEn: string;
  riskReasonZh: string;
  canToggle: boolean;
}

export function classifyStartupRisk(input: {
  name: string;
  command: string;
  executablePath: string;
  publisher: string;
  signatureStatus: SignatureStatus;
  source: StartupSource;
  location: string;
}): RiskAssessment {
  const combined = `${input.name} ${input.executablePath} ${input.command} ${input.location}`;
  const lowerPath = input.executablePath.toLowerCase();
  const isMicrosoft = /microsoft/i.test(input.publisher);
  const inWindowsDir =
    lowerPath.includes('\\windows\\system32\\') ||
    lowerPath.includes('\\windows\\syswow64\\') ||
    lowerPath.startsWith('%systemroot%\\system32\\') ||
    lowerPath.startsWith('%windir%\\system32\\');

  // 1. Locked: core OS & security components
  if (
    LOCKED_STARTUP_PATTERNS.some((re) => re.test(combined)) ||
    (inWindowsDir && isMicrosoft && input.signatureStatus === 'Valid') ||
    (input.source === 'scheduled_task' &&
      input.location.toLowerCase().startsWith('\\microsoft\\windows\\'))
  ) {
    return {
      risk: 'locked',
      riskReasonEn:
        'Protected Windows system or security component. Locked to prevent boot instability.',
      riskReasonZh: '受保护的 Windows 核心或安全组件，已锁定以防止系统异常。',
      canToggle: false,
    };
  }

  // 2. Review: suspicious script/temp locations or unsigned binaries
  if (SCRIPT_OR_TEMP_PATTERNS.some((re) => re.test(combined))) {
    return {
      risk: 'review',
      riskReasonEn:
        'Launches via script interpreter or temporary directory. Verify publisher before keeping enabled.',
      riskReasonZh: '通过脚本解释器或临时目录启动，建议核实来源后再决定保留或暂停。',
      canToggle: true,
    };
  }

  // 3. Review: hardware/driver helper utilities
  if (HARDWARE_REVIEW_PATTERNS.some((re) => re.test(combined))) {
    return {
      risk: 'review',
      riskReasonEn:
        'Hardware driver or peripheral companion utility. Pausing may disable tray controls or hotkeys.',
      riskReasonZh: '硬件驱动或外设配套组件，暂停后可能影响音频面板或快捷键功能。',
      canToggle: true,
    };
  }

  // 4. Safe: known optional desktop apps / updaters
  if (KNOWN_SAFE_OPTIONAL_APPS.some((re) => re.test(combined))) {
    return {
      risk: 'safe',
      riskReasonEn:
        'Optional desktop app or updater. Safe to pause at login; you can launch it manually anytime.',
      riskReasonZh: '常见第三方可选应用或更新程序，可安全暂停开机自启，需要时手动打开即可。',
      canToggle: true,
    };
  }

  // 5. Safe: valid signed user-scope startup outside Windows dir
  if (
    input.signatureStatus === 'Valid' &&
    (input.source === 'hkcu_run' || input.source === 'startup_folder') &&
    !inWindowsDir
  ) {
    return {
      risk: 'safe',
      riskReasonEn:
        'Digitally signed user-level startup item outside system folders. Safe and reversible to pause.',
      riskReasonZh: '具备有效数字签名的用户级非系统启动项，可安全暂停并随时一键恢复。',
      canToggle: true,
    };
  }

  // 6. Default: unsigned or machine-wide third-party -> Review
  if (input.signatureStatus === 'NotSigned') {
    return {
      risk: 'review',
      riskReasonEn:
        'No valid digital signature detected. Review the file location before keeping it active.',
      riskReasonZh: '未检测到有效数字签名，建议先定位原文件确认可信度。',
      canToggle: true,
    };
  }

  return {
    risk: 'review',
    riskReasonEn:
      'System-wide or unrecognized startup entry. Inspect the executable path before disabling.',
    riskReasonZh: '系统级或未归类启动项，建议核对文件路径后再决定是否暂停。',
    canToggle: true,
  };
}

export interface PortAssessment {
  risk: RiskLevel;
  riskReasonEn: string;
  riskReasonZh: string;
  category: PortCategory;
  canTerminate: boolean;
}

export function classifyPortRisk(input: {
  pid: number;
  processName: string;
  executablePath: string;
  localPort: number;
  selfPid?: number;
}): PortAssessment {
  const proc = (input.processName || '').replace(/\.exe$/i, '').toLowerCase();
  const lowerPath = (input.executablePath || '').toLowerCase();

  if (input.selfPid && input.pid === input.selfPid) {
    return {
      risk: 'locked',
      riskReasonEn: 'Current PureStart application process.',
      riskReasonZh: '当前正在运行的 PureStart 主进程。',
      category: 'app',
      canTerminate: false,
    };
  }

  if (
    input.pid <= 4 ||
    LOCKED_PROCESS_NAMES.has(proc) ||
    lowerPath.includes('\\windows\\system32\\')
  ) {
    return {
      risk: 'locked',
      riskReasonEn:
        'Core Windows networking or OS service. Terminating is blocked to keep Windows stable.',
      riskReasonZh: 'Windows 系统关键网络服务，已锁定禁止误杀以保障系统稳定。',
      category: 'system',
      canTerminate: false,
    };
  }

  const isDevProcess = DEV_PROCESS_PATTERNS.some((re) => re.test(proc));
  const isDevPort =
    (input.localPort >= 3000 && input.localPort <= 9999) ||
    input.localPort === 80 ||
    input.localPort === 443 ||
    input.localPort === 1433 ||
    input.localPort === 3306 ||
    input.localPort === 5432 ||
    input.localPort === 6379 ||
    input.localPort === 27017;

  if (isDevProcess) {
    return {
      risk: 'safe',
      riskReasonEn:
        'Local developer runtime or database server. Safe to stop when freeing a conflicting port.',
      riskReasonZh: '本地开发服务或数据库进程，端口冲突时可安全释放。',
      category: 'dev',
      canTerminate: true,
    };
  }

  if (/clash|mihomo|v2ray|sing-box|nginx|caddy/i.test(proc)) {
    return {
      risk: 'review',
      riskReasonEn:
        'Local proxy or network gateway listener. Stopping it will interrupt active routed connections.',
      riskReasonZh: '本地代理或网络网关监听端口，停止后将中断依赖该端口的网络连接。',
      category: 'network',
      canTerminate: true,
    };
  }

  if (isDevPort) {
    return {
      risk: 'safe',
      riskReasonEn:
        'User-space listener on a common application or development port. Safe to stop if no longer needed.',
      riskReasonZh: '常见应用/开发端口上的用户态监听进程，确认无需使用后可安全结束。',
      category: 'app',
      canTerminate: true,
    };
  }

  return {
    risk: 'review',
    riskReasonEn:
      'Active user application listener. Check the process before terminating to avoid unsaved work loss.',
    riskReasonZh: '活跃的应用监听端口，结束前请确认该软件无未保存的数据。',
    category: 'app',
    canTerminate: true,
  };
}

export function computeQuietScore(
  startups: StartupItem[],
  enabledReviewPenalty = 8
): number {
  let score = 100;
  const activeNonLocked = startups.filter(
    (item) => item.enabled && item.risk !== 'locked'
  );

  for (const item of activeNonLocked) {
    if (item.risk === 'review') {
      score -= enabledReviewPenalty;
    } else if (item.impact === 'high') {
      score -= 6;
    } else if (item.impact === 'medium') {
      score -= 3;
    } else {
      score -= 1;
    }
  }

  return Math.max(12, Math.min(100, Math.round(score)));
}
