import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { classifyStartupRisk, extractExecutablePath, inferImpact } from './risk-engine';
import { AuditEntry, StartupItem } from './types';

interface VaultData {
  version: 1;
  entries: AuditEntry[];
}

export class AuditVault {
  private readonly filePath: string;
  readonly quarantineDir: string;

  constructor(baseDir: string) {
    this.filePath = path.join(baseDir, 'purestart-vault.json');
    this.quarantineDir = path.join(baseDir, 'quarantine');
  }

  private ensureDirs(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.mkdirSync(this.quarantineDir, { recursive: true });
  }

  list(): AuditEntry[] {
    try {
      if (!fs.existsSync(this.filePath)) return [];
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<VaultData>;
      if (!Array.isArray(parsed.entries)) return [];
      return parsed.entries;
    } catch {
      return [];
    }
  }

  private save(entries: AuditEntry[]): void {
    this.ensureDirs();
    const payload: VaultData = { version: 1, entries };
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  record(entry: Omit<AuditEntry, 'id' | 'timestamp'>): AuditEntry {
    const full: AuditEntry = {
      ...entry,
      id: `vault_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
    };
    const entries = [full, ...this.list()].slice(0, 300);
    this.save(entries);
    return full;
  }

  findById(id: string): AuditEntry | undefined {
    return this.list().find((e) => e.id === id);
  }

  findActiveStartupBackup(startupId: string): AuditEntry | undefined {
    return this.list().find(
      (e) =>
        e.action === 'disable_startup' &&
        e.reversible &&
        !e.restored &&
        e.snapshot.startupId === startupId
    );
  }

  markRestored(entryId: string): AuditEntry | undefined {
    const entries = this.list();
    let updated: AuditEntry | undefined;
    const next = entries.map((e) => {
      if (e.id === entryId) {
        updated = { ...e, restored: true };
        return updated;
      }
      return e;
    });
    if (updated) {
      this.save(next);
    }
    return updated;
  }

  /**
   * Merges disabled registry/startup-folder items saved in our Vault back into the
   * scanned startup list so users can re-enable paused items with one click.
   */
  mergePausedStartups(scanned: StartupItem[]): StartupItem[] {
    const existingIds = new Set(scanned.map((s) => s.id));
    const merged = [...scanned];

    for (const entry of this.list()) {
      if (
        entry.action !== 'disable_startup' ||
        !entry.reversible ||
        entry.restored ||
        entry.source === 'process'
      ) {
        continue;
      }

      const startupId =
        entry.snapshot.startupId ||
        `${entry.source}::${entry.location}::${entry.targetName}`;

      if (existingIds.has(startupId)) {
        // E.g. disabled scheduled task still shows up from Windows; attach vaultEntryId
        const idx = merged.findIndex((s) => s.id === startupId);
        if (idx >= 0) {
          merged[idx] = { ...merged[idx], vaultEntryId: entry.id };
        }
        continue;
      }

      const command = entry.snapshot.command || entry.snapshot.originalPath || '';
      const executablePath =
        entry.snapshot.executablePath || extractExecutablePath(command);
      const publisher = entry.snapshot.publisher || 'Unknown';
      const signatureStatus = entry.snapshot.signatureStatus || 'Unknown';
      const assessment = classifyStartupRisk({
        name: entry.targetName,
        command,
        executablePath,
        publisher,
        signatureStatus,
        source: entry.source,
        location: entry.location,
      });

      merged.push({
        id: startupId,
        name: entry.targetName,
        command,
        executablePath,
        publisher,
        signatureStatus,
        source: entry.source,
        location: entry.location,
        enabled: false,
        risk: assessment.risk,
        riskReasonEn: assessment.riskReasonEn,
        riskReasonZh: assessment.riskReasonZh,
        impact: inferImpact(entry.targetName, command, entry.source),
        canToggle: true,
        requiresAdmin: entry.source === 'hklm_run',
        vaultEntryId: entry.id,
      });
      existingIds.add(startupId);
    }

    return merged;
  }

  buildQuarantinePath(originalPath: string): string {
    this.ensureDirs();
    const base = path.basename(originalPath);
    const stamp = Date.now();
    return path.join(this.quarantineDir, `${stamp}_${base}`);
  }
}
