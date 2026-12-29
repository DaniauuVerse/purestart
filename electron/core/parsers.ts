import {
  classifyPortRisk,
  classifyStartupRisk,
  extractExecutablePath,
  inferImpact,
} from './risk-engine';
import {
  PortEntry,
  SignatureStatus,
  StartupItem,
  StartupSource,
} from './types';

export interface RawStartupRecord {
  Name?: string;
  Command?: string;
  Source?: string;
  Location?: string;
  Enabled?: boolean;
  Publisher?: string;
  SignatureStatus?: string;
  RequiresAdmin?: boolean;
}

export interface RawPortRecord {
  Protocol?: string;
  LocalAddress?: string;
  LocalPort?: number | string;
  State?: string;
  PID?: number | string;
  ProcessName?: string;
  ExecutablePath?: string;
  MemoryMB?: number | string;
}

export function normalizeJsonArray<T>(rawText: string): T[] {
  const cleaned = (rawText || '').trim().replace(/^\uFEFF/, '');
  if (!cleaned) return [];
  const parsed: unknown = JSON.parse(cleaned);
  if (Array.isArray(parsed)) return parsed as T[];
  if (parsed && typeof parsed === 'object') return [parsed as T];
  return [];
}

function normalizeSource(value?: string): StartupSource {
  switch ((value || '').toLowerCase()) {
    case 'hkcu_run':
      return 'hkcu_run';
    case 'hklm_run':
      return 'hklm_run';
    case 'startup_folder':
      return 'startup_folder';
    case 'scheduled_task':
      return 'scheduled_task';
    default:
      return 'hkcu_run';
  }
}

function normalizeSignatureStatus(value?: string): SignatureStatus {
  if (!value) return 'Unknown';
  const v = value.toLowerCase();
  if (v === 'valid') return 'Valid';
  if (v.includes('notsigned') || v.includes('hashmismatch') || v.includes('nottrusted')) {
    return 'NotSigned';
  }
  return 'Unknown';
}

export function cleanPublisher(rawPublisher?: string): string {
  if (!rawPublisher || !rawPublisher.trim()) return 'Unknown';
  const cnMatch = rawPublisher.match(/CN=([^,]+)/i);
  const value = cnMatch ? cnMatch[1] : rawPublisher;
  return value.replace(/^"|"$/g, '').trim() || 'Unknown';
}

export function parseStartupsJson(rawText: string): StartupItem[] {
  const records = normalizeJsonArray<RawStartupRecord>(rawText);
  const seen = new Set<string>();
  const items: StartupItem[] = [];

  for (const rec of records) {
    const name = (rec.Name || '').trim();
    const command = (rec.Command || '').trim();
    const location = (rec.Location || '').trim();
    if (!name || !location) continue;

    const source = normalizeSource(rec.Source);
    const id = `${source}::${location}::${name}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const executablePath = extractExecutablePath(command);
    const publisher = cleanPublisher(rec.Publisher);
    const signatureStatus = normalizeSignatureStatus(rec.SignatureStatus);
    const assessment = classifyStartupRisk({
      name,
      command,
      executablePath,
      publisher,
      signatureStatus,
      source,
      location,
    });

    items.push({
      id,
      name,
      command,
      executablePath,
      publisher,
      signatureStatus,
      source,
      location,
      enabled: rec.Enabled !== false,
      risk: assessment.risk,
      riskReasonEn: assessment.riskReasonEn,
      riskReasonZh: assessment.riskReasonZh,
      impact: inferImpact(name, command, source),
      canToggle: assessment.canToggle,
      requiresAdmin: Boolean(rec.RequiresAdmin) || source === 'hklm_run',
    });
  }

  const order: Record<string, number> = { review: 0, safe: 1, locked: 2 };
  return items.sort(
    (a, b) =>
      (order[a.risk] ?? 9) - (order[b.risk] ?? 9) ||
      Number(b.enabled) - Number(a.enabled) ||
      a.name.localeCompare(b.name)
  );
}

export function parsePortsJson(
  rawText: string,
  selfPid?: number
): PortEntry[] {
  const records = normalizeJsonArray<RawPortRecord>(rawText);
  const seen = new Set<string>();
  const entries: PortEntry[] = [];

  for (const rec of records) {
    const localPort = Number(rec.LocalPort);
    const pid = Number(rec.PID);
    if (!Number.isFinite(localPort) || localPort <= 0) continue;
    if (!Number.isFinite(pid) || pid < 0) continue;

    const protocol = (rec.Protocol || 'TCP').toUpperCase() === 'UDP' ? 'UDP' : 'TCP';
    const localAddress = (rec.LocalAddress || '0.0.0.0').trim();
    const id = `${protocol}-${localAddress}-${localPort}-${pid}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const processName = (rec.ProcessName || `PID ${pid}`).trim();
    const executablePath = (rec.ExecutablePath || '').trim();
    const memoryMB = Math.max(0, Math.round(Number(rec.MemoryMB || 0) * 10) / 10);

    const assessment = classifyPortRisk({
      pid,
      processName,
      executablePath,
      localPort,
      selfPid,
    });

    entries.push({
      id,
      protocol,
      localAddress,
      localPort,
      state: (rec.State || (protocol === 'TCP' ? 'Listen' : 'Bound')).trim(),
      pid,
      processName,
      executablePath,
      memoryMB,
      risk: assessment.risk,
      riskReasonEn: assessment.riskReasonEn,
      riskReasonZh: assessment.riskReasonZh,
      category: assessment.category,
      canTerminate: assessment.canTerminate,
    });
  }

  return entries.sort(
    (a, b) =>
      a.localPort - b.localPort ||
      a.protocol.localeCompare(b.protocol) ||
      a.pid - b.pid
  );
}
