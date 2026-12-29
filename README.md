<div align="center">
  <img src="./build/icon.svg" alt="PureStart Icon" width="76" />
  <h1>PureStart</h1>
  <p><strong>Windows 开机启动项安全管理、计划任务守护与本地端口/进程透视工具</strong></p>
  <p>Apple-inspired, safety-first Windows startup manager, scheduled task guardian, and developer port &amp; process lens.</p>

  <p>
    <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows" />
    <img src="https://img.shields.io/badge/Stack-Electron%20%C2%B7%20React%20%C2%B7%20TypeScript-1D1D1F?style=flat-square" alt="Tech Stack" />
    <img src="https://img.shields.io/badge/Safety-Reversible%20Audit%20Vault-248A3D?style=flat-square" alt="Safety First" />
    <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
  </p>
</div>

---

> Sister utility to [PureDisk](https://github.com/DaniauuVerse/puredisk) — built with the same calm, safety-first engineering philosophy: **zero ads, zero telemetry, zero reckless deletions**.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/01-overview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/02-overview-light.png" />
    <img alt="PureStart Overview Dashboard" src="./docs/screenshots/01-overview-dark.png" width="92%" />
  </picture>
</p>

<details>
  <summary>More Screenshots / 更多深浅主题界面截图（启动项安全详情 &amp; 端口透视）</summary>
  <br />
  <p align="center">
    <img alt="PureStart Startup Inspector (Dark)" src="./docs/screenshots/03-startup-inspector-dark.png" width="92%" />
  </p>
  <p align="center">
    <img alt="PureStart Ports & Processes Lens (Light EN)" src="./docs/screenshots/04-ports-light-en.png" width="92%" />
  </p>
</details>

## Core Features / 核心特性

- **Explainable Tri-Zone Safety (`Safe` / `Review` / `Locked`)**
  - Inspects `HKCU/HKLM Run`, Startup Folders, and third-party Scheduled Tasks alongside Authenticode digital signatures.
  - Core Windows & security components (e.g. `SecurityHealth`, signed System32 entries, core OS PIDs) are automatically **Locked** to prevent accidental boot or network issues.
- **Reversible Audit & Quarantine Vault（可逆回滚保险库）**
  - Pausing a registry Run key saves an exact recovery snapshot in JSON before removing it; pausing a Startup Folder shortcut moves it safely into a local Quarantine folder (never deleted).
  - Restore any paused item with **1 click** directly from either the Startup table or the Audit Vault.
- **Developer Port & Process Lens（端口与进程透视）**
  - Real-time TCP/UDP listener scanner showing port, protocol, bind address, PID, executable path, and memory usage.
  - Instantly search `3000`, `5173`, `8080`, `5432`, or `7890`, locate executables in Explorer, and safely free conflicting developer ports with confirmation.
- **Apple HIG Light & Dark Harmony + Bilingual UI**
  - Native-feeling light & dark themes, instant **中文 / EN** switch, `Ctrl+K` quick jump, and a built-in **Demo Data** toggle for safe exploration and anonymized screenshots.

## Privacy & Safety / 隐私与安全承诺

- **100% Local & Offline**: PureStart makes zero outbound network requests and collects zero telemetry.
- **Zero Shell Injection**: Windows inspection and reversible edits pass parameters via environment variables to `powershell.exe -EncodedCommand`, never string-interpolating untrusted paths.
- **Transparent Elevation**: Runs cleanly under standard privileges for user startups & port inspection, and clearly indicates when machine-level (`HKLM` / Scheduled Tasks) edits need Administrator mode.

## Local Development / 本地开发与打包

```bash
# 1. Install dependencies
npm install

# 2. Run unit tests & typecheck
npm run typecheck
npm test

# 3. Launch in desktop dev mode
npm run dev

# 4. Build Windows Installer (NSIS) + Portable EXE
npm run dist:win
```

## Automated Cloud Release / 云端自动打包发布

Push a semantic version tag and GitHub Actions (`windows-latest`) will automatically test, package both the **NSIS Installer** and **Portable EXE**, and publish the GitHub Release:

```bash
git tag v1.0.0
git push origin v1.0.0
```

