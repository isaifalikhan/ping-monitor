**NO-GO (conditional)** — HIT SIEM 2.0.5 has passed every check that can be run on the build PC. It is still not
cleared for production. These remaining items need the customer’s environment or more time:
- the installer test on Windows Server 2022;
- the one-week pilot on real devices (68 pending-pilot features, BUG-006);
- a 24-hour memory soak;
- 12 cases that need admin rights, a trusted certificate or a second server.

No code change is known to be needed. 2.0.5 fixes the three bugs found in the 2.0.4 review (BUG-011 High,
BUG-012 High, BUG-013 Medium). The only open bug is BUG-006 (Medium, one poll overrun in about 147,000 polls,
cause unproven).

# HIT SIEM 2.0.5 — release report (2026-11-30)

Inputs: [RELEASE_REPORT_2.0.4.md](RELEASE_REPORT_2.0.4.md), [BUGS.md](BUGS.md), [TEST_PLAN.md](TEST_PLAN.md),
[TEST_RESULTS.md](TEST_RESULTS.md) (section *2.0.5*), [../FEATURES.md](../FEATURES.md) (revision 2026-11-30).

- **Release package:** `artifacts/HIT-SIEM-Setup-2.0.5.exe`, built with `build.ps1 -Offline` from the offline kit
  (locked packages, no network) on 2026-11-30. Copied to `release/hit-siem-2.0.5/` with `SHA256SUMS.txt`.
  - installer SHA-256 `baa447a0f471cbd9014989249eb8fca76f6aa9e35c1da9a8617b0df90b778695`
  - `NetWatch.Service.exe` SHA-256 `8e3bea0138625fe265b45ced2a6ed4605a93ab091eda3897acc73dc8f82d42d4`
- **Endpoint script:** `HitSiemInventory.ps1` **1.3.0**. Copy it to NETLOGON with the upgrade.
- **Bugs:** 13 found to date (Critical 1, High 3, Medium 5, Low 4), 12 fixed. **Open: C/H/M/L = 0/0/1/0 (BUG-006).**

## 1. What 2.0.5 fixes

| Bug | Severity | Problem | Fix | Regression test |
|---|---|---|---|---|
| BUG-011 | High | Backups left out `endpoints.db`: a restore lost every PC inventory and key, and all PCs were refused afterwards | Backup and restore include it; a foreign enrollment key is replaced; older backups keep the current file | 3 xUnit tests (main one fails without the fix); black-box BAK-06; command-line restore on a test instance brought back 20/20 PCs |
| BUG-012 | High | A user could turn their Downloads folder (or a folder in it) into a junction to a system folder: system files listed as downloads, alerts raised, and a quarantine would move them as SYSTEM | Script 1.3.0 skips file roots under a junction and refuses to quarantine through one | xUnit test with real junctions (fails with script 1.2) |
| BUG-013 | Medium | The anonymous PC report route read, decompressed (up to 64 MB) and parsed the body before checking the key or token | Credentials checked from the headers first | xUnit test; black-box EP-01: 7 MB body with a wrong key refused in 9 ms |

## 2. Release gate

| # | Criterion | 2.0.4 | 2.0.5 | Evidence |
|---|---|---|---|---|
| 1 | Build 0 errors / 0 warnings; all tests pass, none skipped | ✅ | ✅ | Offline build: 0 warnings; xUnit **396/396**; vitest 11/11; UI offline check passed |
| 2 | Every feature DONE in simulator mode | ✅ | ✅ | 194 features; new ones exercised by black-box SW-02…06, EP-01…04, ALR-07, BAK-06 |
| 3 | 100 % of test cases PASS in the final regression | ❌ | ⚠️ | Black-box on the release exe: **65/65 passed** (53 cases from 2.0.0 + 12 new). Still NOT RUN here: UI-01, ALR-25, ALR-30, FLT-05, AIR-04, BAK-05, DOC-01/02 (admin rights, trusted certificate, second server) |
| 4 | 0 open Critical / High / Medium | ❌ | ❌ | BUG-006 (Medium) open; BUG-011/012/013 fixed |
| 5 | Install, reboot, upgrade, uninstall PASS on Windows Server 2022 | ❌ | ❌ | Not run (no Server 2022 VM or admin rights here) |
| 6 | Soak: no leaks, no overruns, recovery from every injected fault | ❌ | ⚠️ | 4-hour soak on the release exe passed: 0 overruns, nothing dropped, working set flat (415 → 420 MB). The 24-hour run is still to do |
| 7 | Security: permission matrix, no injection/XSS, no secrets in logs, review | ⚠️ | ✅ | Security review of the three new paths done (§3); two bugs found and fixed; permission matrix and SEC-01…24 pass on the release exe |
| 8 | Air gap: zero outbound internet attempts; offline build | ⚠️ | ⚠️ | Offline build from the kit passed (locked packages; UI offline check). DNS/CRL audit (AIR-04) still needs admin rights |
| 9 | Backup/restore incl. a new machine | ⚠️ | ⚠️ | Backups contain `endpoints.db`; command-line restore round trip passed; restore on a second machine not run |
| 10 | Documentation verified step by step | ❌ | ⚠️ | Pilot checklist covers every new feature; changelog completed; installation guide still to be followed step by step with the real installer (DOC-01) |

## 3. Security review of the new write and inbound paths (2026-11-30)

| Path | Checked | Result |
|---|---|---|
| Static MACs over SSH (SW-32) | Admin-only route with audit for every attempt; MAC (12 hex, unicast) and VLAN (1–4094) validated; port names only accepted when they match the vendor’s pattern, and the command is built only from the matched parts; the Junos VLAN name read from the switch must match `[A-Za-z0-9_.-]`; host key pinned on first use; enable password passed separately and never in transcripts or logs (unit-tested) | No finding |
| PC report route (EP-01/02) | Anonymous by design; enrollment key (DPAPI) or per-machine token (SHA-256 hash, constant-time compare); 6 requests/min per source address; 8 MB / 64 MB caps | **BUG-013**: body read before the credential check → fixed |
| Quarantine (EP-12) | Server: admin-only, setting off by default, only files HIT SIEM listed, never the System folder, audited, cancel only while pending. Script: refuses paths outside the user folders, `*`, `?`, `..`, reparse-point files and the quarantine folder | **BUG-012**: folders above the file were not checked for junctions; the file walk followed a junctioned root → fixed. Remaining: a millisecond race between check and move, needing an admin quarantine at that moment (accepted) |

## 4. Checks run for this report (2026-11-30)

| Check | Result |
|---|---|
| `build.ps1 -Offline` (version 2.0.5) | Passed: npm from the offline cache, vitest 11/11, UI offline check, xUnit 396/396, single-file publish, installer |
| Black-box suite on the release exe (port 9444, fresh data folder) | 65/65 passed in 543 s: SEC-01…24, INV-01…09, ALR-01…07, DSH-01/02 (42 endpoints, max 41 ms), RPT-01…03, BAK-01…03 and BAK-06, PLT-01/02, DC-01, VMW-01, SW-01…06, EP-01…04, cleanup. No secret in any database, log, backup or bundle (SEC-22/23, BAK-01, PLT-02) |
| Soak on the release exe (2× scale: 240 switches, 4,000 DC events/min, 5 % slow, 2 % timeouts; 240 min) | **PASS (4 h).** 239 samples over 240 min: 73,362 polls (≈ 307 per minute), **0 overruns**, at most 2 polls in flight and 0 queued; 59 failed polls, all from the injected timeouts, each device polled again on the next cycle. 0 samples, alerts or received messages dropped at 4,000 DC events/min. CPU 2.6 → 3.3 % of one core (hourly averages). Working set per hour end 415 / 424 / 434 / 420 MB, private bytes 259 / 269 / 277 / 263 MB: it fell in hour 4, so no leak is visible; handles 1,032 → 1,191, flat in hour 4. Average poll 358 → 558 ms (hourly), max 6.9 s, with 5 % of devices slowed on purpose; the databases grew to 508 MB. A 24-hour run is still needed to rule out a slow leak |
| PC load (`endpoint-load.mjs`, release exe, port 9445) | **PASS.** 500 PCs, each with a realistic inventory (150 processes, 180 services, 140 programs, 2,000 files), at the real 30-minute interval from 5 source addresses, 2 cycles (60 min, 1,000 reports, 32 MB gzip sent): 997 accepted, 0 server errors. The 3 refusals (429) came in the first minute from 127.0.0.1, whose per-address window my smoke test had just used. Latency p50 51 ms, p95 293 ms, max 444 ms. CPU 6–7 % of one core during enrollment and 2.5 % in steady state (simulator included); working set 367 → 423 MB, flat in cycle 2. `endpoints.db` 426 MB after enrollment (≈ 0.85 MB per PC, mostly file lists); all databases grew ≈ 21 MB in the steady cycle (one new file and one new program per PC per cycle). The console answered in 7–84 ms during the load |
| Per-address limit | 8 reports in one minute from one address: 6 accepted, then 429 |

The installed HIT SIEM service on the build PC holds 8443, UDP 162 and 514. The test instances therefore used ports
9443–9445 and moved their receivers to free ports. The installed service was not touched.

## 5. What remains before GO

1. **Installer on Windows Server 2022** (½ day, admin VM): fresh install of 2.0.5; upgrades 1.2.0 → 2.0.5 and
   2.0.0 → 2.0.5; reboot; uninstall keep/delete. Pilot checklist §A and §H.
2. **One-week pilot on real devices** with the pilot checklist, including the new §B2 (MAC tables, static MACs) and
   §E2 (PCs, quarantine, junction check). This confirms the 68 pending-pilot features and gives BUG-006 its
   one-week run with 0 overruns.
3. **24-hour soak** with a flat working set (gate 6).
4. **The NOT RUN cases** needing admin rights, a trusted certificate or a second server: UI-01 (browsers), AIR-04
   (DNS/CRL audit), FLT-05 (disk full), BAK-05 (restore on a second machine), DOC-01/02.

**Recommendation.** Install 2.0.5 on the pilot server now and start the one-week pilot (item 2) together with the
24-hour soak (item 3) on that server. Run the installer test (item 1) first on a Server 2022 VM. If the pilot
confirms the 🧪 features with 0 overruns and the soak keeps a flat working set, change the verdict to GO without a
new build.
