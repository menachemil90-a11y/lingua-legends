# Hosting the multiplayer server (free options)

Status (2026-11-28): **no multiplayer server is deployed.** The website (Cloudflare Pages) and the
Android app run every offline mode and say clearly that online play is "not connected in this
version" until a server URL is configured. Nothing here has been deployed or paid for.

## What the server needs

The server (`apps/server`) is one Node 22 process:

- HTTP (`/health`, guest auth, leaderboard, `/api/me/*`) and a WebSocket endpoint `/ws` on the same port.
- **Authoritative in-memory state** shared across rooms: connected sessions (`Hub`), matchmaking
  queues, private rooms, friends, tournaments, and every live match with its timers. Correctness,
  damage, scores, winners, ratings and rewards are decided here.
- Optional durable storage in Supabase (`STORE=supabase`); otherwise a JSON snapshot (dev only).
- A **private ranked pool** loaded from `RANKED_POOL_FILE` or Supabase (`is_ranked_only`). Without it,
  ranked play is switched off (`/health` reports `ranked.source = "disabled"`) and the clients say so.
- `ALLOWED_ORIGINS` with exact origins: the website **and** the Android app's fixed origin
  `https://localhost`, e.g. `https://lingua-legends.pages.dev,https://localhost`.

## Option A — Render free web service (prepared, recommended first)

- Files ready: `render.yaml` (Blueprint), `Dockerfile`, `.env.example`; steps in `HANDOFF.md` §2.
- Free plan web services **sleep when idle** and wake on the next request, which takes time. The
  clients handle this: the Play screen shows "the server is waking up" and keeps probing with
  longer timeouts (`apps/web/src/net/serverStatus.ts`), with an offline alternative at every moment.
- Limitation: in-memory state (live matches, rooms) is lost on restart/sleep; with `STORE=memory`
  ratings and rewards are lost too. Use Supabase for anything real.
- No architecture change. Owner action required (account login, Blueprint, variables).

## Option B — Cloudflare Workers + Durable Objects (evaluated, not adopted now)

What the free plan offers (from Cloudflare's docs, April 2025 onwards — **re-check the current
pricing page before relying on these numbers**; the page could not be fetched from this build
environment):

- SQLite-backed Durable Objects are available on the Workers Free plan; free accounts can only use
  the SQLite-backed kind.
- About **100,000 Durable Object requests per day** on the free plan; WebSocket messages count as
  requests (the docs describe a discounted ratio for incoming WebSocket messages — verify the exact
  figure and whether it applies on the free plan). Limits reset daily at 00:00 UTC; when a limit is
  exceeded, further operations fail with an error (no automatic charge on the free plan).
- Duration is billed while an object is active or idle-but-not-hibernatable; objects that can hibernate
  (WebSocket Hibernation API) are not billed for idle time.
- Storage: 1 GB per object, 5 GB per account on the free plan.

Does it preserve what matters?

| Requirement | Durable Objects | Notes |
| --- | --- | --- |
| Server authority | Yes | A Durable Object is a single-threaded actor that would own the same in-memory state. |
| WebSocket + WSS | Yes | Native; TLS by default on `*.workers.dev`. |
| Origin checks, zod validation, rate limits, msgId idempotency | Yes | Pure TypeScript; portable as-is. |
| Private ranked pool | Yes, with changes | Must come from DO storage/D1 or a secret, not a file. |
| Match timers (round deadlines, ready checks) | With changes | `setTimeout` keeps the object awake (duration); alarms survive hibernation but need a rewrite of the timer code. |
| Matchmaking across rooms | With changes | Needs one global "lobby" object (single point, fine at small scale) or a redesign. |
| Node APIs (`node:http`, `ws`, `node:crypto`) | Rewrite | Replace with the Workers `fetch`/`WebSocketPair` APIs and Web Crypto. |

Budget check: the client sends a `PING` every 10 s, so one player connected for an hour is ~360
messages before any gameplay. With ~100k requests/day the free plan supports a small class, not a
public launch; when the quota runs out, online play stops until 00:00 UTC.

**Decision:** not justified now. It would be a port of the transport, timers and global state, with a
hard daily cap, while the current server already works and is tested (see `apps/server/test`,
including a website↔app cross-platform test). Revisit if the free Render service proves unusable;
the port would keep the same protocol (`packages/shared/src/protocol.ts`), so clients would not change.

## Client configuration (both options)

- Website (Cloudflare Pages): build variable `VITE_MULTIPLAYER_URL=https://<server-host>`.
- Android CI build: repository **variable** (not secret) `VITE_MULTIPLAYER_URL`, and optionally
  `VITE_PUBLIC_WEB_URL` for invite links.
- Server: `ALLOWED_ORIGINS=https://lingua-legends.pages.dev,https://localhost`.

Sources: [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing),
[Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits),
[Free-tier changelog, 2025-04-07](https://developers.cloudflare.com/changelog/2025-04-07-durable-objects-free-tier).
