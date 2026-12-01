# BreezeCast — Security & Privacy

| | |
|---|---|
| Status | Draft 1, 2026-12-01 |
| Related | [PRD](PRD.md) · [TRD](TRD.md) · [ARCHITECTURE](ARCHITECTURE.md) · [DESIGN](DESIGN.md) · [PLAN](PLAN.md) |

---

## 1. What we protect

| Asset | Why it matters |
|---|---|
| **Stream keys** (YouTube, Facebook, RTMP) | Anyone with the key can broadcast on the church's channel |
| **The church PC** | BreezeCast runs during services on a machine with the church's files and accounts |
| **Live output integrity** | Nobody outside the operator should be able to put content on the projector or stream |
| **Library and schedules** | Years of typed songs; loss or corruption hurts |
| **Licence system** | Revenue; must not punish honest churches with poor internet |
| **Personal data** | Buyer name, email, phone, payment reference on the licence server; names in announcements on the PC |
| **Update channel** | A compromised update would reach every church |

## 2. Threats and mitigations

| # | Threat | Mitigation |
|---|---|---|
| T1 | Malicious or broken import file (`.ews`, Bible, `.bcs`, images, video) | Parse in Rust with size caps (10 MB per inflated item, 200 MB per file); fuzz the parsers; RTF handled as text only (no external refs, no objects); media decoded by WebView2's sandboxed renderer |
| T2 | Someone on church Wi-Fi takes over the projector via the LAN remote | LAN server off by default; 6-digit PIN pairing shown only on the operator screen; per-device token; 5 wrong PINs → 5-minute lockout; remote can only send a small command set (next, previous, black, clear); operator can revoke devices |
| T3 | Stream key theft from disk, logs or screen sharing | Keys stored in Windows Credential Manager (DPAPI, per user); never written to logs or the DB; shown masked after saving; never in crash reports. FFmpeg needs the RTMP URL (with key) as an argument; a process's command line is readable only by the same Windows user and admins, who could read Credential Manager anyway, so this is accepted. Logs record the destination host only |
| T4 | Script injection in the UI (song lyrics, file names, notice text) | Svelte text bindings only (no `{@html}` on user content); strict CSP; text drawn to canvas for outputs |
| T5 | A compromised webview gaining file or shell access | Tauri capability files: least privilege per window; projector/stage windows can only listen to events; no shell plugin; file access only through core commands with validated paths; FFmpeg path fixed to the bundled sidecar |
| T6 | Tampered update or installer | Code-signed installer and binaries; Tauri updater manifests signed with Ed25519; private signing key kept offline (hardware token or offline machine), never in CI secrets in plain form |
| T7 | Supply-chain attack via dependencies | Lockfiles committed (`Cargo.lock`, `pnpm-lock.yaml`); `cargo audit` + `cargo deny` + `npm audit` in CI; FFmpeg build pinned by SHA-256; new dependencies need review |
| T8 | Licence cracking | Accept some piracy; keep checks simple (signed token verified offline). Don't add DRM that risks breaking a live service. Pro features never stop working **mid-service** if a licence expires — they stop at next launch |
| T9 | Licence server data breach | Store the minimum (email, name, church name, phone optional, payment reference); no card data ever (Paystack/Flutterwave hold it); passwords not used (email magic link for the customer portal) |
| T10 | Crash reports leaking content | Opt-in only; minidumps scrubbed of lyrics, file paths under user folders, keys; preview of what is sent |
| T11 | Recording or screen capture of private content | Screen capture uses the OS picker each time; a visible red "REC" / "LIVE" state whenever recording or streaming |

## 3. Tauri hardening

- **CSP:** `default-src 'self'; img-src 'self' asset: blob: data:; media-src 'self' asset: blob: mediastream:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ipc: http://ipc.localhost; worker-src 'self' blob:` — no remote origins.
- **No remote content** is ever loaded in a BreezeCast window. Help links open in the user's default browser.
- **Capabilities:**
  - `main`: core commands, dialog (open/save), event listen/emit, updater, window management.
  - `projector`, `stage`: event listen only.
- **Asset protocol** scoped to the library media folders the user has added.
- **Every command validates its input** in Rust (types via serde, ranges, path canonicalisation inside allowed roots, max string lengths). Commands from a window not allowed to send them are rejected.
- `devtools` disabled in release builds.

## 4. LAN remote and stage display

- Off until the operator turns it on; binds only to private-range addresses (10/8, 172.16/12, 192.168/16), never 0.0.0.0 on public interfaces.
- Pairing: PIN → device token (256-bit random) stored hashed in the core; token sent on each WebSocket connect.
- Transport: plain HTTP on the LAN at v1 (browsers reject self-signed certs); risk accepted because the remote can only change slides and the token is device-bound. Revisit HTTPS with a local CA if phone cameras (which need HTTPS) are added.
- Rate limit: 20 commands/second per device.
- A banner on the operator screen lists connected devices; one click disconnects all.

## 5. Streaming and network

- RTMPS preferred where the platform supports it (YouTube, Facebook).
- The app makes outbound connections only to: the stream destination, the licence server, the update server, and (opt-in) the crash report endpoint. All HTTPS except RTMP where RTMPS is unavailable.
- No telemetry by default. Optional anonymous usage stats, off unless the user opts in.

## 6. Licence and payments

- Licence token = JSON `{licence_id, church, tier, expires, device_limit, issued}` signed with Ed25519; public key embedded in the app.
- Activation binds to a device fingerprint (hashed machine GUID); 2 devices per licence by default; self-service device reset in the customer portal.
- Payments through **Paystack / Flutterwave** hosted checkout only; the app and our server never see card numbers. Webhooks verified by signature before a licence is issued.

## 7. Privacy

- Comply with the **Nigeria Data Protection Act 2023 (NDPA)**: lawful basis (contract) for licence data, privacy notice, data subject requests (access, deletion) answered within 30 days, breach notification to the NDPC within 72 hours.
- Data held on the licence server: listed in T9; retained for the licence period + 2 years for tax, then deleted.
- Nothing from the library, schedules or recordings ever leaves the PC unless the user exports or sends a log.

## 8. Secure development

| Practice | Rule |
|---|---|
| Secrets | Never in the repo. Signing keys offline; CI uses short-lived tokens. |
| Reviews | Every change to `import/`, `lan/`, `licence/`, capabilities or CSP needs a second review |
| Fuzzing | `cargo fuzz` targets for the `.ews` parser, RTF reader and scripture parser; run in CI nightly |
| Builds | Reproducible release builds from tagged commits; SBOM generated per release |
| Release signing | Code-signing certificate (Azure Trusted Signing or OV/EV cert) — required before public launch so SmartScreen does not warn |
| Third-party licences | FFmpeg LGPL build as a separate process, source offer and notices shipped; no GPL components |

## 9. Vulnerability handling

- Public `security@` address (domain to be set) and a `SECURITY.txt` on the website.
- Acknowledge reports within 3 working days; fix critical issues within 14 days.
- Security fixes ship through the normal signed update channel; a critical fix may show an in-app notice but still never installs during a live service.

## 10. Open items

1. Choose code-signing route (Azure Trusted Signing vs OV/EV certificate) and who holds it.
2. Licence server hosting location and provider.
3. Decide whether to add HTTPS for the LAN server before phone cameras (Stage 4).
