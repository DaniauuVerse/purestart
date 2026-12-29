import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { parsePortsJson, parseStartupsJson } from '../core/parsers';
import { ActionResult, PortEntry, StartupItem } from '../core/types';
import { AuditVault } from '../core/vault';

const execFileAsync = promisify(execFile);

function toEncodedCommand(script: string): string {
  const wrapped = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $ProgressPreference = 'SilentlyContinue'; ${script}`;
  return Buffer.from(wrapped, 'utf16le').toString('base64');
}

async function runPowerShell(
  script: string,
  extraEnv?: Record<string, string>,
  timeoutMs = 20_000
): Promise<string> {
  const { stdout } = await execFileAsync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-EncodedCommand',
      toEncodedCommand(script),
    ],
    {
      windowsHide: true,
      timeout: timeoutMs,
      maxBuffer: 12 * 1024 * 1024,
      env: extraEnv ? { ...process.env, ...extraEnv } : process.env,
    }
  );
  return stdout.trim();
}

export async function checkIsAdmin(): Promise<boolean> {
  try {
    const out = await runPowerShell(
      `([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)`
    );
    return out.toLowerCase() === 'true';
  } catch {
    return false;
  }
}

export async function scanWindowsStartups(): Promise<StartupItem[]> {
  const script = `
$results = New-Object System.Collections.Generic.List[object]
$sigCache = @{}

function Resolve-ExePath([string]$cmd) {
  if ([string]::IsNullOrWhiteSpace($cmd)) { return '' }
  $t = $cmd.Trim()
  if ($t.StartsWith('"')) {
    $idx = $t.IndexOf('"', 1)
    if ($idx -gt 1) { return [Environment]::ExpandEnvironmentVariables($t.Substring(1, $idx - 1)) }
  }
  if ($t -match '^([A-Za-z]:\\\\[^*?"<>|]+?\\.(?:exe|com|bat|cmd|ps1|vbs|lnk))(\\s|$)') {
    return [Environment]::ExpandEnvironmentVariables($Matches[1])
  }
  $first = ($t -split '\\s+')[0]
  return [Environment]::ExpandEnvironmentVariables($first)
}

function Get-SigMeta([string]$filePath) {
  if ([string]::IsNullOrWhiteSpace($filePath) -or -not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
    return @{ Publisher = ''; SignatureStatus = 'Unknown' }
  }
  if ($sigCache.ContainsKey($filePath)) { return $sigCache[$filePath] }
  try {
    $sig = Get-AuthenticodeSignature -LiteralPath $filePath -ErrorAction Stop
    $pub = if ($sig.SignerCertificate) { $sig.SignerCertificate.Subject } else { '' }
    $meta = @{ Publisher = $pub; SignatureStatus = [string]$sig.Status }
  } catch {
    $meta = @{ Publisher = ''; SignatureStatus = 'Unknown' }
  }
  $sigCache[$filePath] = $meta
  return $meta
}

$regSources = @(
  @{ Path = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'; Display = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'; Source = 'hkcu_run'; Admin = $false },
  @{ Path = 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'; Display = 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'; Source = 'hklm_run'; Admin = $true },
  @{ Path = 'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run'; Display = 'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run'; Source = 'hklm_run'; Admin = $true }
)

foreach ($src in $regSources) {
  if (Test-Path $src.Path) {
    $props = Get-ItemProperty -Path $src.Path -ErrorAction SilentlyContinue
    if ($null -ne $props) {
      foreach ($p in $props.PSObject.Properties) {
        if ($p.Name -in @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')) { continue }
        $cmd = [string]$p.Value
        $exe = Resolve-ExePath $cmd
        $meta = Get-SigMeta $exe
        $results.Add([PSCustomObject]@{
          Name = $p.Name
          Command = $cmd
          Source = $src.Source
          Location = $src.Display
          Enabled = $true
          Publisher = $meta.Publisher
          SignatureStatus = $meta.SignatureStatus
          RequiresAdmin = $src.Admin
        })
      }
    }
  }
}

$wsh = $null
try { $wsh = New-Object -ComObject WScript.Shell } catch {}
$folders = @(
  @{ Dir = [Environment]::GetFolderPath('Startup'); Admin = $false },
  @{ Dir = [Environment]::GetFolderPath('CommonStartup'); Admin = $true }
)
foreach ($f in $folders) {
  if (-not [string]::IsNullOrWhiteSpace($f.Dir) -and (Test-Path -LiteralPath $f.Dir)) {
    Get-ChildItem -LiteralPath $f.Dir -File -ErrorAction SilentlyContinue | ForEach-Object {
      if ($_.Name -ieq 'desktop.ini') { return }
      $cmd = $_.FullName
      if ($_.Extension -ieq '.lnk' -and $null -ne $wsh) {
        try {
          $sc = $wsh.CreateShortcut($_.FullName)
          if ($sc.TargetPath) {
            $cmd = if ($sc.Arguments) { '"' + $sc.TargetPath + '" ' + $sc.Arguments } else { $sc.TargetPath }
          }
        } catch {}
      }
      $exe = Resolve-ExePath $cmd
      $meta = Get-SigMeta $exe
      $results.Add([PSCustomObject]@{
        Name = $_.Name
        Command = $cmd
        Source = 'startup_folder'
        Location = $f.Dir
        Enabled = $true
        Publisher = $meta.Publisher
        SignatureStatus = $meta.SignatureStatus
        RequiresAdmin = $f.Admin
      })
    }
  }
}

try {
  $tasks = Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object {
    $_.TaskPath -notlike '\\Microsoft\\Windows\\*' -and $_.Actions.Count -gt 0
  } | Select-Object -First 60
  foreach ($t in $tasks) {
    $act = $t.Actions | Select-Object -First 1
    if ($null -eq $act -or [string]::IsNullOrWhiteSpace($act.Execute)) { continue }
    $cmd = if ($act.Arguments) { '"' + $act.Execute + '" ' + $act.Arguments } else { [string]$act.Execute }
    $exe = Resolve-ExePath $cmd
    $meta = Get-SigMeta $exe
    $results.Add([PSCustomObject]@{
      Name = $t.TaskName
      Command = $cmd
      Source = 'scheduled_task'
      Location = $t.TaskPath
      Enabled = ($t.State -ne 'Disabled')
      Publisher = $meta.Publisher
      SignatureStatus = $meta.SignatureStatus
      RequiresAdmin = $true
    })
  }
} catch {}

$results | ConvertTo-Json -Depth 3 -Compress
`;
  const raw = await runPowerShell(script, undefined, 25_000);
  return parseStartupsJson(raw);
}

export async function scanWindowsPorts(selfPid: number): Promise<PortEntry[]> {
  const script = `
$procMap = @{}
Get-Process -ErrorAction SilentlyContinue | ForEach-Object {
  $pPath = ''
  try { $pPath = $_.Path } catch {}
  $procMap[[int]$_.Id] = @{
    Name = $_.ProcessName
    Path = $pPath
    MemMB = [math]::Round($_.WorkingSet64 / 1MB, 1)
  }
}

$list = New-Object System.Collections.Generic.List[object]

Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
  $procId = [int]$_.OwningProcess
  $info = $procMap[$procId]
  $list.Add([PSCustomObject]@{
    Protocol = 'TCP'
    LocalAddress = $_.LocalAddress
    LocalPort = [int]$_.LocalPort
    State = [string]$_.State
    PID = $procId
    ProcessName = if ($info) { $info.Name } else { "PID $procId" }
    ExecutablePath = if ($info) { $info.Path } else { '' }
    MemoryMB = if ($info) { $info.MemMB } else { 0 }
  })
}

Get-NetUDPEndpoint -ErrorAction SilentlyContinue | Select-Object -First 120 | ForEach-Object {
  $procId = [int]$_.OwningProcess
  $info = $procMap[$procId]
  $list.Add([PSCustomObject]@{
    Protocol = 'UDP'
    LocalAddress = $_.LocalAddress
    LocalPort = [int]$_.LocalPort
    State = 'Bound'
    PID = $procId
    ProcessName = if ($info) { $info.Name } else { "PID $procId" }
    ExecutablePath = if ($info) { $info.Path } else { '' }
    MemoryMB = if ($info) { $info.MemMB } else { 0 }
  })
}

$list | ConvertTo-Json -Depth 3 -Compress
`;
  const raw = await runPowerShell(script, undefined, 15_000);
  return parsePortsJson(raw, selfPid);
}

function toPsRegistryPath(displayPath: string): string {
  if (displayPath.startsWith('HKCU\\')) return `HKCU:\\${displayPath.slice(5)}`;
  if (displayPath.startsWith('HKLM\\')) return `HKLM:\\${displayPath.slice(5)}`;
  return displayPath;
}

export async function disableStartupReversible(
  item: StartupItem,
  vault: AuditVault
): Promise<ActionResult> {
  if (!item.canToggle || item.risk === 'locked') {
    return {
      ok: false,
      messageEn: 'This item is locked for Windows safety and cannot be disabled.',
      messageZh: '该项为系统安全锁定项，已阻止禁用操作。',
    };
  }

  try {
    if (item.source === 'hkcu_run' || item.source === 'hklm_run') {
      const psPath = toPsRegistryPath(item.location);
      await runPowerShell(
        `Remove-ItemProperty -LiteralPath $env:PS_REG_PATH -Name $env:PS_VAL_NAME -ErrorAction Stop`,
        { PS_REG_PATH: psPath, PS_VAL_NAME: item.name }
      );
      vault.record({
        action: 'disable_startup',
        targetName: item.name,
        source: item.source,
        location: item.location,
        reversible: true,
        restored: false,
        snapshot: {
          startupId: item.id,
          registryPath: item.location,
          valueName: item.name,
          command: item.command,
          executablePath: item.executablePath,
          publisher: item.publisher,
          signatureStatus: item.signatureStatus,
        },
      });
      return {
        ok: true,
        messageEn: `Paused "${item.name}". Snapshot saved to Audit Vault for 1-click restore.`,
        messageZh: `已安全暂停「${item.name}」，快照已存入回滚保险库，随时可一键恢复。`,
      };
    }

    if (item.source === 'startup_folder') {
      const originalPath = path.join(item.location, item.name);
      if (!fs.existsSync(originalPath)) {
        return {
          ok: false,
          messageEn: 'Startup shortcut no longer exists on disk.',
          messageZh: '磁盘上已找不到该启动快捷方式。',
        };
      }
      const quarantinedPath = vault.buildQuarantinePath(originalPath);
      fs.renameSync(originalPath, quarantinedPath);
      vault.record({
        action: 'disable_startup',
        targetName: item.name,
        source: item.source,
        location: item.location,
        reversible: true,
        restored: false,
        snapshot: {
          startupId: item.id,
          originalPath,
          quarantinedPath,
          command: item.command,
          executablePath: item.executablePath,
          publisher: item.publisher,
          signatureStatus: item.signatureStatus,
        },
      });
      return {
        ok: true,
        messageEn: `Moved "${item.name}" to Quarantine Vault. Restore anytime with 1 click.`,
        messageZh: `已将「${item.name}」移入安全隔离库（非删除），可随时一键还原。`,
      };
    }

    if (item.source === 'scheduled_task') {
      await runPowerShell(
        `Disable-ScheduledTask -TaskPath $env:PS_TASK_PATH -TaskName $env:PS_TASK_NAME -ErrorAction Stop | Out-Null`,
        { PS_TASK_PATH: item.location, PS_TASK_NAME: item.name }
      );
      vault.record({
        action: 'disable_startup',
        targetName: item.name,
        source: item.source,
        location: item.location,
        reversible: true,
        restored: false,
        snapshot: {
          startupId: item.id,
          taskPath: item.location,
          taskName: item.name,
          command: item.command,
          executablePath: item.executablePath,
          publisher: item.publisher,
          signatureStatus: item.signatureStatus,
        },
      });
      return {
        ok: true,
        messageEn: `Disabled scheduled task "${item.name}". Logged to Audit Vault.`,
        messageZh: `已停用计划任务「${item.name}」，并记录至回滚保险库。`,
      };
    }

    return {
      ok: false,
      messageEn: 'Unsupported startup source.',
      messageZh: '暂不支持该启动来源。',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isPerm = /access.*denied|unauthorized|requested registry access|permission/i.test(
      msg
    );
    return {
      ok: false,
      requiresElevation: isPerm,
      messageEn: isPerm
        ? 'Administrator permission is required to modify this machine-level startup item.'
        : `Failed to pause startup item: ${msg.slice(0, 140)}`,
      messageZh: isPerm
        ? '该系统级启动项需要以管理员身份运行 PureStart 才能修改。'
        : `暂停失败：${msg.slice(0, 140)}`,
    };
  }
}

export async function restoreFromVault(
  entryId: string,
  vault: AuditVault
): Promise<ActionResult> {
  const entry = vault.findById(entryId);
  if (!entry) {
    return {
      ok: false,
      messageEn: 'Audit entry not found.',
      messageZh: '未找到对应的回滚记录。',
    };
  }
  if (entry.restored) {
    return {
      ok: true,
      messageEn: 'This entry was already restored.',
      messageZh: '该条目此前已恢复。',
    };
  }

  try {
    if (entry.source === 'hkcu_run' || entry.source === 'hklm_run') {
      const regPath = toPsRegistryPath(entry.snapshot.registryPath || entry.location);
      const valName = entry.snapshot.valueName || entry.targetName;
      const cmd = entry.snapshot.command || '';
      await runPowerShell(
        `if (-not (Test-Path -LiteralPath $env:PS_REG_PATH)) { New-Item -Path $env:PS_REG_PATH -Force | Out-Null }; Set-ItemProperty -LiteralPath $env:PS_REG_PATH -Name $env:PS_VAL_NAME -Value $env:PS_CMD_VAL -ErrorAction Stop`,
        { PS_REG_PATH: regPath, PS_VAL_NAME: valName, PS_CMD_VAL: cmd }
      );
    } else if (entry.source === 'startup_folder') {
      const { quarantinedPath, originalPath } = entry.snapshot;
      if (!quarantinedPath || !originalPath || !fs.existsSync(quarantinedPath)) {
        return {
          ok: false,
          messageEn: 'Quarantined file is missing and cannot be restored.',
          messageZh: '隔离区文件缺失，无法自动还原。',
        };
      }
      fs.mkdirSync(path.dirname(originalPath), { recursive: true });
      fs.renameSync(quarantinedPath, originalPath);
    } else if (entry.source === 'scheduled_task') {
      await runPowerShell(
        `Enable-ScheduledTask -TaskPath $env:PS_TASK_PATH -TaskName $env:PS_TASK_NAME -ErrorAction Stop | Out-Null`,
        {
          PS_TASK_PATH: entry.snapshot.taskPath || entry.location,
          PS_TASK_NAME: entry.snapshot.taskName || entry.targetName,
        }
      );
    }

    vault.markRestored(entry.id);
    vault.record({
      action: 'restore_startup',
      targetName: entry.targetName,
      source: entry.source,
      location: entry.location,
      reversible: false,
      restored: true,
      snapshot: entry.snapshot,
    });

    return {
      ok: true,
      messageEn: `Restored "${entry.targetName}" to its exact original state.`,
      messageZh: `已将「${entry.targetName}」精准恢复至原始状态。`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isPerm = /access.*denied|unauthorized|permission/i.test(msg);
    return {
      ok: false,
      requiresElevation: isPerm,
      messageEn: isPerm
        ? 'Administrator permission is required to restore this machine-level item.'
        : `Restore failed: ${msg.slice(0, 140)}`,
      messageZh: isPerm
        ? '恢复该系统级启动项需要管理员权限。'
        : `恢复失败：${msg.slice(0, 140)}`,
    };
  }
}

export async function enableStartupItem(
  item: StartupItem,
  vault: AuditVault
): Promise<ActionResult> {
  if (item.vaultEntryId) {
    return restoreFromVault(item.vaultEntryId, vault);
  }
  const activeBackup = vault.findActiveStartupBackup(item.id);
  if (activeBackup) {
    return restoreFromVault(activeBackup.id, vault);
  }
  if (item.source === 'scheduled_task') {
    try {
      await runPowerShell(
        `Enable-ScheduledTask -TaskPath $env:PS_TASK_PATH -TaskName $env:PS_TASK_NAME -ErrorAction Stop | Out-Null`,
        { PS_TASK_PATH: item.location, PS_TASK_NAME: item.name }
      );
      return {
        ok: true,
        messageEn: `Enabled scheduled task "${item.name}".`,
        messageZh: `已启用计划任务「${item.name}」。`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        requiresElevation: /access.*denied|permission/i.test(msg),
        messageEn: `Failed to enable task: ${msg.slice(0, 120)}`,
        messageZh: `启用失败：${msg.slice(0, 120)}`,
      };
    }
  }
  return {
    ok: false,
    messageEn: 'No backup snapshot found to re-enable this item.',
    messageZh: '未找到该项的恢复快照。',
  };
}

export async function terminateWindowsProcess(
  pid: number,
  processName: string,
  selfPid: number,
  vault: AuditVault
): Promise<ActionResult> {
  if (!Number.isInteger(pid) || pid <= 4 || pid === selfPid) {
    return {
      ok: false,
      messageEn: 'Blocked terminating protected system or application PID.',
      messageZh: '已阻止结束受保护的系统或本应用进程。',
    };
  }
  try {
    await runPowerShell(
      `Stop-Process -Id ([int]$env:PS_TARGET_PID) -Force -ErrorAction Stop`,
      { PS_TARGET_PID: String(pid) }
    );
    vault.record({
      action: 'terminate_process',
      targetName: `${processName} (PID ${pid})`,
      source: 'process',
      location: `PID ${pid}`,
      reversible: false,
      restored: false,
      snapshot: { pid },
    });
    return {
      ok: true,
      messageEn: `Stopped ${processName} (PID ${pid}) and released its port.`,
      messageZh: `已结束进程 ${processName} (PID ${pid}) 并释放占用端口。`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isPerm = /access.*denied|cannot find|permission/i.test(msg);
    return {
      ok: false,
      requiresElevation: /access.*denied|permission/i.test(msg),
      messageEn: isPerm
        ? `Could not stop PID ${pid}: requires elevation or process already exited.`
        : `Failed to stop process: ${msg.slice(0, 120)}`,
      messageZh: isPerm
        ? `无法结束 PID ${pid}：可能需要管理员权限或进程已退出。`
        : `结束进程失败：${msg.slice(0, 120)}`,
    };
  }
}
