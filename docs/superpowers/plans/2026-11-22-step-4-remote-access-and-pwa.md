# Step 4 — Remote access and PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Vektor reachable at `https://vektor.<tailnet>.ts.net` from the owner's devices, installable
as a PWA (iPhone and Android), opening offline to a clear offline state, and never reloading
itself during a workout.

**Architecture:** A `tailscale` service in `compose.yaml` (image `tailscale/tailscale:v1.104.7`,
userspace networking, state in a named volume) joins the tailnet as `vektor` with the owner's
auth key from `.env`, and `tailscale serve` (config file `docker/tailscale/serve.json`) terminates
HTTPS on 443 and proxies to `http://app:3000`. Funnel is off. vite-plugin-pwa 2 generates the
manifest and a Workbox service worker that precaches the shell; `/api/*` is never cached.
Registration uses `registerType: 'prompt'`; the shell shows an update bar and an offline banner.

**Tech Stack:** tailscale/tailscale v1.104.7 · vite-plugin-pwa 2.0.0 (Workbox 7) · React.

**Spec:** [docs/superpowers/specs/2026-11-22-vektor-design.md](../specs/2026-11-22-vektor-design.md)
(sections 6, 10); DESIGN.md for every visual.

## Global Constraints

- Tailscale only; Funnel explicitly off (`AllowFunnel: false`); no other published ports change.
- `TS_AUTHKEY` only in `.env` (untracked); `.env.example` documents it without a value.
- The tailnet name never appears in committed files (`<tailnet>` placeholder).
- API requests are network-only; the service worker never serves cached API data.
- Updates use a prompt ("New version available — Reload"), never an automatic reload.
- Manifest: name "Vektor", `display: standalone`, theme and background `#0d0a12`, icons 192,
  512 and maskable 512; `apple-touch-icon`; iOS status bar `black-translucent`.

## Review Focus

1. `/api/*` navigations and fetches are excluded from the SPA fallback and from caching.
2. Offline on a phone with the PC off: the shell opens and says Vektor can't be reached; it
   recovers by itself when the connection returns.
3. The iOS install hint shows only in iOS Safari when not installed, and stays dismissed.
4. The update bar never reloads without a tap.
5. Server headers: `sw.js` and the manifest are served `no-cache` so updates are picked up.

---

### Task 1: Pure logic (TDD)

`src/client/pwa/install-hint.ts`: `shouldShowIosInstallHint({ userAgent, standalone, dismissed })`.
Tests: iPhone Safari not installed → true; installed (standalone) → false; dismissed → false;
Android Chrome → false; iPad on desktop-class UA (`Macintosh` + touch) → true; Chrome on iOS
(`CriOS`) → true (still installs via Share in iOS 17+); desktop Safari → false.

### Task 2: PWA and shell states

`vite.config.ts` (VitePWA), `src/client/pwa/{UpdateBar,ConnectionBanner,IosInstallHint}.tsx`,
`useConnection()` (online/offline events + `/api/health`, refetch every 30 s and on focus),
`index.html` iOS meta tags, i18n strings. E2E (Chromium projects): manifest fields and icons
fetch; the service worker activates; with the context offline a reload still renders the shell
and the offline banner; going online clears it. E2E (iphone): the install hint shows and stays
dismissed after reload; never on android/desktop. Server test: `sw.js` gets `no-cache`.

### Task 3: Tailscale sidecar

`docker/tailscale/serve.json`, `compose.yaml` `tailscale` service, `.env.example`. Verify from the
PC: `curl https://vektor.<tailnet>.ts.net/api/health` → database ok; certificate valid.

### Task 4: Owner check on the iPhone

Open the URL over Tailscale, Share → Add to Home Screen, open it; turn mobile data off (with the
phone off Wi-Fi) and open it again: the offline state shows.
