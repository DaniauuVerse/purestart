import { describe, expect, it } from 'vitest';
import {
  classifyPortRisk,
  classifyStartupRisk,
  computeQuietScore,
  extractExecutablePath,
} from '../electron/core/risk-engine';
import { StartupItem } from '../electron/core/types';

describe('extractExecutablePath', () => {
  it('extracts quoted paths with spaces and CLI flags', () => {
    expect(
      extractExecutablePath('"C:\\Program Files (x86)\\Steam\\steam.exe" -silent')
    ).toBe('C:\\Program Files (x86)\\Steam\\steam.exe');
  });

  it('extracts unquoted paths with spaces before arguments', () => {
    expect(
      extractExecutablePath('C:\\Program Files\\My App\\helper.exe --background')
    ).toBe('C:\\Program Files\\My App\\helper.exe');
  });

  it('extracts environment-prefixed Windows executable paths', () => {
    expect(
      extractExecutablePath('%windir%\\system32\\SecurityHealthSystray.exe')
    ).toBe('%windir%\\system32\\SecurityHealthSystray.exe');
  });
});

describe('classifyStartupRisk', () => {
  it('locks Windows SecurityHealth and System32 Microsoft entries', () => {
    const res = classifyStartupRisk({
      name: 'SecurityHealth',
      command: '%windir%\\system32\\SecurityHealthSystray.exe',
      executablePath: 'C:\\Windows\\System32\\SecurityHealthSystray.exe',
      publisher: 'Microsoft Windows',
      signatureStatus: 'Valid',
      source: 'hklm_run',
      location: 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    });
    expect(res.risk).toBe('locked');
    expect(res.canToggle).toBe(false);
  });

  it('marks optional consumer apps like Steam as safe and toggleable', () => {
    const res = classifyStartupRisk({
      name: 'Steam',
      command: '"C:\\Program Files (x86)\\Steam\\steam.exe" -silent',
      executablePath: 'C:\\Program Files (x86)\\Steam\\steam.exe',
      publisher: 'Valve Corp.',
      signatureStatus: 'Valid',
      source: 'hkcu_run',
      location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    });
    expect(res.risk).toBe('safe');
    expect(res.canToggle).toBe(true);
  });

  it('flags script or temp-directory startups for review', () => {
    const res = classifyStartupRisk({
      name: 'AutoHelper',
      command: 'powershell.exe -File "C:\\Users\\A\\AppData\\Local\\Temp\\x.ps1"',
      executablePath: 'C:\\Users\\A\\AppData\\Local\\Temp\\x.ps1',
      publisher: 'Unknown',
      signatureStatus: 'NotSigned',
      source: 'hkcu_run',
      location: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    });
    expect(res.risk).toBe('review');
    expect(res.canToggle).toBe(true);
  });

  it('flags hardware driver utilities for review', () => {
    const res = classifyStartupRisk({
      name: 'RtkAudUService',
      command: 'C:\\Program Files\\Realtek\\RtkAudUService64.exe',
      executablePath: 'C:\\Program Files\\Realtek\\RtkAudUService64.exe',
      publisher: 'Realtek Semiconductor Corp.',
      signatureStatus: 'Valid',
      source: 'hklm_run',
      location: 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
    });
    expect(res.risk).toBe('review');
    expect(res.canToggle).toBe(true);
  });
});

describe('classifyPortRisk', () => {
  it('locks System PID 4 and core Windows processes', () => {
    const sys = classifyPortRisk({
      pid: 4,
      processName: 'System',
      executablePath: 'C:\\Windows\\System32\\ntoskrnl.exe',
      localPort: 445,
    });
    expect(sys.risk).toBe('locked');
    expect(sys.canTerminate).toBe(false);
  });

  it('locks PureStart self PID', () => {
    const self = classifyPortRisk({
      pid: 9999,
      processName: 'electron',
      executablePath: 'C:\\Apps\\PureStart\\PureStart.exe',
      localPort: 5173,
      selfPid: 9999,
    });
    expect(self.risk).toBe('locked');
    expect(self.canTerminate).toBe(false);
  });

  it('classifies local Node/Postgres dev listeners as safe dev ports', () => {
    const node = classifyPortRisk({
      pid: 12345,
      processName: 'node',
      executablePath: 'C:\\Program Files\\nodejs\\node.exe',
      localPort: 5173,
    });
    expect(node.risk).toBe('safe');
    expect(node.category).toBe('dev');
    expect(node.canTerminate).toBe(true);
  });

  it('classifies proxy gateways as review network listeners', () => {
    const proxy = classifyPortRisk({
      pid: 8820,
      processName: 'mihomo',
      executablePath: 'C:\\Tools\\mihomo.exe',
      localPort: 7890,
    });
    expect(proxy.risk).toBe('review');
    expect(proxy.category).toBe('network');
    expect(proxy.canTerminate).toBe(true);
  });
});

describe('computeQuietScore', () => {
  it('returns 100 when only locked or paused items remain', () => {
    const items: StartupItem[] = [
      {
        id: '1',
        name: 'SecurityHealth',
        command: 'SecurityHealthSystray.exe',
        executablePath: 'C:\\Windows\\System32\\SecurityHealthSystray.exe',
        publisher: 'Microsoft Windows',
        signatureStatus: 'Valid',
        source: 'hklm_run',
        location: 'HKLM\\Run',
        enabled: true,
        risk: 'locked',
        riskReasonEn: '',
        riskReasonZh: '',
        impact: 'low',
        canToggle: false,
        requiresAdmin: true,
      },
      {
        id: '2',
        name: 'Steam',
        command: 'steam.exe',
        executablePath: 'C:\\Steam\\steam.exe',
        publisher: 'Valve',
        signatureStatus: 'Valid',
        source: 'hkcu_run',
        location: 'HKCU\\Run',
        enabled: false,
        risk: 'safe',
        riskReasonEn: '',
        riskReasonZh: '',
        impact: 'high',
        canToggle: true,
        requiresAdmin: false,
      },
    ];
    expect(computeQuietScore(items)).toBe(100);
  });
});
