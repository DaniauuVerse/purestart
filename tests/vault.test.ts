import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AuditVault } from '../electron/core/vault';

const tempDirs: string[] = [];

function createTempVault(): AuditVault {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'purestart-vault-test-'));
  tempDirs.push(dir);
  return new AuditVault(dir);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('AuditVault', () => {
  it('persists snapshots, merges paused startups back into scan list, and restores cleanly', () => {
    const vault = createTempVault();

    const saved = vault.record({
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
        command: '"C:\\Apps\\Spotify\\Spotify.exe" --minimized',
        publisher: 'Spotify AB',
        signatureStatus: 'Valid',
      },
    });

    expect(vault.list()).toHaveLength(1);
    expect(vault.findById(saved.id)?.targetName).toBe('Spotify');

    // Merge paused item back when registry no longer returns it
    const merged = vault.mergePausedStartups([]);
    expect(merged).toHaveLength(1);
    expect(merged[0].enabled).toBe(false);
    expect(merged[0].vaultEntryId).toBe(saved.id);
    expect(merged[0].risk).toBe('safe');

    // Mark restored -> no longer injected as paused
    vault.markRestored(saved.id);
    expect(vault.findById(saved.id)?.restored).toBe(true);
    expect(vault.mergePausedStartups([])).toHaveLength(0);
  });

  it('builds unique quarantine paths inside vault quarantine directory', () => {
    const vault = createTempVault();
    const qPath = vault.buildQuarantinePath('C:\\Startup\\Snipaste.lnk');
    expect(qPath.startsWith(vault.quarantineDir)).toBe(true);
    expect(qPath.endsWith('_Snipaste.lnk')).toBe(true);
  });
});
