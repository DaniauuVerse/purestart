export type RiskLevel = 'safe' | 'review' | 'locked';

export type StartupSource =
  | 'hkcu_run'
  | 'hklm_run'
  | 'startup_folder'
  | 'scheduled_task';

export type SignatureStatus = 'Valid' | 'NotSigned' | 'Unknown';

export type ImpactLevel = 'low' | 'medium' | 'high';

export interface StartupItem {
  id: string;
  name: string;
  command: string;
  executablePath: string;
  publisher: string;
  signatureStatus: SignatureStatus;
  source: StartupSource;
  location: string;
  enabled: boolean;
  risk: RiskLevel;
  riskReasonEn: string;
  riskReasonZh: string;
  impact: ImpactLevel;
  canToggle: boolean;
  requiresAdmin: boolean;
  vaultEntryId?: string;
}

export type PortCategory = 'dev' | 'system' | 'app' | 'network';

export interface PortEntry {
  id: string;
  protocol: 'TCP' | 'UDP';
  localAddress: string;
  localPort: number;
  state: string;
  pid: number;
  processName: string;
  executablePath: string;
  memoryMB: number;
  risk: RiskLevel;
  riskReasonEn: string;
  riskReasonZh: string;
  category: PortCategory;
  canTerminate: boolean;
}

export interface AuditSnapshot {
  command?: string;
  registryPath?: string;
  valueName?: string;
  originalPath?: string;
  quarantinedPath?: string;
  taskPath?: string;
  taskName?: string;
  pid?: number;
  executablePath?: string;
  publisher?: string;
  signatureStatus?: SignatureStatus;
  startupId?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: 'disable_startup' | 'restore_startup' | 'terminate_process';
  targetName: string;
  source: StartupSource | 'process';
  location: string;
  reversible: boolean;
  restored: boolean;
  snapshot: AuditSnapshot;
}

export interface SystemSummary {
  totalStartups: number;
  enabledStartups: number;
  safeCount: number;
  reviewCount: number;
  lockedCount: number;
  listeningPorts: number;
  devPorts: number;
  vaultActiveCount: number;
  quietScore: number;
  isDemoMode: boolean;
  isAdmin: boolean;
  scannedAt: string;
}

export interface SystemSnapshot {
  startups: StartupItem[];
  ports: PortEntry[];
  auditLog: AuditEntry[];
  summary: SystemSummary;
}

export interface ActionResult {
  ok: boolean;
  messageEn: string;
  messageZh: string;
  requiresElevation?: boolean;
}

export interface PureStartApi {
  scanAll: (demoMode: boolean) => Promise<SystemSnapshot>;
  toggleStartup: (
    itemId: string,
    enable: boolean,
    demoMode: boolean
  ) => Promise<ActionResult>;
  restoreVaultEntry: (
    entryId: string,
    demoMode: boolean
  ) => Promise<ActionResult>;
  terminateProcess: (
    pid: number,
    processName: string,
    demoMode: boolean
  ) => Promise<ActionResult>;
  revealPath: (targetPath: string) => Promise<ActionResult>;
  windowControl: (action: 'minimize' | 'maximize' | 'close') => Promise<void>;
  getWindowState: () => Promise<{ maximized: boolean }>;
  onWindowStateChange: (cb: (state: { maximized: boolean }) => void) => () => void;
}
