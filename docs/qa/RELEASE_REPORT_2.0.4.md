> **Superseded:** see [RELEASE_REPORT_2.0.5.md](RELEASE_REPORT_2.0.5.md) (2026-11-30). 2.0.5 fixes BUG-011, BUG-012 and
> BUG-013; this report stays as the record of the 2.0.4 review.

**NO-GO** — HIT SIEM 2.0.4 is not yet cleared for installation in the production network.

The 2.0.0 blockers are all still open:
- the installer has not been tested on Windows Server 2022;
- open bug BUG-006 is not fixed;
- the 24-hour memory soak has not been run;
- 12 test cases are still not run;
- the pilot on real devices has not happened.

This check also found a new **High** bug, BUG-011: backups leave out the endpoint database. After a restore or a
move to a new server, every PC is refused and all endpoint data is gone. BUG-011 was **fixed in the source the same
day** (see the update below), but the published `HIT-SIEM-Setup-2.0.4.exe` still has it until a new installer is
built.

> **Update 2026-11-29 — BUG-011 fixed in the source.** Backup and restore now include `endpoints.db`. A backup
> without it (older installers) keeps the current file. An enrollment key encrypted on another server is replaced
> instead of failing. Three regression tests were added; the main one fails without the fix. Build 0 warnings;
> xUnit **394/394**. On the simulator: backup contains `data/endpoints.db` → `endpoints.db` deleted →
> `--restore` → 20 of 20 PCs back and enrolled, the same enrollment key. A new installer build is needed to ship it.
> Whether that is 2.0.4 rebuilt or 2.0.5 is a release decision.

On top of that, 2.0.2–2.0.4 added 19 features. Two of them change things on monitored systems: static MACs on
switches and file quarantine on PCs. These features have unit tests and passed a simulator check. Releases 2.0.2–2.0.4
were built and published without a QA pass, and nothing new has been tried on a real switch or PC. §1 lists what
blocks GO.

# HIT SIEM 2.0.4 — release report (2026-11-29)

Inputs: the 2.0.0 report [RELEASE_REPORT.md](RELEASE_REPORT.md), [BUGS.md](BUGS.md),
[TEST_RESULTS.md](TEST_RESULTS.md), [../CHANGELOG.md](../CHANGELOG.md), the commits from `v2.0.0-rc2` to `000f5bb`,
and the checks run for this report (§3). Feature details: [../FEATURES.md](../FEATURES.md), revised for 2.0.4 the same
day.

- **Code under review:** `000f5bb` on `main`. The code is `a4cb7e1` (version 2.0.4); `000f5bb` only adds the
  installer checksum.
- **Release package:** `release/hit-siem-2.0.4/HIT-SIEM-Setup-2.0.4.exe`, 54,299,356 bytes. SHA-256
  `5011d6fd…e262b749` matches `SHA256SUMS.txt`. This report did not rebuild the installer, so it does not show that
  the installer matches the source.
- **Versions:** no 2.0.1 was committed or published; the version in the source went from 2.0.0 to 2.0.2 (`4b8251f`).
  A local `artifacts/HIT-SIEM-Setup-2.0.1.exe` (2026-11-23) was built with `-Version 2.0.1` but is not in `release/`. The installers in
  `release/hit-siem-2.0.0/` were rebuilt after rc2 with later features (see their SHA256SUMS history). No `v2.0.x`
  release tag exists, only `v2.0.0-rc1` and `v2.0.0-rc2`, because the gate was never GO.
- **Bugs:** 11 found to date (Critical 1, High 2, Medium 4, Low 4). 10 are fixed. **Open: C/H/M/L = 0/0/1/0
  (BUG-006).** BUG-011 was found by this check and fixed in the source, but not yet in a published installer. Before it, no bug had been recorded since BUG-010
  (2026-11-22), and no QA pass had been run on 2.0.2–2.0.4. See [BUGS.md](BUGS.md).

## 1. Release gate

The same ten criteria as for 2.0.0.

| # | Criterion | 2.0.0 | 2.0.4 | Evidence for 2.0.4 |
|---|---|---|---|---|
| 1 | Build 0 errors / 0 warnings; all tests pass, none skipped | ✅ | ✅ | Release build 0/0 (`--no-incremental`, 2026-11-29). xUnit **391/391** at `000f5bb` (304 at 2.0.0; +87, including 28 endpoint, 18 switch CLI, 8 MAC table and 8 search/export tests); **394/394** with the BUG-011 fix. vitest 11/11, `tsc` clean, 0 skipped. Coverage not re-measured. |
| 2 | Every feature DONE in simulator mode | ✅ | ✅ | All 19 new features are implemented; the simulator includes TP-Link switches, static MACs, simulated switch CLIs and 20 reporting endpoints (§3). |
| 3 | 100 % of test cases PASS in the final regression | ❌ | ❌ | The 2.0.0 black-box suite (122 cases) was not re-run on 2.0.4, and the new features have no black-box cases yet. |
| 4 | 0 open Critical / High / Medium | ❌ | ❌ | BUG-006 (Medium) still open. BUG-011 (High, new) is fixed in the source; it stays a blocker for the published installer until a new one is built. |
| 5 | Install, reboot, upgrade, uninstall PASS on Windows Server 2022 | ❌ | ❌ | Not run. New for 2.0.4: an upgrade from 2.0.0 must create `endpoints.db`, and from 2.0.2 must upgrade it (unit-tested only). A service with display name “HIT SIEM” is installed and running on the build PC, but its version cannot be read without admin rights, so it counts as no evidence. |
| 6 | Soak: no leaks, no overruns, recovery from every injected fault | ❌ | ❌ | No soak since 2.0.0. The endpoint path (reports every 30 min, file lists up to 20,000 per PC, forwarded events) has never been load-tested. |
| 7 | Security: permission matrix, no injection/XSS, no secrets in logs, review | ✅ | ⚠️ | The permission matrix test passes and discovers every route, including the new ones. The only new anonymous route is `POST /api/endpoints/report` (enrollment key / machine token, 6 requests per minute per IP). Switch CLI tests check that the enable password never appears in logs. **The security review was not repeated** for the two new write paths (SSH to switches, quarantine on PCs) or the new inbound route from PCs. |
| 8 | Air gap: zero outbound internet attempts; offline build | ⚠️ | ⚠️ | No package changes since 2.0.0 (`Directory.Packages.props` unchanged), so the locked offline package set still applies. The offline build was not re-run. The PC script talks only to HIT SIEM over HTTPS with a pinned certificate. DNS/CRL audit still not run. Reverse DNS for MAC names (SW-33) is an internal lookup. |
| 9 | Backup/restore incl. a new machine | ⚠️ | ⚠️ | A backup from the published 2.0.4 code has no `endpoints.db` (BUG-011). With the fix, a backup contains it and a command-line restore brought back 20 of 20 PCs on the simulator. Restore on a second machine still not run. After a server move, PCs need the new kit’s configuration when the certificate or address changed (documented in backup-restore-guide.md). |
| 10 | Documentation verified step by step | ❌ | ❌ | [../pilot-checklist.md](../pilot-checklist.md) has no steps for any new feature. CHANGELOG has no entry for the TP-Link health, MAC table, port details, logo or BUG-010 changes (all shipped in 2.0.2). |

**What blocks GO, and how to clear it.** Items 1–5 are carried over from 2.0.0; items 0 and 6–9 are new for 2.0.4.

0. **BUG-011:** code fixed and tested (2026-11-29). Still to do: build a new installer with the fix, then restore a
   backup on a second machine with PCs reporting.
1. **Installer tests (gate 5)** on a Windows Server 2022 test VM with admin rights: install 2.0.4 fresh, upgrade
   1.2.0 → 2.0.4 and 2.0.0 → 2.0.4, reboot, uninstall keep/delete (pilot checklist §A and §H). Check that
   `endpoints.db` is created and the service starts. Est. ½ day.
2. **BUG-006:** a pilot week on the final build with the overrun diagnostics, then fix, then a 4-hour soak with 0
   overruns.
3. **Memory:** a 24-hour soak with a flat working set after warm-up. Repeat it with PCs reporting (item 8).
4. **The 12 NOT RUN cases** from 2.0.0 (UI-01, ALR-25, ALR-30, FLT-05, AIR-04, BAK-05, DOC-01/02, …): pilot
   checklist §H.
5. **Pending-pilot items:** the 60 from 2.0.0 plus 8 new (§4).
6. **Regression and new black-box cases** on the 2.0.4 exe:
   - re-run the 2.0.0 suite;
   - add cases for MAC table and search, port details, static MAC add/remove (including refusal for other vendors
     and without an SSH credential), endpoint enrollment, inventory, changes, file list and search, deployment kit,
     and quarantine (off by default, cancel, refusal outside user folders).
7. **Security review of the new paths:**
   - SSH configuration changes on switches;
   - the PC report route (anonymous, key/token, rate limit, size cap);
   - the quarantine channel (server checks and the script’s own path checks).
8. **Endpoint load test:** the expected number of PCs reporting every 30 minutes, with file lists and forwarded
   events. Measure CPU, memory, `endpoints.db` growth and report latency. Also check the 6-per-minute-per-IP limit
   against PCs that reach HIT SIEM through one NAT or proxy address.
9. **Documentation:**
   - add the new features to the pilot checklist;
   - complete the CHANGELOG (it also says 15 endpoint rules for 2.0.2; the code has 16).

## 2. What changed since 2.0.0

| Release | Change | Register |
|---|---|---|
| after rc2 (in 2.0.2) | HIT logo and HIT SIEM name on console, exe, installer and shortcuts; internal names unchanged for upgrades | PLT-13 |
| after rc2 (in 2.0.2) | TP-Link CPU and memory | SW-28 |
| after rc2 (in 2.0.2) | MAC address table per port, static and dynamic; TP-Link Omada port-position fix found on a real switch | SW-29 |
| after rc2 (in 2.0.2) | MAC / IP search | SW-30 |
| after rc2 (in 2.0.2) | Port details view | SW-31 |
| after rc2 (in 2.0.2) | BUG-010 fixed (alert engine counted signals before saving alerts) | — |
| 2.0.2 | Static MACs on TP-Link / Juniper ports over SSH, audited | SW-32 |
| 2.0.2 | Device name per MAC (monitored device → LLDP → reverse DNS) | SW-33 |
| 2.0.2 | DC Security-log backfill, CSV export of searches, 90-day / 1-year search ranges | already in the 2.0.0 register (DC-01, UI-17, UI-09/10) |
| 2.0.2 | Endpoints: inventory via GPO script, enrollment and tokens, Workstation devices, change history, software / process search, 18 rules (16 in 2.0.2, 2 in 2.0.3), WEF events, deployment kit | EP-01 – EP-08 |
| 2.0.3 | Endpoint file list, file changes and alerts, file search (script 1.1) | EP-09 – EP-11 |
| 2.0.4 | File quarantine, opt-in and off by default (script 1.2) | EP-12 |

Built-in alert rules: 61 → 79. Code since rc2: 96 source files, about 8,900 lines added. Tests: 8 test files changed
or added, +87 tests.

## 3. Checks run for this report (2026-11-29, build PC)

| Check | Result |
|---|---|
| `dotnet build NetWatch.slnx -c Release --no-incremental` | 0 errors, 0 warnings |
| `dotnet test NetWatch.slnx -c Release` | 391 passed, 0 failed, 0 skipped (4 min 19 s) |
| `vitest run` (ClientApp) / `tsc --noEmit` | 11/11 passed / no errors |
| SHA-256 of `HIT-SIEM-Setup-2.0.4.exe` | matches `SHA256SUMS.txt` |
| Simulator instance (`--simulate`, port 8463, scratch data folder) | 205 devices, of which 120 switches and 17 workstations; 20 reporting endpoints. Sign-in and the forced password change worked. |
| MAC tables (SW-29) | Simulated TP-Link SG3428X: 147 entries. 12 switches: 1,742 entries, 77 static. |
| MAC / IP search (SW-30) | A MAC in colon and dash notation and an IP address each found the port (HTTP 200, 1 hit). |
| Device name per MAC (SW-33) | **0 of 1,742 entries had a name.** The simulated PCs are not monitored devices and DNS has no answers. Not a proven bug, but the feature could not be shown working (pilot). |
| Endpoint pages (EP-01 – EP-11) | `/api/endpoints` 20 machines; software, processes (needs ≥ 2 characters; `svchost` 20 hits), files (`.exe` 17 hits), changes, per-machine detail / files / changes / events / actions: all HTTP 200. |
| Deployment kit (EP-08) | HTTP 200, `application/zip`, 17 KB |
| Quarantine while disabled (EP-12) | HTTP 403 “Remediation is turned off …”, as designed |
| Alert rules | `/api/rules`: 79 rules, 18 endpoint rules; 5 endpoint alerts open in the simulator |
| Backup (BAK-02) | *Backup now* → `netwatch-backup-20261129-234124-manual.zip` (379 KB): `appsettings.json`, `manifest.json`, certificates, `data/netwatch.db`, `data/events.db`, `data/metrics.db`. **No `data/endpoints.db`** while 20 endpoints were stored (BUG-011). |
| Backup and restore with the BUG-011 fix | Backup `netwatch-backup-20261129-235606-manual.zip` (536 KB) contains `data/endpoints.db`. Then: test instance stopped, `endpoints.db` deleted, `NetWatch.Service --restore <zip> --data-dir <scratch>`, restarted. Result: 20 of 20 PCs listed and enrolled, enrollment-key fingerprint unchanged, file search 17 hits as before. |

**Not done in this run:**
- no install;
- no soak or load test;
- no black-box suite;
- no browser check of the screens;
- no offline build;
- no restore (only the backup contents were checked);
- no real devices;
- no code review of the new features.

The simulator could not use 8443, UDP 162 or 514 because an installed HIT SIEM service on the build PC holds them.
The trap and syslog receivers therefore did not start in this run, and that service was left untouched.

## 4. Pending pilot — new in 2.0.4

Add these to [../pilot-checklist.md](../pilot-checklist.md) before the pilot.

| Item | Test steps (summary) |
|---|---|
| SW-28 TP-Link health | Compare CPU and memory on the device page with the switch’s own CLI/web UI. |
| SW-29 MAC tables on real TP-Link Omada and Juniper | The MAC tab lists the PCs behind the known access ports. Static entries are marked Static. Uplinks hold the rest. IPs are shown on routed switches. Confirm the Omada port-position fix on the switch where the tab was empty. |
| SW-32 static MACs | On a test port of a TP-Link and a Juniper switch: add a static MAC and confirm it in the switch CLI and after a switch reboot (configuration saved). Then remove it. Check the audit trail and that no password appears in the logs. |
| SW-33 device names | Connected PCs show their monitored-device, LLDP or DNS name. |
| EP-01 / EP-09 script on real PCs | Deploy the kit by GPO to a test OU (Windows 10 and 11, PowerShell 5.1). Each PC reports within 30 minutes. Sections match the PC. The file list covers Desktop, Downloads, Documents and OneDrive. A failed section is not reported as removed. |
| EP-07 WEF from PCs | Create the subscription from the kit; trigger 4688 with an encoded PowerShell command, 4732, a USB stick and an EICAR test file. Each event arrives and alerts. |
| EP-12 quarantine on a real PC | Enable the setting. Quarantine a test file in Downloads: it moves to the quarantine folder and the result shows *done*. A path outside the user folders is refused by the script. Cancel a pending action. Disable the setting again. |
| Load | The expected PC count reporting for a week together with the switches and servers (gate items 3 and 8). |

## 5. Feature status (register revision 2026-11-29)

| Status | All | New in 2.0.2–2.0.4 |
|---|---|---|
| ✅ Available | 115 | 11 (PLT-13, SW-30, SW-31, EP-02 – EP-06, EP-08, EP-10, EP-11) |
| 🟡 Limited | 11 | 0 (BAK-01 and BAK-02 moved from Available because of BUG-011) |
| 🧪 Pending pilot | 68 | 8 (SW-28, SW-29, SW-32, SW-33, EP-01, EP-07, EP-09, EP-12) |
| ⛔ Not available | 8 | 0 |
| **Total** | **202** | **19** |

## 6. Known limitations (added for 2.0.4)

Everything in §8 of the 2.0.0 report still applies. In addition:

- MAC tables are held in memory only: no history, and refilled within 15 minutes after a restart. Only standard
  MIBs are used.
- Static MAC changes are for TP-Link and Juniper only, one change at a time per switch, and need an SSH CLI account
  with configuration rights.
- TP-Link health is CPU and memory only.
- Endpoints:
  - Windows only (PowerShell 5.1), domain PCs through GPO.
  - At most 20,000 files per PC; files over 100 MB are not hashed.
  - Process command lines are collected by default and can contain typed passwords. Turn this off under Endpoints →
    Deployment if that is a concern.
- Quarantine moves files only within the user folders and only for files HIT SIEM listed. It is off by default. A
  sent action cannot be cancelled.
- The endpoint report route allows 6 requests per minute per source IP.
- Backups from the published 2.0.2–2.0.4 installers do not contain endpoint data, and restoring one after
  `endpoints.db` is lost cuts off every PC (BUG-011; see BUGS.md for the manual recovery). Builds with the fix back
  it up.
- After a move to a new server, PCs need the new deployment kit’s configuration if the certificate or server
  address changed, because they pin both.
