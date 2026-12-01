# HIT SIEM test results (release QA 2.0.0, 2026-11-22; 2.0.5, 2026-11-30; 2.0.6, 2026-12-01)

Test plan: [TEST_PLAN.md](TEST_PLAN.md) · bugs: [BUGS.md](BUGS.md) · summaries: [RELEASE_REPORT_2.0.5.md](RELEASE_REPORT_2.0.5.md),
[RELEASE_REPORT.md](RELEASE_REPORT.md) (2.0.0)

## 2.0.6 (2026-12-01)

One new feature, EP-13 (extra folders and drives on PCs; script 1.4.0). Same build PC and setup as 2.0.5 (functional
instance on port 9444, receivers on 11162/11514, installed service untouched).

| Suite | Result |
|---|---|
| `build.ps1 -Offline` (version 2.0.6) | Passed: vitest 11/11, UI offline check, xUnit **399/399**, installer `HIT-SIEM-Setup-2.0.6.exe` (SHA-256 `5df8a92e035b2ea2f595c2602b981e82f6e7720618295095463cfa4b08aaf4e2`; `NetWatch.Service.exe` `61e09ac1fd61a3fd2136d8b77c8b213f90854f761920de5f2c4f02c8641f5296`) |
| Black-box on the release exe, fresh data folder | 65/66 in 602 s. EP-02 failed: the test PC reported from 127.0.0.1, the address of the instance's own self-check device, so the report was linked to that device (by IP, as designed) and no Workstation was created. Test-only fault: the suite now sends PC reports from the machine's network address (`client.mjs` `localAddress`) |
| Endpoint cases re-run with the fixed suite (same instance) | 8/8: SEC-03, SEC-05, EP-01…04, EP-06, CLN-02 |

| Case | Result | Evidence |
|---|---|---|
| EP-03 (extended) | PASS | quarantine of an extra-folder (*Other*) file refused with 400 "listed only" |
| EP-06 | PASS | UNC, `..`, wildcard, relative path and 21 folders refused (400); Operator 403; `d:`, ` E:/Projects/ `, empty, `D:\` saved as `D:\`, `E:\Projects`; same list in the report answer and in the kit's `hitsiem-endpoint.json`; *Other* file found by search |
| EP-07 | PASS | xUnit `Script_lists_only_programs_scripts_and_archives_in_extra_folders`: dry run of the real script listed tool.exe, run.ps1, pack.7z, setup.MSI only; .txt/.jpg, `AppData`, `node_modules` and a junction skipped; `\\server\share` and `C:\Windows` refused in the errors |
| — | PASS | xUnit: folder validation and normalisation; a newly added folder is a baseline, a removed one is dropped silently, a cut list keeps unreached files |

Not checked: the new settings field was not opened in a browser (TypeScript build and UI tests passed); the script
has not run by GPO as SYSTEM on a real PC with a D: drive (pilot checklist §E2).

## 2.0.5 (2026-11-30)

**Environment.**
- Same build PC (Windows 11 Pro, not elevated), .NET SDK 10.0.404, Node 24.22, Inno Setup 6.
- Release exe from `build.ps1 -Offline` (version 2.0.5), run in console mode with `--simulate` on separate data
  folders and ports: 9443 soak, 9444 functional, 9445 PC load.
- The installed HIT SIEM service holds 8443, UDP 162 and 514, so the test instances moved their receivers to free
  ports.
- Not available here, as for 2.0.0: admin rights, a Windows Server 2022 VM, real devices, an LDAP server, a browser
  that trusts the certificate.

| Suite | Run | Passed | Failed | Skipped |
|---|---|---|---|---|
| xUnit (inside `build.ps1 -Offline`, Release) | 396 | 396 | 0 | 0 |
| vitest (UI) | 11 | 11 | 0 | 0 |
| UI offline check (`check-offline.mjs`) | 1 | 1 | 0 | 0 |
| Black-box API (`tests/blackbox/run.mjs`) against the release exe, fresh data folder | 65 | 65 | 0 | 0 (543 s) |

**New cases (2.0.2–2.0.5 features).**

| ID | Result | Evidence |
|---|---|---|
| SW-02 | PASS | SIM-ACC-SW-004: 147 entries, static entries seen 7 |
| SW-03 | PASS | 3c:10:00:0e:00:02→1, 3C-10-00-0E-00-02→1, 3c10.000e.0002→1, 10.14.10.2→1 |
| SW-04 | PASS | Gi1/0/2: status 1, speed 1000000000; port metrics 200 |
| SW-05 | PASS | 02:00:5E:00:00:D0 VLAN 10: `mac address-table static 02:00:5e:00:00:d0 vid 10 interface gigabitEthernet 1/0/2`; added and removed; audit entries |
| SW-06 | PASS | multicast and VLAN 0 refused; HP switch: “Changing static MACs is supported on TP-Link and Juniper switches …”; Viewer and Operator 403 |
| EP-01 | PASS | no key / wrong key / unknown token → 401; 7 MB with a wrong key → 401 in 9 ms (BUG-013) |
| EP-02 | PASS | enrolled with the kit key, token returned; key alone cannot take over (401); Workstation device; file search 1 hit |
| EP-03 | PASS | off by default (403); Viewer 403; unlisted and system file 400; queued, cancelled, re-queued; handed out with the next answer; sent action not cancellable; result recorded: done; audit EndpointQuarantineQueued |
| EP-04 | PASS | HitSiemInventory.ps1 (1.3.0), hitsiem-endpoint.json, HitSiem-Endpoints-Subscription.xml, HitSiem-Endpoints-Query.xml, README.txt; Viewer 403 |
| EP-05 | PASS | xUnit `Quarantine_in_the_script_refuses_files_reached_through_a_junction` with real junctions (BUG-012) |
| ALR-07 | PASS | 79 rules, 18 endpoint |
| BAK-06 | PASS | backup contains data/endpoints.db, events.db, metrics.db, netwatch.db (BUG-011) |
| REL-02 | PASS | 500 PCs × 2 cycles at the real 30-min interval: 997/1,000 accepted, 0 errors (3 × 429 in minute 1 from the smoke test’s leftover window); p50 51 ms, p95 293 ms, max 444 ms; CPU 6–7 % enrolling, 2.5 % steady; working set 367 → 423 MB; endpoints.db 426 MB (≈ 0.85 MB/PC); 8 reports/min from one address → 6 × 200, 2 × 429 |
| REL-01 (2.0.5) | PASS (4 h) | 2× scale, 4,000 DC events/min, 5 % slow, 2 % timeouts, 240 min: 73,362 polls, 0 overruns, 0 queued, 59 failed polls (injected timeouts); 0 dropped samples/alerts/messages; CPU 2.6–3.3 %; working set 415 / 424 / 434 / 420 MB at the end of each hour; average poll 358 → 558 ms, max 6.9 s. 24-hour run still open |

All 2.0.0 cases of the black-box suite passed again on 2.0.5 (SEC-01…24, INV-01…09, ALR-01…06, DSH-01/02,
RPT-01…03, BAK-01…03, PLT-01/02, DC-01, VMW-01, SW-01). NOT RUN as for 2.0.0, for the same reasons: UI-01,
ALR-25, ALR-30, FLT-05, AIR-04, BAK-05, DOC-01/02, INS-01…06.

## 2.0.0 (2026-11-22)

**Environment.** Build PC: Windows 11 Pro 10.0.26200 (not elevated), .NET SDK 10.0.404, Node 24.22, Inno Setup 6.
Instances run from the Release build in console mode with `--simulate` on separate data folders and ports
(9443 soak, 9444 functional). UDP 162/514 on this PC are held by another, pre-existing NetWatch dev instance, so the
receivers were tested on free ports (SW-30/31). **Not available here:** administrator rights, a Windows Server 2022
VM, real devices, an LDAP server, a browser that trusts the self-signed console certificate.

**Result values:** PASS (run and seen passing) · FAIL (bug ID) · NOT RUN (could not be executed here; reason given) ·
PENDING PILOT (passes with simulator/sample data; must be proven on real devices).

**Automated suites (final runs).**

| Suite | Run | Passed | Failed | Skipped |
|---|---|---|---|---|
| xUnit (`dotnet test`, Release, inside the offline build of `2afc75e`) | 304 | 304 | 0 | 0 |
| vitest (UI) | 11 | 11 | 0 | 0 |
| Black-box API (`tests/blackbox/run.mjs`) against the **release exe** | 53 | 53 | 0 | 0 |

**Regression run 2 (2026-11-22, on request; HEAD `ddd3912` = `2afc75e` + documentation only).**

| Check | Result |
|---|---|
| `dotnet build -c Release --no-incremental` | 0 warnings, 0 errors |
| xUnit (Release, with coverage) | 304 run / 304 passed / 0 failed / 0 skipped (4 min 20 s) |
| Coverage (line) | Core 94.6 % · Alerts 84.8 % · Collectors parsers 92.0 % (files named `*Pars*`) · Data hand-written 90.1 % |
| vitest (UI) | 11 / 11 |
| `scripts/check-offline.mjs` | pass — no external resources |
| Black-box API against the release exe (`rel-bin`, port 9444) | 53 / 53 passed in 372 s |
| Release package `sha256sum -c SHA256SUMS.txt` | all 5 files OK |
| Source scan for http(s) URLs | only device-targeted (`https://{target}`) and the local listener |

Not repeated in run 2, because no product code changed since they ran on `2afc75e`: the 4-hour soak (soak 2 PASS,
REL-01), fault injection, the 60-minute air-gap capture and the offline build. All NOT RUN and PENDING PILOT cases
stay as recorded below; the case totals are unchanged (97 PASS / 1 FAIL / 12 NOT RUN / 10 PENDING PILOT / 2 PARTIAL).

## 2.1 Installation & service

| ID | Result | Evidence |
|---|---|---|
| INS-01 | **NOT RUN** | Needs a fresh Windows Server 2022 VM and administrator rights (installer creates a service, firewall rules, ACLs). Installer script reviewed: service `delayed-auto`, failure actions restart, 4 firewall rules, ACL SYSTEM + Administrators, shortcut |
| INS-02 | **NOT RUN** | as INS-01 (not run on this PC: it would change system/firewall settings) |
| INS-03 | **NOT RUN** | needs the installed service |
| INS-04 | PASS (database) / **NOT RUN** (installer) | `UpgradeFrom120Tests.A_120_database_upgrades_with_its_data`: real 1.2.0 schema + data → all migrations, data kept. Installer-over-1.2.0 not executed |
| INS-05 | **NOT RUN** | needs the installer |
| INS-REINSTALL (owner's PC, rc1, 2026-11-22) | **FAIL** (BUG-009) | rc1 installed over an existing `C:\ProgramData\NetWatch`: every data file left with an empty ACL, service stopped ("Access to the path … appsettings.json is denied"). Fixed in rc2 (`7b6b9d8`); `QaInstallerAclTests` 3/3 PASS. Re-test: rc2 installed over the same damaged folder → service Running, "Service started successfully", dashboard HTTP 200, sign-in OK (owner, 12:32) — **PASS** |
| INS-06 | PASS | `StartupTests`; `--self-test` on a restored data folder exit 0 ("Self-test passed") |
| INS-07 | **NOT RUN** | all runtime tests used console mode (`UseWindowsService` host; same code path except SCM) |
| INS-08 | PASS | `ApiAuthIntegrationTests`, black-box SEC-05 (403 until changed) |
| INS-09 | PASS | every black-box and integration test runs over HTTPS (TLS 1.2/1.3 only, Kestrel config) |

## 2.2 Login, users & security

| ID | Result | Evidence |
|---|---|---|
| SEC-01…SEC-24 | PASS (24/24) | black-box run, e.g. SEC-08 "locked after 5 failures", SEC-16 60 injection requests no 5xx, SEC-18 7 traversal variants refused, SEC-19 11 MB → 400, SEC-24 `401×10, 429×4` |
| SEC-11 | PASS | CSP `default-src 'self'; script-src 'self'; … frame-ancestors 'none'`, `nosniff`, no `Server` header |
| SEC-22 | PASS | all `*.db`, `-wal`, `-shm` scanned for 8 test secrets (UTF-8 + UTF-16): 0 hits |
| SEC-23 | PASS | all log files scanned for the same secrets: 0 hits |
| SEC-30 | PASS | `QaPermissionMatrixTests`: 137 endpoints × 5 identities executed against the real host; 0 violations, 0 server errors; matrix saved as `permission-matrix.csv` |
| SEC-31 | PASS (unit) / PENDING PILOT | `Phase2ParserTests.Ldap_*` (name normalisation, filter escaping, highest role wins, no cleartext bind); no LDAP server here |
| SEC-32 | PASS | `QaSessionTests` (3): idle 30 min, activity extends, absolute 12 h, kiosk no idle timeout, revoke immediate |

## 2.3 Inventory

| ID | Result | Evidence |
|---|---|---|
| INV-01…INV-09 | PASS (9/9) | e.g. INV-04 bad IP/name/type and duplicates reported per line; INV-05 500 rows in 122 ms; INV-03 1 s interval stored as ≥ 15 s; INV-09 /8 and garbage CIDR refused |

## 2.4 Switches

| ID | Result | Evidence |
|---|---|---|
| SW-01 | PASS | 520/520 interfaces on 10 switches with traffic, utilization 0–100 % |
| SW-10 | PASS | `CounterMathTests` (10): 32-bit wrap, 64-bit decrease = reset, reboot, gap, spike |
| SW-11 | PENDING PILOT | v2c/v3 code paths only against the simulator; wrong v3 password message not testable without an agent |
| SW-12 | PASS (samples) / PENDING PILOT | `Wp5SwitchTests` on walk samples; ArubaOS-CX OIDs unverified |
| SW-20 | PASS | `Wp5SwitchTests` (duplex, expected speed, flap tracker), `AlertEvaluatorTests.StateChange_ImportantInterfacesOnly` |
| SW-30 | PASS | `QaReceiverIntegrationTests`: UDP RFC 3164 + 5424, TCP octet-counted + newline; mapped to device; severities 2/4/6/3; `maxSeverity` filter |
| SW-31 | PASS | same test: v2c linkDown/linkUp (ifIndex 17 in summary), v1 coldStart/authenticationFailure; counters on status page; 0 parse errors |
| SW-40 | PASS (API) / **NOT RUN** (browser) | 30-day interface series < 2 s (DSH-02); UI component tests (vitest); browser check see UI-01 |
| SW-41 | PASS | `Wp5SwitchTests` LLDP/CDP parsers, de-duplication, suggestions |
| SW-50 | PASS (sim) / PENDING PILOT | Static MAC add/remove over SSH. `QaSwitchCliTests` (34): TP-Link and Junos command dialogs against a simulated CLI (enable password never logged, refusals, missing entries, unknown VLAN, no commit on error), port-name mapping, MAC validation, admin-only routes (`QaPermissionMatrixTests`), switch with SSH credential not polled as Linux. API run on the simulator 2026-11-24: add → Static on the port, remove, repeated remove refused by the switch, multicast refused, 4 audit rows. Real SSH to a TP-Link/Juniper switch not run here |
| EP-01 | PASS / PENDING PILOT | Endpoint inventory script on a real Windows 11 Pro PC (not domain-joined, run as a standard user), 2026-11-25: dry run 21 s, 22 sections, no section errors, 230 KB JSON; real HTTPS report to the simulator instance with the self-signed certificate pinned by thumbprint: enrolled, token stored, second report accepted with the token. GPO scheduled task as SYSTEM on domain machines not run here |
| EP-02 | PASS (unit/sim) | `EndpointInventoryTests` (24): enrollment key then per-machine token, token takeover refused, rotated key, reset, name conflict, invalid IDs, turned off; Workstation device creation, match by name / fixed IP, DHCP address moving; change detection (software, local admin, USB history, firewall, ports without the dynamic range, failed section ≠ removed), alert signals, stale machine; WEF event parsing (4688 suspicious, 4732 by SID, 6416, 1116, MSI) stored once; default rules; deployment kit contents; script parses in Windows PowerShell 5.1. 20 simulated machines through the API; UI pages screenshotted without console errors |
| EP-04 | PASS / PENDING PILOT | File list (script 1.1) on a real Windows 11 PC, 2026-11-26: 56 files from Desktop, Downloads, Documents, Startup and hosts in 18 s; SHA-256 equal to `Get-FileHash`; hash cache reused on the second run; two real reports accepted; settings returned by the server stored by the script; a 2.0.2 endpoints.db upgraded on start (file_count added); fleet search by extension. `EndpointInventoryTests` (28): file diff (new program, ordinary file, modified, deleted, hosts, silent hash refresh, baseline, cap), storage and search by text/extension/hash/size, failed collection keeps the stored list, delete removes files, 2.0.2 database upgrade. Domain machines as SYSTEM via GPO not run here |
| EP-05 | PASS / PENDING PILOT | File quarantine (script 1.2, opt-in) end-to-end on a real Windows PC, 2026-11-27: enabled remediation, queued a quarantine on a real test file via the API, ran the script — the file was moved to the quarantine folder with a metadata sidecar (content intact), the result was reported back and the action went pending → sent → done. Off-by-default verified (action not handed out until enabled); script refuses paths outside the user folders and system files. Found and fixed a serialization bug: Windows PowerShell 5.1 emitted `actionResults` with a `value`/`Count` wrapper so the server never recorded results — fixed by rebuilding the results as plain hashtables (regression test `Action_results_on_the_wire_deserialize_into_the_report`). `EndpointInventoryTests`: hand-out only when enabled, confirm on next report, cancel pending vs sent, delete removes actions. Quarantine as SYSTEM via GPO, and restore, not run here |
| EP-03 | PENDING PILOT | Windows Event Forwarding from domain workstations (subscription, audit policies, delivery into ForwardedEvents) |
| SW-51 | PASS (unit) / PENDING PILOT | Device name per MAC: HIT SIEM device by IP, LLDP chassis, DNS (`QaSwitchCliTests.Device_name_*`, `Device_names_come_from_dns_*`); real DNS/PTR records not run here |

## 2.5 Servers

| ID | Result | Evidence |
|---|---|---|
| SRV-01, SRV-02 | PASS (sim/parsers) / PENDING PILOT | `Phase2ParserTests`, simulator data on the server page |
| SRV-03 | PASS (samples) / PENDING PILOT | `Wp6HardwareTests` GPU parsers (WMI, nvidia-smi, lspci) |
| SRV-04 | PASS (samples) / PENDING PILOT | `Wp6HardwareTests` Redfish HPE iLO 5 / Dell iDRAC 9 samples, SNMP fallback |
| SRV-05 | PASS | PLT-01: unreachable WinRM "RPC server is unavailable", missing DC "firewall rule may be blocked", polling of others unaffected (FLT-03) |

## 2.6 VMware

| ID | Result | Evidence |
|---|---|---|
| VMW-01 | PASS | 4 hosts, 40 VMs, 3 datastores |
| VMW-02 | PASS (sim) / PENDING PILOT | `Phase3VmwareTests` (pinning, events stored) |
| VMW-03 | PASS | listener that accepts and never answers: connection test "vCenter did not answer in time" after 15 s, API responsive; as a polled device the "vCenter/ESXi API not reachable" alert fired within 7 min (rule 180 s), device Warning; 0 overruns elsewhere |

## 2.7 Domain controllers

| ID | Result | Evidence |
|---|---|---|
| DC-01 | PASS | 26 catalog IDs; each `eventIds=` filter returned only that ID |
| DC-02 | PASS (samples) / PENDING PILOT | `Wp1DcSecurityTests`, `Phase4DcTests`: 26 sample events, all fields; samples to be replaced by real `wevtutil` exports |
| DC-03 | PASS (sim) | after `taskkill /F` mid-stream and restart: 0 duplicate (DeviceId, RecordId) among 1,079 → 1,245 events |
| DC-04 | PASS | soak: 4,000 events/min for 4 h (4× the requirement), ingest queue 0, 0 dropped |
| DC-05 | PASS | `Wp2DcRuleTests` (every rule fires and does not fire falsely) |
| DC-06 | PASS | `Wp3DcHealthTests` |
| DC-07 | PASS | Event-log connection test to an unreachable address: clear error after 21 s, no crash |

## 2.8 Alerts & notifications

| ID | Result | Evidence |
|---|---|---|
| ALR-01…ALR-06 | PASS (6/6) | black-box; ALR-06 = BUG-002 regression |
| ALR-10…ALR-19 | PASS (9 tests) | `QaAlertLifecycleTests` — real AlertManager + database + manual clock; stable over 3 runs |
| ALR-20…ALR-24 | PASS (10 tests) | `QaNotificationTests` — fake SMTP relay with AUTH, digest, retry (BUG-001), syslog UDP/TCP, script (BUG-003) |
| ALR-25 | **NOT RUN** | the Event Log source is registered by the installer (HKLM, admin); not elevated here |
| ALR-30 | PASS (2 sessions) / **NOT RUN** (reconnect) | `LiveUpdatesIntegrationTests.A_new_alert_reaches_two_browser_sessions`; network-blip reconnect needs a browser |

## 2.9 Dashboard, reports, NOC, backup

| ID | Result | Evidence |
|---|---|---|
| DSH-01 | PASS | overview totals = device list |
| DSH-02 | PASS | 42 endpoints, max 41 ms, avg 12 ms (full simulator data) |
| UI-01 | **NOT RUN** | the in-app browser refuses the self-signed console certificate; no trusted certificate on this PC. vitest 11/11; check-offline pass |
| RPT-01 | PASS | 14 files (7 × PDF/CSV), PDFs start with `%PDF-` |
| RPT-02 | PASS | empty range 200, reversed 400, 26-year range 400 (366-day limit) |
| RPT-03 | PASS | schedule "run now" saved a file; e-mail delivery uses the SMTP channel tested in ALR-20 |
| NOC-01 | PASS | `Wp9NocTests`, SEC-07, SEC-32 (kiosk) |
| BAK-01…BAK-03 | PASS (3/3) | zip with 3 databases, no plain secret; corrupt and truncated zips → 400, nothing scheduled |
| BAK-04 | PASS | `--restore` into a new folder: exit 0, previous files kept in `before-restore-…`, restored folder `--self-test` exit 0; rules 61/61, credentials 17/17, users 13/13, settings 12/12 equal to the backup |
| BAK-05 | PENDING PILOT | needs a second server (DPAPI is per machine); portable export unit-tested in `Wp8BackupTests` |

## 2.10 Pilot tools

| ID | Result | Evidence |
|---|---|---|
| PLT-01 | PASS (after BUG-007) | first run: SMTP unresolvable host lacked the host name; final run on the release exe: ping/SNMP/SSH/WinRM/vCenter/SMTP/LDAP/receivers all give a clear message |
| PLT-02 | PASS | 8 files in the bundle; 0 hits for 8 test secrets |

## 2.11 Reliability, performance & soak

| ID | Result | Evidence |
|---|---|---|
| REL-01 (soak 1, 237 min) | **FAIL** (BUG-006) | 1 overrun in ≈ 72,000 polls; otherwise 0 dropped samples/alerts/messages, queue 0, CPU 2.5 % of one core, working set 307 → 342 MB, handles 915 → 1,065, DB growth 2.8 GB/day at 4,000 DC events/min |
| REL-01 (soak 2, final build, 244 min) | **PASS** | 0 overruns in 74,860 polls, 0 dropped samples/alerts/messages, CPU 2.4 % of one core, working set hourly average 293 → 315 → 327 → 327 MB, handles 887 → 995, write-queue peaks drained (RELEASE_REPORT §5a) |
| FLT-01 | PASS | `taskkill /F` during collection; `PRAGMA quick_check` ok on all 3 DBs; restart reloaded 37 open alerts and 6,332 counter states; polling resumed, 0 overruns |
| FLT-02 | PASS | 3 DBs exclusively locked 45 s: reads OK, writes logged errors after 30 s busy timeout, ~35 polls counted failed, 0 overruns/drops; no error after release; integrity ok |
| FLT-03 | PASS | see VMW-03 |
| FLT-04 | PASS | see DC-07 |
| FLT-05 | **NOT RUN** | filling the system disk of the build PC is not acceptable; self-check exists (`SelfMonitorService`) |
| FLT-06 | PASS | part of REL-01 profile (5 % slow, 2 % timeouts) |
| REL-20, REL-21 | PASS | `QaRetentionTests`: data at 1/30/400/1,200 days; only expired data removed, open alerts kept, history cascaded, sessions purged, idempotent; 30-day and 400-day graphs still served |
| REL-22 | PASS | DB timestamps UTC (entities), PKT in mails (`ALR-20` asserts " PKT") and UI (`LocalTime`); receive time used for syslog with wrong device clock (SW-30 sends a device timestamp hours off); day shards `MetricStoreTests.TablesInRange_SpansDays` |

## 2.12 Air gap

| ID | Result | Evidence |
|---|---|---|
| AIR-01 | PASS (TCP) | 60-min sampler of both running instances: 0 distinct non-loopback TCP endpoints. DNS/CRL/OCSP attempts cannot be attributed per process without admin → AIR-04 |
| AIR-02 | PASS | `check-offline.mjs` pass; source scan finds only XML namespace identifiers (w3.org, schemas.microsoft.com, xmlsoap.org — never fetched) |
| AIR-03 | PASS (after BUG-008) | first run failed (`MSB1001`). Final: clean `git worktree` of `2afc75e`, only `offline` linked, empty `NUGET_PACKAGES`, HTTP(S) to a dead proxy (loopback exempt for the tests): `npm ci --offline`, UI build + offline check, 304/304 tests, single-file exe 56.3 MB, installer 51.5 MB, exit 0 |
| AIR-04 | **NOT RUN** / PENDING PILOT | needs an isolated VM with firewall logging (admin) |

## 2.13 Documentation

| ID | Result | Evidence |
|---|---|---|
| DOC-01 | PARTIAL | reviewed against code and installer script; one error fixed (moving to another server: portable backup). Step-by-step execution needs the installer (INS-01) |
| DOC-02 | PARTIAL | admin, backup, DC guides and pilot checklist reviewed; consistent; not executed on real devices |
