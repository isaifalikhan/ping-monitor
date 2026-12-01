# HIT SIEM 2.0.6 — Feature summary for management

*Revised 2026-12-01 for 2.0.6 (extra folders on PCs; 2.0.5 fixed BUG-011, BUG-012, BUG-013); 20 features were added since 2.0.0. These were checked with the automated tests and on a
running instance in simulator mode. The 2.0.0 features are as compiled on 2026-11-22. Full details:
[FEATURES.md](FEATURES.md) · spreadsheet: [FEATURES.csv](FEATURES.csv) · release status:
[qa/RELEASE_REPORT_2.0.5.md](qa/RELEASE_REPORT_2.0.5.md).*

## What HIT SIEM is

HIT SIEM (formerly NetWatch) is a monitoring system for the air-gapped network. One Windows service on one server
watches several kinds of systems:
- switches
- servers
- VMware hosts and VMs
- Active Directory domain controllers
- since 2.0.2, the Windows PCs

It raises alerts and shows everything in a web console that operators open in their browser. It needs no agents on
the monitored systems and no internet access, and it brings no external software or cloud services with it.

## Key capabilities

**Switches and network devices**
- Ping status: up/down, latency and packet loss for every device.
- SNMP v2c and v3 (SHA-2, AES-256).
- Every port: status, speed, duplex, traffic, utilization, errors and discards, with 1-hour to 30-day graphs, a live
  port grid and a details view per port.
- Health (CPU, memory, temperature, fans, power supplies):
  - Cisco, HP ProCurve/ArubaOS-Switch and Juniper.
  - ArubaOS-CX uses a profile whose OIDs are not yet checked on a real switch.
  - TP-Link reports CPU and memory.
  - Other vendors use standard MIBs.
- Important ports (uplinks, server ports) alert on:
  - going down
  - half duplex
  - running below their expected speed
  - link flapping
  - high utilization
- SNMP trap and syslog receivers. LLDP/CDP neighbours feed a topology map and parent-device suggestions.
- **New:** the MAC addresses on every port, static and dynamic, with IP address and device name. A search finds the
  port a MAC or IP address is connected to.
- **New:** admins can add or remove static MACs on TP-Link and Juniper switches over SSH. Each change is audited.

**Servers**
- Windows without an agent (WinRM/WMI, DCOM fallback): CPU, memory, disks, network, services, System/Application
  event-log errors, pending reboot and last patch.
- Linux over SSH: CPU, memory, disks, load and systemd units.
- Servers that offer only SNMP report CPU, memory and disks.
- GPUs (NVIDIA, AMD, Intel).
- Server hardware health from HPE iLO / Dell iDRAC (Redfish), with an SNMP fallback.

**VMware**
- vCenter or standalone ESXi, with a read-only account.
- Hosts, VMs, datastores, snapshot age and size, CPU ready and VMware Tools.
- vCenter alarms and events.

**Domain controllers**
- 26 Security-log event types: logons, failures, lockouts, account and group changes, admin logons, audit-policy
  changes, log clearing and directory changes.
  - They are read remotely or received by Windows Event Forwarding, and the two methods can be mixed per DC.
  - The last 24 hours are backfilled on first contact.
- Built-in security alerts:
  - password guessing, per account and per source
  - lockouts
  - additions to privileged groups
  - off-hours admin logons
  - log cleared
  - audit policy changed
  - accounts created or deleted
  - Kerberos failure spikes
- Health: replication per partner, AD services, clock difference to the PDC, and LDAP/Kerberos/DNS port checks.
- A searchable event viewer (up to 1 year) with saved searches, a lockout tracker and a group-change log.

**Windows PCs (new in 2.0.2–2.0.6)**
- A Group Policy task runs a script on each PC every 30 minutes and reports its inventory. Nothing is installed on
  the PCs. The inventory covers:
  - hardware and OS
  - software and missing patches
  - processes and services
  - firewall and antivirus state
  - local administrators
  - USB devices
  - ports and shares
- Change history per PC, and a search across all PCs for software, processes and files.
- The files in each user’s Desktop, Downloads and Documents are listed with their SHA-256 hashes; file contents are
  never read. New programs or scripts, and a changed hosts file, raise alerts.
- **New in 2.0.6:** an admin can add more folders or drives, such as D:, where the programs, scripts and archives on
  every PC are listed too. These files can be searched but never quarantined.
- Optional Windows Event Forwarding for live PC events: malware, suspicious command lines, a new local admin, USB
  storage, new services and log clearing.
- 18 built-in rules for PCs.
- **Opt-in, off by default:** an admin can quarantine a listed file on a PC. Each action is confirmed and audited,
  and the file can be restored.

**Alerting**
- Five rule types (threshold, state, event, count-in-window, absence) and 79 ready-made rules.
- Alerts are acknowledged, commented and closed, and each keeps a history.
- The engine:
  - removes duplicates
  - detects flapping alerts
  - suppresses alerts behind a failed upstream device
  - honours maintenance windows
  - escalates
- Notifications: on-screen pop-up and sound, e-mail through an internal relay, syslog to a SIEM, the Windows Event
  Log, and custom scripts.

**Dashboards, reports, operations**
- Pages: overview, device, switch, server, VMware, DC, endpoint, topology, event and alert.
- A full-screen NOC wall display with read-only kiosk links. Dark and light themes.
- Seven reports in PDF or CSV:
  - availability
  - alerts
  - interface utilization
  - capacity, with a 30-day disk prediction
  - DC security
  - inventory
  - VMware

  They can run on demand or on a daily, weekly or monthly schedule with e-mail. Searches export to CSV.
- Automatic nightly backups that run while the service keeps working, including the PC database since 2.0.5
  (BUG-011: the 2.0.2–2.0.4 installers left it out).
- A portable backup lets you move to a new server, and restores can be started from the console.
- Pilot tools:
  - connection tests for 10 protocols
  - a diagnostic bundle
  - a simulator for training without hardware

## Scale it supports (measured for 2.0.0)

| Tested | Result |
|---|---|
| 306 devices: 240 switches, 20 servers, 40 VMs, 2 DCs, vCenter + 4 hosts; ≈ 12,500 interfaces; 60-second polling | ≈ 320 polls per minute, average poll < 0.5 s |
| 1,000 DC security events/min (soak test: 4,000/min) | No messages dropped |
| Resource use | ≈ 2–2.5 % of one CPU core, ≈ 330 MB memory |
| Console response | Main pages’ data in ≤ 41 ms |

A server with **2 vCPU and 4 GB RAM** is sufficient at this scale.

Plan the disk for the history:
- Metrics take about 50 GB after two years for 12,500 interfaces.
- DC security events take about 0.34 GB per day at 1,000 events per minute with the default logon filter (0.45 GB
  without it), so the event retention period sets most of the disk need.

**PCs (measured for 2.0.5):** 500 PCs reporting every 30 minutes with 2,000 files each were all accepted, with a median
answer time of 51 ms, 2.5 % of one CPU core in steady state and memory flat at about 420 MB. The PC database needs
about 0.85 MB per PC for 2,000 files; plan up to about 9 MB per PC for the 20,000-file maximum. Stored process starts add
about 1,000–3,000 events per PC per day to the event database. At most 6 reports per minute are accepted from one
address, so up to about 180 PCs can share one NAT or proxy address at the 30-minute interval.

## Air-gap and security points

- **No internet at any time:** no cloud, no telemetry, no update checks, no web fonts or CDNs.
  - The build fails if the UI references an external address.
  - Certificate checks never try to go online.
- **Can be built inside the air gap** from a prepared package folder. Every package is pinned by a content hash, so
  a tampered package fails the build.
- **Read-only towards devices by default.** Two opt-in actions change something on a monitored system, and both are
  admin-only and audited:
  - static MACs on switches (needs a CLI account on the switch)
  - file quarantine on PCs (off until an admin enables it)

  Everything else needs read rights only.
- **Protected secrets:**
  - Device credentials and the PC enrollment key are encrypted with Windows DPAPI, and are never shown again or written
    to logs. PC tokens are stored only as SHA-256 hashes.
  - Portable backups use AES-256 with a password that is never stored.
- **Controlled access:**
  - HTTPS only (TLS 1.2/1.3).
  - Roles are Viewer, Operator and Admin, with optional AD sign-in by group.
  - Accounts lock after failed sign-ins, and sessions time out.
  - Every change and sign-in is in the audit trail.
  - Strict browser security headers apply.
  - PCs report only with the enrollment key and then their own token. The report route accepts 6 requests per minute
    per source IP.
- **Verified (2026-11-30, 2.0.5):**
  - Built with the offline build from the locked package kit; 0 warnings.
  - 396 of 396 automated tests pass, plus 11 of 11 UI tests.
  - 65 of 65 black-box API cases pass against the release exe, including the permission matrix, injection,
    oversized-request and secret-leak checks.
  - A 4-hour soak at twice the tested scale (4,000 DC events per minute, with slow and failing devices injected)
    ran with 0 poll overruns, nothing dropped and memory flat at about 420 MB.
  - A security review of the new write and inbound paths found two bugs (BUG-012, BUG-013); both are fixed in 2.0.5.

## Feature status

| Status | Count | of which new since 2.0.0 | Meaning |
|---|---|---|---|
| ✅ Available | **117** | 11 | Works and verified |
| 🟡 Limited | **9** | 0 | Works, with a stated limitation |
| 🧪 Pending pilot | **69** | 9 | Works in the simulator, still to be confirmed on the real devices |
| ⛔ Not available | **8** | — | Gaps, listed in FEATURES.md table G |
| **Total features listed** | **203** | 20 | (195 available in some form) |

Most of the 🧪 items are the device connections themselves:
- SNMP per vendor
- WinRM, SSH, vSphere and Redfish
- DC and PC event logs
- the endpoint script on real PCs
- static MAC changes on real switches
- AD sign-in and the SMTP relay

The installer is also 🧪.

**Release status.** 2.0.6 has passed every check that can be run without the production environment. Before
production, four items remain:
1. the installer test on Windows Server 2022;
2. the one-week pilot on real devices, which confirms the 🧪 features and closes BUG-006, the only open bug;
3. a 24-hour soak;
4. the checks that need admin rights or a second server.

No code change is known to be needed. See [qa/RELEASE_REPORT_2.0.5.md](qa/RELEASE_REPORT_2.0.5.md).
