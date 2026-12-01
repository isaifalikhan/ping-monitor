# Pilot test checklist

Work through this list on the real network after installing HIT SIEM 2.0.5 (formerly NetWatch). Tick each line, note anything that
fails, and bring out a **diagnostic bundle** (*Settings → Pilot tools*) for every open point.

## A. Installation

- [ ] `HIT-SIEM-Setup-2.0.5.exe` installs; service *HIT SIEM* (service name `NetWatch`) is Running; console opens on https://\<server\>:8443
- [ ] Initial admin password from `C:\ProgramData\NetWatch\initial-admin-password.txt` works; password changed
- [ ] Internal-CA certificate imported (*Settings → System status → HTTPS certificate*), no browser warning after restart
- [ ] Firewall rules present: TCP 8443, UDP 162, UDP/TCP 514
- [ ] Upgrade test: install over 1.2.0 on a copy of production data → devices, history, users kept
- [ ] Uninstall keep-data → data folder still present; re-install picks it up
- [ ] Uninstall delete-data (on a test machine) → `C:\ProgramData\NetWatch` removed

## B. Switches (per vendor: Cisco, HP/Aruba ProCurve, ArubaOS-CX, Juniper)

- [ ] Pilot tools → SNMP test passes (v3 authPriv where possible) and lists interfaces
- [ ] Device added; interfaces, traffic and utilization appear after two polls
- [ ] CPU, memory, temperature, fans and PSU shown — **ArubaOS-CX: compare with the bundle's walk of 1.3.6.1.4.1.47196.4.1.1.3.11 and correct `snmp-profiles.json` if needed**
- [ ] Duplex shown in the port grid; an important port set to half duplex alerts
- [ ] Expected speed set on an uplink; forcing it to 1G alerts
- [ ] Unplug/replug a port 4 times in 10 minutes → *Port flapping*
- [ ] LLDP/CDP neighbours appear (Topology → Discovered links); suggestions make sense
- [ ] Trap test (e.g. link down) and syslog received (Pilot tools → Syslog/traps received)

### B2. MAC tables and static MACs (2.0.2+; TP-Link Omada and Juniper first, then the other vendors)

- [ ] TP-Link: CPU and memory on the device page match the switch’s own web UI / CLI (SW-28)
- [ ] *MAC addresses* tab lists the PCs behind known access ports with the right VLAN; uplinks hold the rest;
  IP addresses shown on routed switches — **especially the Omada switch whose tab was empty before the port-position
  fix** (SW-29)
- [ ] A configured static MAC on the switch shows as *Static* (SW-29)
- [ ] *Switches → Find a MAC or IP address* finds a known PC by MAC (two notations) and by IP; the access port is
  first and marked *connected here* (SW-30)
- [ ] Port details open from a port tile and show status, speed vs expected, duplex, traffic and the MACs (SW-31)
- [ ] Connected device names appear (monitored device, LLDP or DNS name) (SW-33)
- [ ] **Static MAC on a test port** (TP-Link and Juniper): give the switch an *SSH credential (CLI)*; add a static
  MAC from the port details; confirm with `show mac address-table static` / `show ethernet-switching table` and
  after a switch reboot (configuration saved); remove it again; *Audit* shows both attempts; no password in the
  service log (SW-32)

## C. Servers

- [ ] Windows: Pilot tools → WinRM/WMI passes; disks, services, patches, event log errors appear
- [ ] Linux: SSH test passes; disks and services appear; host key pinned
- [ ] GPU servers: GPU panel shows utilization and memory; NVIDIA temperature/power via `nvidia-smi` (WinRM remote shell needs *Remote Management Users*)
- [ ] iLO / iDRAC: Redfish test passes with a read-only account; hardware panel lists fans, PSUs, temperatures, drives; pull a PSU cable → alert
- [ ] Server without Redfish account: SNMP fallback reports the overall health

## D. VMware

- [ ] vCenter test passes (Read-only role at the root); hosts, VMs, datastores, snapshots listed
- [ ] A test snapshot older than 7 days (or >50 GB) alerts; vCenter events are listed on the VMware page

## E. Domain controllers

- [ ] Audit policy GPO applied (dc-guide.md §2); Security log ≥ 1 GB
- [ ] Pilot tools → Remote Event Log test passes for every DC (or WEF configured)
- [ ] 5 wrong passwords for a test account → *Failed logons for one account*; lockout → *Account locked out*
- [ ] Add a test account to Domain Admins (and remove it) → Critical alert, Group changes tab
- [ ] Replication matrix green; clock skew < 30 s; services and ports green
- [ ] **Export real sample events** for the parser tests: `wevtutil qe Security /q:"*[System[EventID=4625]]" /c:1 /f:xml` (repeat per event ID) and bring them out

## E2. Endpoints — Windows PCs (2.0.2+)

- [ ] *Endpoints → Deployment*: download the kit; copy `HitSiemInventory.ps1` (1.4.0) and `hitsiem-endpoint.json`
  to NETLOGON; GPO scheduled task on a **test OU** (Windows 10 and 11, PowerShell 5.1) as described in the kit
- [ ] Each test PC reports within 30 minutes; becomes a *Workstation* device; tabs (processes, services, software,
  updates, network, users, USB, startup) match the PC (EP-01, EP-03)
- [ ] Install a program, add a local admin, plug in a USB stick → changes listed and the matching alerts raised
  (EP-04, EP-06)
- [ ] File list covers Desktop, Downloads, Documents (and OneDrive) of each user; copy a `.exe` into Downloads →
  *Program or script file in user folders*; edit the hosts file → *Hosts file changed* (EP-09, EP-10)
- [ ] File search by name and by SHA-256 finds the file on the right PC (EP-11)
- [ ] **Extra folders** (EP-13): add `D:\` (or another local data folder) under *Extra folders to list on every PC*;
  after the next run its `.exe`, `.ps1` and `.zip` files show as folder *Other* and no alert is raised for them;
  then copy a new `.exe` there → *Program or script file in user folders*; a `.docx` there is not listed; a mapped
  network drive entered as a folder is refused in the machine's collection errors; there is no *Quarantine* button
  on these files; note the run time on the machine page before and after
- [ ] WEF subscription from the kit: an encoded PowerShell command, an EICAR test file and a new service each
  arrive and alert (EP-07)
- [ ] **Quarantine** (EP-12): turn on *Allow file quarantine actions*; quarantine the test `.exe`; at the next
  check-in it moves to the quarantine folder and the action shows *done*; a junction to `C:\Windows` placed in
  Downloads is **not** listed and cannot be quarantined (BUG-012); cancel a pending action; turn the setting off again
- [ ] A PC behind a NAT/proxy with others: reports are not refused with 429 (6 per minute per source address)
- [ ] Backup now → the zip contains `data/endpoints.db` (BUG-011)

## F. Alerts, notifications, reports, backup

- [ ] SMTP test mail arrives; a Critical alert is e-mailed
- [ ] Syslog/Event Log forwarding reaches the SIEM (if used)
- [ ] Each report generates as PDF and CSV; a daily schedule saves and e-mails
- [ ] Backup now works; portable backup restored on a test server with its password; console restore restarts the service
- [ ] NOC display link on the wall screen; stays signed in overnight; revoke signs it out

## G. Load and stability (first week)

- [ ] *Settings → System status*: no overruns, no dropped samples, poll durations stable
- [ ] Self-checks green; database growth roughly as expected (security-review.md, performance)

## H. Items not executed in release QA (must pass before production — see docs/qa/RELEASE_REPORT_2.0.5.md)

- [ ] **Installer on Windows Server 2022** (clean VM): service *NetWatch* Running, *Automatic (Delayed Start)*, recovery = restart; `Get-NetFirewallRule -DisplayName "NetWatch*"` shows 4 rules; `icacls C:\ProgramData\NetWatch` = SYSTEM + Administrators only; shortcut opens the console
- [ ] **Reboot** after one day of collection: service starts by itself, *System status* polling resumes within 2 minutes, graphs continue
- [ ] **Upgrade 1.2.0 → 2.0.5 and 2.0.0 → 2.0.5** with the real installer on a copy of production data (ROLLBACK.md §1 first): devices, users, credentials (connection test passes), alert history kept
- [ ] **Uninstall keep / delete** and **re-install over kept data**
- [ ] **Windows Event Log channel**: *Settings → Notifications → Event Log → Test* → entry in *Application* log, source *NetWatch*
- [ ] **Browsers**: every page in Edge, Chrome and Firefox (F12 console without errors), 1080p and 4K, dark and light theme, page load < 2 s; pop-up + sound in two browsers; unplug the operator PC's network for 30 s → live updates resume
- [ ] **Air gap**: enable Windows Firewall logging of dropped *and* allowed connections plus DNS client logging for 1 hour; only monitored devices, the SMTP relay and the DCs appear — no public DNS names, no CRL/OCSP
- [ ] **Restore on a second server** with a portable backup and its password; credential connection tests pass there;
  enrolled PCs keep reporting (with the new kit’s `hitsiem-endpoint.json` if the certificate or address changed)
- [ ] **Disk almost full**: on a test server fill the data drive below the self-check threshold → *NetWatch disk space low* alert, no database error after freeing space
- [ ] **Soak**: one week in production, *System status* shows 0 overruns (if an overrun occurs, attach the log lines "Poll overrun: …" — BUG-006)
