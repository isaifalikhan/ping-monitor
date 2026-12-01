# HIT SIEM — bug list (release QA 2.0.0, 2026-11-22; updated 2026-11-29 for 2.0.4)

Severity: **Critical** crash, data loss, security hole, install/upgrade fails, collection stops · **High** feature does
not work, wrong/missed alerts, wrong data · **Medium** works with errors or a bad workaround, UI problem that blocks a
task · **Low** cosmetic, wording, minor.

Every fix: regression test → full build (0 warnings / 0 errors) → full test suite → re-run of the affected manual or
black-box test → commit.

| ID | Severity | Title | Status | Regression test |
|---|---|---|---|---|
| BUG-001 | Medium | SMTP / syslog notification lost when the relay is briefly unavailable | Fixed | `QaNotificationTests.Dispatcher_retries_when_the_relay_is_briefly_unavailable` |
| BUG-002 | Medium | E-mail address without a domain accepted; the whole mail then fails for all recipients | Fixed | `QaNotificationTests.Smtp_sends_through_a_relay…`, `Smtp_configuration_errors_are_clear`; black-box `ALR-06` |
| BUG-003 | Medium | Notification script that does not read stdin reported as failed ("The pipe is being closed"), exit code lost | Fixed | `QaNotificationTests.Script_failures_and_timeouts_are_reported_and_names_are_validated` |
| BUG-004 | Low | SNMP connection test shows raw socket text for a closed UDP 161 | Fixed | `QaRegressionTests.Snmp_to_a_closed_udp_port_explains_that_the_agent_is_not_running` |
| BUG-005 | Low | Misleading log "Open alert already exists" when the device was deleted meanwhile | Fixed | `QaAlertLifecycleTests.Signals_for_a_device_deleted_meanwhile_are_dropped_and_the_engine_keeps_working` |
| BUG-006 | Medium | One poll overrun in 72,000 polls during the 2× soak; root cause not determined | **Open** (diagnostics added; not reproduced in soak 2) | soak 2: 0 overruns in 74,860 polls (TEST_RESULTS REL-01) |
| BUG-007 | Low | SMTP connection errors do not name the server or the cause ("No such host is known.") | Fixed | `QaNotificationTests.Smtp_connection_failures_name_the_server_and_the_cause`; black-box `PLT-01` |
| BUG-008 | High | `build.ps1 -Offline` fails at the test step (`dotnet test` has no `--source`) | Fixed | offline build re-run with empty NuGet cache and network blocked (TEST_RESULTS AIR-03) |
| BUG-009 | **Critical** | Reinstall/upgrade leaves every existing data file with an empty ACL; the service cannot start (found by the first real install, after rc1) | Fixed in rc2 (`7b6b9d8`); **verified** on the owner's PC | `QaInstallerAclTests` (3 tests) |
| BUG-010 | Low | Alert engine counted signals as processed before the resulting alerts were saved; alert tests failed intermittently under load (stopped the rc build twice) | Fixed (`AlertManager`) | `QaAlertLifecycleTests.Processed_signal_count_never_runs_ahead_of_the_stored_alerts` (fails reliably without the fix) |
| BUG-011 | High | Backups leave out `endpoints.db`; after a restore or server move every PC is refused and endpoint data is gone (2.0.2–2.0.4) | Fixed in 2.0.5 (`2168cc5`) | `Wp8BackupTests.Backup_and_restore_include_the_endpoint_database_so_enrolled_pcs_keep_reporting` (fails without the fix), `Restoring_a_backup_without_endpoints_keeps_the_current_endpoint_database`, `Enrollment_key_from_another_server_is_replaced_and_enrolled_pcs_keep_their_tokens`; black-box `BAK-06` |
| BUG-012 | High | Quarantine and file list follow a junction in a user folder: system files listed as downloads and movable as SYSTEM (script 1.1–1.2) | Fixed in 2.0.5 (script 1.3.0) | `EndpointInventoryTests.Quarantine_in_the_script_refuses_files_reached_through_a_junction` (real junctions; fails with script 1.2) |
| BUG-013 | Medium | PC report route reads, decompresses and parses the body before checking the key or token | Fixed in 2.0.5 | `EndpointInventoryTests.Preflight_refuses_unknown_clients_from_the_headers_with_the_same_rules_as_ingest`; black-box `EP-01` |

Totals: found 13 (Critical 1, High 3, Medium 5, Low 4) · fixed 12 · **open 1 Medium (BUG-006)**. BUG-011, BUG-012 and BUG-013
are fixed in 2.0.5.
BUG-009 was found after the QA run, by the first real installation; its fix is in `2.0.0-rc2` and was verified by
reinstalling rc2 over the damaged folder. BUG-011 was found on 2026-11-29 while preparing the 2.0.4 release report.

---

## BUG-001 — Notification lost when the SMTP relay or SIEM is briefly unavailable (Medium)

- **Steps:** enable SMTP notifications; stop the relay (or restart it) while an alert is raised; start it again.
- **Expected:** the notification is delivered once the relay answers again (a restart takes seconds).
- **Actual:** one attempt only; the e-mail (and a TCP syslog forward) was dropped and only counted as *Failed*.
- **Fix:** `NotificationDispatcher` retries SMTP and syslog deliveries after transient errors (socket/IO/timeout,
  SMTP 4xx) after 10 s and 60 s; configuration errors (no host, bad address) are not retried.
- **Regression test:** `Dispatcher_retries_when_the_relay_is_briefly_unavailable` (relay comes up after the first
  attempt; exactly one mail arrives, status *Sent = 1*).

## BUG-002 — Recipient or sender without a domain accepted (Medium)

- **Steps:** *Settings → Notifications*: recipients `noc@corp.local; noc` (typo), save, trigger a Critical alert.
- **Expected:** saving is refused with a clear message; valid recipients still get mail.
- **Actual:** MimeKit parses `noc` as an address; it was saved, the relay rejected `RCPT TO:<noc>`, and the whole
  message failed — nobody received the alert.
- **Fix:** `SmtpChannel.Parse` requires `local@domain`; the settings API validates sender and recipients
  (`MailSender.ValidAddress` / `ValidRecipients`).
- **Regression tests:** unit tests above; black-box `ALR-06` (API returns 400 for `noc` and for sender `netwatch`).

## BUG-003 — Script action fails when the script does not read standard input (Medium)

- **Steps:** notification script `notify.cmd` that only uses the `NETWATCH_*` environment variables and exits
  (e.g. `exit /b 3` or `exit /b 0`).
- **Expected:** success for exit 0; for exit 3 the error "Script exited with code 3: …".
- **Actual:** `IOException: The pipe is being closed` while writing the JSON to stdin — reported as a failure
  even for a successful script, exit code lost.
- **Fix:** stdout/stderr readers start before the stdin write; an `IOException` on stdin is ignored and the exit code
  decides.
- **Regression test:** `Script_failures_and_timeouts_are_reported_and_names_are_validated`.

## BUG-004 — SNMP connection test: unclear message for a closed UDP 161 (Low)

- **Steps:** *Pilot tools → SNMP* against a host without an SNMP agent (ICMP port unreachable).
- **Expected:** "UDP 161 is closed … the SNMP agent is not running or not enabled".
- **Actual:** "An existing connection was forcibly closed by the remote host."
- **Fix:** `ConnectionTestService.SnmpHint` maps connection-reset/refused to the explanation.
- **Regression test:** `Snmp_to_a_closed_udp_port_explains_that_the_agent_is_not_running` (real closed port).

## BUG-005 — Misleading log when an alert cannot be stored (Low)

- **Steps:** delete a device while its alert signals are queued.
- **Expected:** signal dropped, the log says why.
- **Actual:** behaviour correct, but the log said "Open alert already exists".
- **Fix:** log text names both causes (open alert exists, or device deleted).
- **Regression test:** `Signals_for_a_device_deleted_meanwhile_are_dropped_and_the_engine_keeps_working`
  (also proves the engine keeps working).

## BUG-006 — Single poll overrun during the 2× soak (Medium, open)

- **Steps:** simulator `NETWATCH_SIM_SCALE=2`, 4,000 DC events/min, 5 % slow and 2 % timeout devices, 4 h.
- **Expected:** 0 overruns.
- **Actual:** 1 overrun at minute 130 (of ≈ 72,000 polls). The decaying maximum poll duration stayed ≈ 5 s and no poll
  reached the 55 s poll timeout (no timeout warnings), so the device was most likely still *queued* or in result
  processing (database write) when it was due again. Impact: one skipped poll of one device (one missing sample).
- **Action taken:** `PollScheduler` now records when each poll was queued and started and logs at every overrun the
  device, stage (queued/running) and times. The final soak runs with this build.
- **Why not fixed:** the root cause is not proven; changing scheduling without it would be guesswork.
- **Soak 2 (final build, 244 min, same profile):** 0 overruns in 74,860 polls, no "Poll overrun" log line, so the
  new diagnostics never fired. Total across both soaks: 1 overrun in ≈ 147,000 polls.
- **Status:** open (not reproduced, cause unproven) → blocks GO (gate requires 0 open Medium). Closing it needs the
  one-week pilot run with 0 overruns, or a captured "Poll overrun" log line to fix against.

## BUG-007 — SMTP connect errors without the server name (Low)

- **Steps:** SMTP host `relay.corp.local` that DNS does not know; *Pilot tools → SMTP*.
- **Expected:** "The SMTP server name 'relay.corp.local' cannot be resolved (DNS) …".
- **Actual:** "No such host is known."
- **Fix:** `SmtpChannel.ConnectError` (DNS, refused, unreachable) wrapped in an `IOException` (still retried).
- **Regression test:** `Smtp_connection_failures_name_the_server_and_the_cause`; black-box `PLT-01`.

## BUG-008 — Offline build fails (High)

- **Steps:** `.\build.ps1 -PrepareOffline` on a connected PC, then `.\build.ps1 -Offline`.
- **Expected:** UI, tests, single-file exe and installer are built from the offline kit.
- **Actual:** `MSBUILD : error MSB1001: Unknown switch` — the script passes `--source <kit>` to `dotnet test`, which
  does not accept it. The air-gapped build could not be completed (the online build was not affected).
- **Fix:** restore from the kit with `dotnet restore --source`, then `dotnet test --no-restore`.
- **Regression test:** the offline build itself, run with an empty `NUGET_PACKAGES` folder (only the kit can be
  used) and HTTP(S) forced to a dead proxy (`127.0.0.1:9`); see TEST_RESULTS AIR-03.

## BUG-009 — Reinstall/upgrade makes the data files unreadable; service cannot start (Critical)

- **Found:** 2026-11-22, first installation of `NetWatch-Setup-2.0.0.exe` (rc1) on the owner's Windows 11 PC, where
  `C:\ProgramData\NetWatch` already existed from an installation on 2026-11-20. Release QA missed it because the
  installer tests (INS-01…06) were NOT RUN (no administrator rights, no Windows Server 2022 VM).
- **Steps:** install NetWatch and let the service start once (it creates settings, databases and the certificate);
  run the installer again (reinstall, or any upgrade including 1.2.0 → 2.0.0).
- **Expected:** service running; data kept, readable by SYSTEM and Administrators only.
- **Actual:** service *Stopped*. Application log: ".NET Runtime — System.UnauthorizedAccessException: Access to the
  path 'C:\ProgramData\NetWatch\appsettings.json' is denied", then the Service Control Manager timeout. `icacls` on the
  file lists **no entries at all**. The installer's last page still said "the service is running".
- **Cause:** `SecureDataFolder` ran `icacls <dir> /inheritance:r /grant:r *S-1-5-18:(OI)(CI)F *S-1-5-32-544:(OI)(CI)F /T`.
  With /T the command is applied to every file as well; on files the (OI)(CI) inheritance flags are invalid, so the
  grant is dropped after /inheritance:r has already removed the inherited entries — every existing file ends with an
  empty ACL, while folders keep theirs. A first install is unaffected because the folder is still empty at that point.
  Reproduced on a test folder with the exact command.
- **Fix (`7b6b9d8`):** three steps — `/setowner` Administrators `/T`; the grant on the folder only (no /T); then
  `<dir>\* /reset /T`, so every file and subfolder inherits the folder ACL. This also repairs folders damaged by rc1.
  The installer now checks the result of `net start` and, if the service did not start, says so and where to look.
  The service catches an unreadable data folder and reports it on stderr and in the Application event log (source
  NetWatch, ID 1000) with the repair command and exit code 6, instead of an unlogged crash. Troubleshooting guide: new
  section "Service does not start".
- **Regression tests:** `QaInstallerAclTests` — runs the exact icacls arguments read from `netwatch.iss` on a folder
  with existing files and checks SYSTEM and Administrators full control on every entry and no Users/Everyone entry;
  reproduces the rc1 damage (empty ACL) and checks the repair; checks the service's exit code 6 and message.
- **Verified 2026-11-22 12:32:** rc2 installed over the damaged folder on the owner's PC (Windows 11): installer
  reported the service running; `Get-Service NetWatch` Running; event "Service started successfully"; no .NET Runtime
  error since; dashboard `https://localhost:8443/` HTTP 200 and sign-in worked; data folder from 2026-11-20 kept.
  Still open: INS-01…06 on Windows Server 2022 (gate 5).

## BUG-010 — Processed-signal counter ran ahead of the database (Low)

- **Found:** 2026-11-22, the offline installer build stopped on a failing test
  (`Threshold_fires_only_after_duration…`, earlier `Open_alerts_survive_an_engine_restart…`), each passing when re-run.
- **Cause:** `AlertManager` added a batch to `ProcessedSignals` before persisting the alerts it raised or resolved. Tests
  (and the System status page) took "processed" as "stored"; under load the database write came later.
  No alert was lost or wrong — they were stored milliseconds later.
- **Fix:** the batch is counted at the end of the engine round (after persisting and the periodic checks), in a
  `finally` so a failed round still counts.
- **Regression test:** `Processed_signal_count_never_runs_ahead_of_the_stored_alerts` — waits only on the counter and
  checks the database, 25 raise/resolve rounds; fails on the first round without the fix. Alert tests 5× and the full
  suite 2× green afterwards.

## BUG-011 — Backups leave out the endpoint database (High, fixed in the source)

- **Found:** 2026-11-29, preparing the 2.0.4 release report. Affects 2.0.2, 2.0.3 and 2.0.4 (endpoint inventory).
- **Steps:**
  1. Simulator (`--simulate`) with endpoints reporting.
  2. Settings → Backup → *Backup now*.
  3. Download the zip and list its entries.
- **Expected:** the backup contains every database, including `data/endpoints.db`.
- **Actual:** 2.0.4 backup `netwatch-backup-20261129-234124-manual.zip` holds `appsettings.json`, `manifest.json`,
  the certificate files, `data/events.db`, `data/metrics.db` and `data/netwatch.db`. It has **no `endpoints.db`**,
  although the running instance had 20 endpoints and `data/endpoints.db` existed. `BackupService` snapshots only
  `ConfigDb`, `EventsDb` and `MetricsDb`, and the restore list (`Allowed`, the `netwatch.db / events.db /
  metrics.db` loop) has no entry for it either.
- **Impact** (the PC side is from reading the code, not run):
  - After a restore on a new server, or after `endpoints.db` is lost, all endpoint data is gone: inventories, file
    lists, change history, quarantine actions and the enrollment key.
  - Every PC keeps sending its saved machine token. `EndpointIngestService` finds no machine and asks for the
    enrollment key, which the script never sends while it holds a token (`HitSiemInventory.ps1`: key only when no
    token). So each PC is refused with HTTP 401 on every run.
  - Endpoints → *Reset enrollment* cannot help, because the server has no row for the machine. The token must be
    deleted on every PC (`HKLM\SOFTWARE\HIT SIEM\Endpoint`, value `Token`), and a new kit is needed because the
    enrollment key is new.
  - Monitoring of switches, servers, VMware and DCs is not affected.
- **Severity:** High: the endpoint feature stops working after a restore and the product offers no fix. It could be
  rated Critical as data loss, since the backups silently miss data.
- **Fix (2026-11-29):**
  - `BackupService` snapshots `endpoints.db` with `VACUUM INTO` like the other databases (skipped when no PC ever
    reported).
  - Restore accepts and restores it; a backup without it (published 2.0.2–2.0.4 installers, 2.0.0) leaves the
    current file in place.
  - `NetWatchPaths.EndpointsDb` names the file in one place.
  - `EndpointStore.EnrollmentKey()` replaces a key it cannot decrypt (DPAPI from another server) instead of
    failing, so kits can be downloaded and enrolled PCs keep reporting with their tokens.
  - Not changed: the script still sends only its token once it has one. A PC whose token the server does not know
    still needs its `Token` value deleted. That only happens now if `endpoints.db` itself is lost without a
    backup.
- **Regression tests** (`Wp8BackupTests`):
  - `Backup_and_restore_include_the_endpoint_database_so_enrolled_pcs_keep_reporting`: the backup contains it; after
    losing the file and restoring, the PC’s token matches again and the enrollment key is the same. It fails
    without the fix (“Assert.NotNull() Failure”).
  - `Restoring_a_backup_without_endpoints_keeps_the_current_endpoint_database`.
  - `Enrollment_key_from_another_server_is_replaced_and_enrolled_pcs_keep_their_tokens`.
- **Verified:**
  - Full build 0 warnings; xUnit 394/394.
  - On the simulator, the backup `netwatch-backup-20261129-235606-manual.zip` contains `data/endpoints.db`.
  - Deleted `endpoints.db`, then ran `NetWatch.Service --restore <zip>`, then restarted: 20 of 20 PCs listed and
    enrolled, the same enrollment-key fingerprint, and file search working.
- **Status:** fixed in the source; the published 2.0.2–2.0.4 installers still have the bug, so a new installer
  build is needed. Moving to a new server also needs a new deployment kit for the PCs when the certificate or
  server address changes (they pin both); see backup-restore-guide.md.

## BUG-012 — Quarantine and file list follow a junction in a user folder (High, fixed in 2.0.5)

- **Found:** 2026-11-30, security review of the 2.0.4 quarantine path. Affects script 1.1–1.2 (2.0.3–2.0.4).
- **Steps** (no admin rights needed on the PC):
  1. A user replaces their own `Downloads` with a junction to a system folder, or puts a junction inside it
     (`mklink /J`).
  2. Wait for the next inventory.
  3. An admin quarantines one of the listed files.
- **Expected:** files behind a junction are neither listed nor moved.
- **Actual:**
  - The file walk skipped junctions inside a folder but not the roots themselves, so system files were listed as the
    user’s Downloads. They raised *Program or script file in user folders* alerts and could be chosen for quarantine.
  - `Invoke-HitSiemQuarantine` checked only that the file itself is not a reparse point and that its path text
    starts with an allowed folder. A path through a junction passed, and the script, running as SYSTEM, moved the
    file behind it.
  - Reproduced with real junctions: the old script answered `True|Moved to …` for a file reached through a junction
    inside Downloads.
- **Impact:** a user can plant system files as suspicious downloads; an admin who quarantines one moves a system
  file as SYSTEM (machine damaged). Quarantine is off by default and admin-only, which limits it. Rated High because
  the feature exists to protect the PC.
- **Fix (script 1.3.0, 2.0.5):** `Test-HitSiemReparseInPath` checks the path and every folder above it. A file root
  under a junction is not listed, and quarantine refuses a file whose path contains a junction or link (“Refused: a
  folder in the path is a junction or link”).
- **Remaining risk:** a user could swap a folder for a junction in the milliseconds between the check and the move.
  That needs the admin to quarantine that user’s file at that moment; accepted and documented.
- **Regression test:** `EndpointInventoryTests.Quarantine_in_the_script_refuses_files_reached_through_a_junction`.
  It loads the two functions from the shipped script into Windows PowerShell and uses two real junctions (one
  inside Downloads, one that is Downloads). A normal file is still moved. The test fails with script 1.2.
- **Deploy:** copy the new `HitSiemInventory.ps1` (1.3.0) to NETLOGON.

## BUG-013 — PC report route reads the body before checking the key or token (Medium, fixed in 2.0.5)

- **Found:** 2026-11-30, security review of `POST /api/endpoints/report` (anonymous by design).
- **Actual:** the handler read up to 8 MB, decompressed up to 64 MB and parsed the JSON before
  `EndpointIngestService` checked the enrollment key or machine token. Any host on the network could make the
  server do that work without credentials, held back only by the 6-requests-per-minute-per-IP limit.
- **Fix:** `EndpointIngestService.Preflight` checks the headers with the same rules as the ingest: inventory on,
  machine-ID format, the machine’s token if it is enrolled, else the enrollment key. The route refuses before
  touching the body (401/400/403).
- **Regression tests:**
  - `EndpointInventoryTests.Preflight_refuses_unknown_clients_from_the_headers_with_the_same_rules_as_ingest`;
  - black-box `EP-01`: a 7 MB body with a wrong key is refused at once.

## Not bugs (investigated)

| Observation | Why it is correct |
|---|---|
| WinRM/DCOM connection test to `127.0.0.1` succeeds with wrong credentials | Windows ignores alternate credentials for local WMI connections; remote targets are authenticated |
| Hourly metric data older than 730 days still present | Retention drops whole shard periods (day / month / year), documented in the admin guide |
| Hung vCenter shows the device *Up* for the first minutes | Device status is ICMP; the "vCenter/ESXi API not reachable" rule has a 180 s duration and fired as designed |
| Report for a 26-year range refused (400) | Report period is limited to 366 days by design |
| Poll interval below 15 s accepted | It is clamped to 15 s (checked: stored value ≥ 15) |
| Endpoint process search with one character returns 400 (2.0.4) | A search needs at least 2 characters by design |
| No device names next to MAC addresses in the simulator (2.0.4) | The simulated PCs are not monitored devices and the simulator’s DNS has no answers; the name order is unit-tested. To confirm in the pilot (SW-33) |
