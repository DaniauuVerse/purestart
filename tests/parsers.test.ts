import { describe, expect, it } from 'vitest';
import {
  cleanPublisher,
  normalizeJsonArray,
  parsePortsJson,
  parseStartupsJson,
} from '../electron/core/parsers';

describe('normalizeJsonArray', () => {
  it('handles empty text, UTF-8 BOM, single PowerShell objects, and arrays', () => {
    expect(normalizeJsonArray('')).toEqual([]);
    expect(normalizeJsonArray('\uFEFF{"Name":"One"}')).toEqual([{ Name: 'One' }]);
    expect(normalizeJsonArray('[{"Name":"A"},{"Name":"B"}]')).toHaveLength(2);
  });
});

describe('cleanPublisher', () => {
  it('extracts CN from Authenticode certificate subjects', () => {
    expect(
      cleanPublisher('CN="Valve Corp.", O="Valve Corp.", L=Bellevue, S=WA, C=US')
    ).toBe('Valve Corp.');
    expect(cleanPublisher('')).toBe('Unknown');
  });
});

describe('parseStartupsJson', () => {
  it('parses single-object PowerShell output and sorts review -> safe -> locked', () => {
    const json = JSON.stringify([
      {
        Name: 'SecurityHealth',
        Command: 'C:\\Windows\\System32\\SecurityHealthSystray.exe',
        Source: 'hklm_run',
        Location: 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
        Enabled: true,
        Publisher: 'CN=Microsoft Windows, O=Microsoft Corporation',
        SignatureStatus: 'Valid',
      },
      {
        Name: 'Steam',
        Command: '"C:\\Program Files (x86)\\Steam\\steam.exe" -silent',
        Source: 'hkcu_run',
        Location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
        Enabled: true,
        Publisher: 'CN=Valve Corp., O=Valve Corp.',
        SignatureStatus: 'Valid',
      },
      {
        Name: 'UnknownScript',
        Command: 'powershell.exe -File C:\\Temp\\run.ps1',
        Source: 'hkcu_run',
        Location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
        Enabled: true,
        Publisher: '',
        SignatureStatus: 'NotSigned',
      },
    ]);

    const parsed = parseStartupsJson(json);
    expect(parsed).toHaveLength(3);
    expect(parsed.map((i) => i.risk)).toEqual(['review', 'safe', 'locked']);
    expect(parsed[1].publisher).toBe('Valve Corp.');
  });
});

describe('parsePortsJson', () => {
  it('deduplicates and sorts listening ports numerically', () => {
    const json = JSON.stringify([
      {
        Protocol: 'TCP',
        LocalAddress: '127.0.0.1',
        LocalPort: 8080,
        State: 'Listen',
        PID: 2000,
        ProcessName: 'python',
        ExecutablePath: 'C:\\Python\\python.exe',
        MemoryMB: 42.34,
      },
      {
        Protocol: 'TCP',
        LocalAddress: '127.0.0.1',
        LocalPort: 3000,
        State: 'Listen',
        PID: 1500,
        ProcessName: 'node',
        ExecutablePath: 'C:\\Node\\node.exe',
        MemoryMB: 91.5,
      },
      {
        Protocol: 'TCP',
        LocalAddress: '127.0.0.1',
        LocalPort: 3000,
        State: 'Listen',
        PID: 1500,
        ProcessName: 'node',
        ExecutablePath: 'C:\\Node\\node.exe',
        MemoryMB: 91.5,
      },
    ]);

    const ports = parsePortsJson(json);
    expect(ports).toHaveLength(2);
    expect(ports.map((p) => p.localPort)).toEqual([3000, 8080]);
    expect(ports[0].category).toBe('dev');
  });
});
