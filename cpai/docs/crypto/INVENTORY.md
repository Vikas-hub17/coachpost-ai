# Cryptography Inventory — CoachPost AI

- **Date:** 2026-12-10
- **Paths below are relative to `cpai/`.**
- **Quantum-vulnerable** = breaks under a cryptographically relevant quantum computer (CRQC).
- **HNDL** = harvest-now-decrypt-later: traffic recorded today, decrypted later.
- Items marked **(guess)** could not be verified from the files provided.

## 1. Inventory

| File:line | Algorithm / protocol | Purpose | Quantum-vulnerable | Data lifetime | Migration target |
| --- | --- | --- | --- | --- | --- |
| `api/generate.js:20` | TLS (HTTPS) to `api.anthropic.com`; classical key exchange — X25519/ECDHE, platform default **(guess)** | Transport for prompts and the `x-api-key` bearer secret (line 24) | **Yes** — key exchange (HNDL); session AES-256-GCM / SHA-256 are fine | Prompts & generated posts: years (business content); API key: until rotated | Hybrid `X25519MLKEM768` at platform/edge level when available; keep classical fallback |
| `api/auth.js:79` | TLS (HTTPS) to Apps Script `SHEETS_URL`; classical key exchange **(guess)** | Transport for user passwords and the admin password | **Yes** — key exchange (HNDL) | User passwords: until rotated (assume years) | Hybrid `X25519MLKEM768`; keep classical fallback |
| `api/auth.js:78` | Credentials in URL query string (finding, not an algorithm) | Sends `password` / `adminPassword` to the Apps Script endpoint | n/a — weak **today**: query strings land in proxy, server and browser logs | Passwords / admin password: until rotated | Move to POST body (Apps Script `doPost`); rotate all credentials afterwards |
| `api/auth.js:36` | Shared-secret comparison, non-constant-time (`adminToken !== process.env.ADMIN_TOKEN`) | Admin authorization | No (symmetric secret) | Admin token: until rotated | Constant-time compare; rotate token |
| `APPS_SCRIPT.js:17` | Hardcoded shared secret `ADMIN_PW` (placeholder in source) | Admin authorization to the sheet | No (symmetric) | Until rotated | Move to Script Properties; rotate; keep out of source |
| `APPS_SCRIPT.js:37,47` | Plaintext equality compare of passwords — no hashing algorithm in use | User + admin authentication | No — but weak **today** | Passwords: years | Salted memory-hard hash (Argon2id) on the Vercel side; Apps Script only offers SHA-256 digests (`Utilities.computeDigest`) |
| `APPS_SCRIPT.js:58` | Plaintext password storage (Google Sheets cell) | User credential at rest | No — but weak **today** | Passwords: years | Store salted hashes only; rotate all user passwords after migration |
| `src/App.jsx` — `runGenerate` (line number unknown, file only partially provided **(guess)**) | `fetch("/api/generate")` over platform TLS (Vercel edge) | Transport for prompts | **Yes** — edge key exchange, platform-controlled | Prompts: years | Hybrid TLS at platform level; no client code change |
| `package.json:5-10` | Dependencies: `react ^18.2.0`, `react-dom ^18.2.0`, `@vitejs/plugin-react ^4.2.1`, `vite ^5.0.0` — **no crypto library pinned** | Build / UI only | n/a | n/a | None needed |
| `package.json:16` | Node `>=18.0.0` runtime → bundled OpenSSL 3.x **(guess on exact version)** | TLS for `fetch` inside serverless functions | Yes (classical TLS stack) | All serverless traffic | Pin Node ≥ 20; record the OpenSSL version in CI |
| `vercel.json` (whole file) | Platform TLS termination at the Vercel edge; no explicit crypto config | All client-to-API traffic | **Yes** — edge key exchange, platform-controlled | All app traffic | Enable hybrid TLS at platform level when offered |

**Not found in the reviewed files:** MD5, SHA-1 signatures, RSA, DSA/DH, ECDSA, EdDSA, DES/3DES, RC4, ECB mode, static IVs, TLS below 1.2, JWT/JOSE, SSH, PGP, X.509 certificate files, private key files, HSM or cloud-KMS keys. X.509 certificates exist only implicitly, managed by the platforms (Vercel, Anthropic, Google).

## 2. Secrets & key material (names only)

- `api/generate.js:12` — `ANTHROPIC_API_KEY` (env var; sent as `x-api-key` at line 24)
- `api/auth.js:6-7` — `SHEETS_URL`, `ADMIN_PASSWORD` (env vars)
- `api/auth.js:36` — `ADMIN_TOKEN` (env var)
- `APPS_SCRIPT.js:17` — `ADMIN_PW` (hardcoded placeholder in source)
- No certificate or private key files were provided or found.

## 3. Needs human design

None found in the reviewed files: no JWT/JOSE token signing, no code signing, and no keys held in an HSM or cloud KMS. The env-var secrets above are platform-managed (Vercel); no algorithm switch is proposed for them.

## 4. Priority list

1. **HNDL — harvest-now-decrypt-later (first).** The TLS sessions at `api/generate.js:20` and `api/auth.js:79` carry long-lived data: user passwords, the admin password, the Anthropic API key, and business content (prompts/posts). Traffic recorded today is decryptable by a CRQC later. Action: enable hybrid `X25519MLKEM768` on every hop (Vercel edge, Anthropic, Google) as soon as the platforms offer it, keeping the classical fallback for older clients. This is platform configuration, not an application code change.
2. **Weak today — fix before any quantum work.** Plaintext password storage and comparison (`APPS_SCRIPT.js:37,47,58`) and credentials in URL query strings (`api/auth.js:78`). Query strings leak into logs immediately — no quantum computer required. After fixing, rotate every user password and the admin token.
3. **Secret hygiene.** Hardcoded `ADMIN_PW` placeholder (`APPS_SCRIPT.js:17`), non-constant-time token compare (`api/auth.js:36`), and the `VITE_ADMIN_TOKEN` naming at `APPS_SCRIPT.js:4` implies the admin token is baked into the client bundle **(guess — verify in `src/App.jsx`)**, which would let any user extract it.
4. **Tracking.** No crypto library is pinned and the Node/OpenSSL versions are not recorded; pin them in CI so future CBOMs are exact instead of guesses.

## 5. Scope & limits

- Reviewed in full: `index.html`, `vite.config.js`, `package.json`, `api/generate.js`, `api/auth.js`, `public/favicon.svg`, `vercel.json`, `src/main.jsx`, `APPS_SCRIPT.js`. `src/App.jsx` was reviewed from a partial summary only, so its line numbers are guesses. `index.html`, `public/favicon.svg`, `src/main.jsx` and `vite.config.js` contain no cryptographic content.
- Not provided: Dockerfiles, CI pipelines, infrastructure code, certificates, key files. The repository may contain more — run the sweep below from the repository root before treating this inventory as complete.
- TLS versions and cipher suites for the Vercel/Anthropic/Google endpoints are platform defaults and are marked as guesses.

    grep -rniE 'md5|sha-?1|sha-?2|rsa|dsa|ecdh|ecdsa|ed25519|ed448|x25519|mlkem|ml-dsa|slh|aes|3des|des|rc4|ecb|hkdf|pbkdf|bcrypt|argon|jwt|jose|hs256|rs256|openssl|ssh|pgp|gpg|\.pem|\.key|\.p12|\.pfx|cert' --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git .
