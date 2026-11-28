# Test results — 2026-11-28 (development session 4: Android, play options, online robustness)

All commands were executed in the development container (Node 22, pnpm 10, PostgreSQL 16, Chromium via Playwright 1.63).

| Check | Command | Result |
| --- | --- | --- |
| Lint | `pnpm lint` | ✅ 0 problems |
| Type checking | `pnpm typecheck` | ✅ all 5 packages |
| Unit + integration tests | `pnpm test` | ✅ 26 files, 144 tests |
| Content validation | `pnpm content:validate` | ✅ 308 public items (A1 31, A2 30, B1 30, B2 36, C1 37, C2 32 general; 32 sentence; 32 race; 28 reading in 8 passages; 20 listening; 10 sets; 15 open tasks; 5 escape rooms; 10 Real Life scenarios; 5 Detective cases) + 120-item ranked **development sample** (public; 34/35/30 option items + 21 sentence puzzles). The 99-item private pool is validated with `pnpm ranked:validate` outside git |
| Production build | `pnpm build` | ✅ web (`apps/web/dist`) + server (`apps/server/dist/index.js`) |
| Client bundle leak check | `pnpm bundle:check` / `RANKED_POOL_FILE=private/… pnpm bundle:check` | ✅ 44 files, 224 probes / 412 probes including the private pool |
| Database migrations + RLS | `pnpm db:test` | ✅ "ALL RLS TESTS PASSED"; seed of 308 public items applied (session 3; no migration changed in session 4) |
| End-to-end (browser + real server) | `pnpm test:e2e` | ✅ 18/18 (desktop 1366 px + mobile 360 px) |
| Android APK build | GitHub Actions `Android` workflow | ✅ debug APK built on every push (artifact `lingua-legends-android-debug`) |
| Android emulator smoke test | GitHub Actions `Android` → `emulator-smoke` | EMULATOR_RESULT |

## Session 4 additions
- **Website ↔ Android app on one server** (`apps/server/test/crossPlatform.test.ts`): a client with the website origin and a client with the app's Capacitor origin `https://localhost` share a private room; the round's answer key is hidden; the server judges both answers; the app client drops and reconnects with the same token; a rematch creates a new private match; both are matched in the casual queue. `/health` and the guest-auth preflight answer CORS for both origins; `https://evil.example`, `http://localhost`, `capacitor://localhost` and a look-alike suffix domain are refused for HTTP and WebSocket.
- **Server status in the clients** (`apps/web/src/net/serverStatus.test.ts`): a loopback server URL counts as "not configured" on the public site and in the app; "up" carries `/health` (incl. ranked disabled); a sleeping server is probed with longer timeouts ("waking") until it answers; "down" after the whole schedule; "no network" without probing when the device is offline. Checked in Chromium at 360 px and 1366 px: checking → waking → down, Retry and the offline alternative visible, Start disabled, no horizontal overflow, offline/online events switch the message.
- **Play options**: shared matrix test (all 8 modes covered; every mode has an offline option without a partner; casual/ranked only for modes the server queues; no online debates; online and local options need a partner, local ≥ 2 players); e2e pass-and-play Word Battle (5 rounds, the question hidden on every hand-off, final score with both names). Browser QA of Conquest local (hand-off + turn chip), Debate local (6 turns, two review panels), Real Life/Detective starting their own screens.
- **Low-end devices**: on a simulated 2-core device the app skips preloading the game engines (verified: Phaser not requested); the Android app never bulk-preloads (all files are local). `dvh` sizes have `vh` fallbacks; WebViews older than 94 get a bilingual update page instead of a broken screen (`server.errorPath`).
- **Not verified**: a physical Android phone; online play from the deployed website or the app (no server deployed); the website itself from this environment (its host is blocked here).

## What the automated tests cover
- **Rules/hosts** (`packages/shared/test`): damage formula, hidden answer keys in `ROUND_START`, duplicate/stale/unauthorised answers, ability charge after 3 correct, shield blocking, KO, timeout draw, disconnect forfeit, reconnect within grace, full bot match; race physics (careful player beats fast guesser), race positions, duplicate race answers; sentence grading with multiple valid orders and diagnostics; sentence duel scoring with second attempts; ranking tiers/Elo/placement; protocol validation strips client-sent `damage`.
- **English Conquest rules**: setup (capitals, income, question phase), gold + focus from correct answers, invalid actions rejected, deterministic attacks whose preview matches the result, full bot-vs-bot games always terminate with a consistent state. (Victory conditions are exercised by those full games but not asserted individually.)
- **Cosmetics shown online**: every catalog hero/vehicle (incl. new ones) is accepted, unknown ids fall back; titles/frames pass only when default or backed by a server-recorded achievement; made-up ids never pass.
- **Word Battle tactics**: each tactic applied server-side and visible to both players; Striker's self-damage only on wrong answers (not timeouts); a bot-vs-bot simulation keeps every tactic within a fair win-rate band vs Balanced for rookie, adept and champion bots. Online: tactics chosen in READY reach the host, invalid tactics are rejected.
- **Tournament brackets**: 3 players → 4-bracket with a bye for seed 1; 6 players → 8-bracket with byes for seeds 1–2; winners advance to a champion with correct placements; impossible results rejected; draws decided by correct answers, then speed, then seed; 3–8 players enforced.
- **EscapeCoopHost** (FakeClock): answers checked server-side and shared (last attempt, who opened a lock); opened locks cannot be re-solved; outsiders, unknown locks and early answers rejected; shared hints; brute-force limit; text answers normalised; the team wins together; timeout is a shared draw and leavers do not stop the team; protocol limits.
- **ConquestHost** (FakeClock): question sent only to the active player without the key; answers/actions from other players rejected; correct answer → gold + focus; illegal actions rejected by the rules; question and action-phase timeouts; disconnected player skipped; leaver's islands turn neutral while the game continues; last player standing wins by forfeit; a full 2-player game with real attacks reaches a decision; protocol rejects malformed conquest intents and conquest in matchmaking queues.
- **Learning engine**: scheduler interval growth/shrink, a missed word returns in a *different* item, mastery and weak topics, no proficiency without evidence, recency avoidance, placement moves up/down; rule-based writing check (stance, reasons, concession, common errors) and the 8-point debate checklist (each habit detected independently; weak texts meet none); **mistake review** replays public items first, replaces server-only ranked items with public items sharing knowledge components, and never picks items more than one level away.
- **Private ranked pool loading**: items overlapping the public bank or the public sample are rejected; production never falls back to the public sample unless explicitly allowed; a valid private file loads, an invalid one disables ranked; a production server without a private pool answers `RANKED_UNAVAILABLE` for ranked queues while casual queues work; `/health` reports the source without content. `RANKED_SQL=… pnpm db:test` verified that the 99-item private pool loads into PostgreSQL and is hidden from `anon`/`authenticated` by RLS.
- **Ranked development sample (public)**: every option item grades its key as correct and every distractor as wrong; every sentence puzzle accepts each listed answer; no ranked prompt repeats a public prompt (so keys cannot be looked up offline — this test found and replaced 5 overlaps); ≥ 30 option items per bracket.
- **Content**: schema/references/duplicates/Hebrew presence/tile consistency; listening scripts; escape-room puzzles; Real Life dialogue graphs (unique ids, Hebrew feedback on every choice, a best reply on every node, every path reaches an end); every option item grades itself correctly; every sentence accepts all listed answers; enough items per bracket for each game.
- **Audio engine** (fake `AudioContext`): every one of the 29 cues schedules sound and stops everything it starts; muted still drives visual cues but makes no sound; identical cues fired in the same instant are merged; the combo cue rises with the streak and is capped; going to the background suspends the audio clock and music, returning resumes both.
- **Story progression**: stars are 1–3 (finishing always earns one), stored bests never go down and keep the fastest time.
- **Debate model openings**: all 20 model openings show a position, a reason and an example, stay within the topic's word target and contain no flagged errors.
- **Co-op room choice**: friends play the Escape Room the host picked; made-up room ids and room ids on other modes are ignored by the server.
- **i18n**: Hebrew has every English key with matching placeholders; numeric ranges in Hebrew are wrapped in directional isolates so they are not displayed reversed.
- **Server integration (real WebSocket clients)**: guest tokens, invalid tokens, origin allow-list, HELLO required; private room → ready → round; answer keys hidden; intruder rejected (`NOT_IN_MATCH`); replayed `msgId` and second answer rejected (`DUPLICATE`); server-computed damage; opponent's answer text not leaked; forfeit; **server-computed XP/shards/achievements stored and returned by `/api/me/wallet`, no shards for the forfeiting player**; disconnect + reconnect with snapshot; room closed when full; 3-racer Grammar Race room started by the host (`ROOM_START`); **friends' tournament** (3 players: start refused with 2 and for non-hosts, queues blocked for members, a bye, a forfeited semi-final advances the winner, the final starts automatically, a leaver gives a walkover, the champion's wallet gets the achievement and shards); **co-op Escape Room** (2 players: a wrong answer is shared, unknown locks rejected, the team escapes together, unranked, shards earned); **3-player English Conquest room**: queue rejects conquest, only the active player gets the question, forged answers/illegal actions rejected, turn passes, leavers eliminated, last player wins, unranked; rematch → new private match; ranked queue → server-only ranked items, ±32 MMR, placement 1/5, leaderboard + `/api/me/ratings`; ready-check timeout cancels; friend request/accept/challenge/invite → match; block removes friendship and blocks room join; report; malformed message; rate limiting.
- **RLS (PostgreSQL)**: users cannot write ratings, wallets, achievements, match results, cosmetics or friendships; cannot forge learning events for others or as `server`; cannot read ranked items/answer keys or others' matches/events; cannot equip unowned cosmetics; anon read limits; service role can write; account deletion cascades.
- **E2E (Playwright)**: Hebrew RTL lobby and switch to English LTR; Word Battle vs bot with LTR answers and feedback; Sentence Master practice built entirely with the keyboard; **two independent browser contexts play a private online match through the authoritative server**; Escape Room puzzle solved, its **visual sound cue** shown and the lock opened; Real Life list → scenario → reply with feedback (regression test); English Detective A2 case solved end to end by choosing answers by text (options are shuffled); English Conquest starts vs bots with the 12-island map; **Word Battle tactic** chosen on the Play screen appears in the match HUD; **Debate Arena** full flow (opening → rebuttal → closing → 8-item checklist); **Champion's Cup** (start, path states, quarter-final vs a labelled bot); **three browsers start a friends tournament** (exactly two are called to the first match); **two browsers solve a co-op Escape Room lock** (the teammate sees it open); **two browsers play English Conquest online** (only one gets the question, the turn passes to the other); listening lab session starts; at 360 px no element of the lobby or the Play screen sticks out of the screen (checked per element, because `body` hides horizontal overflow) and PLAY is in view. This check was verified to fail on the previous CSS.

## Audio render check
Every cue was rendered offline in Chromium (`OfflineAudioContext`, the real engine bundled with esbuild) and measured: no NaN samples, no clipping (highest peak 0.245, the victory sting), new cues in the same loudness range as existing ones (peak 0.05–0.16), tails at most 1.5 s. Listening quality itself still needs a human ear.

## Manual visual QA (screenshots, desktop 1366–1440 px and Pixel 7 / 360 px)
Session 1: lobby, onboarding, Word Battle, Grammar Race, Sentence Master duel (mobile), Play, Practice, Profile, Settings, Placement, Bagrut, Adventure.
Session 2: 4-racer Grammar Race, race rooms, Escape Room (list, room, puzzles, escape dialog), English Conquest (setup, map, question, bot turns),
Debate Arena (topics, workspace, report), listening lab, post-match "Practise my mistakes" (Pixel 7), online English Conquest
(desktop host + Pixel 7 guest: setup, ready check, question, waiting view, action phase). Issues found and fixed: overlapping cars with 4 racers (scaled by lane count),
RTL "2 vs 2" attack preview jumbled (isolated with `<bdi dir="ltr">`), focus outline drawn around the SVG map, too-passive Conquest bots, a close button on question dialogs that could not be skipped
(dialogs now support `dismissible={false}`), empty Conquest log at game start (placeholder added), and a **crash when opening a Real Life scenario from the list**
(the same component instance kept the list's empty state; every route is now keyed so screens never reuse stale state).

## Systematic screen sweep (session 2)
A scripted crawl (`scratchpad`, not committed) opened 25 flows — lobby, profile, leaderboard, customize, settings, friends, play,
placement, practice, listening, adventure (+ a chapter match), Bagrut (+ a task), all 8 modes including both Detective cases,
two Escape rooms, Debate and **every Real Life scenario played to the end** — at 360 px (touch) and 1366 px, recording page errors
and elements outside the screen. Final result: no page errors and no overflow on either size. Bugs it found and fixed:
the Real Life crash, Customize unreachable on phones (now in Profile), Play screen and race progress bar wider than 360 px
(a `<select>` sized to its longest option, a grid without a shrinkable column, cars at the start line), reversed number ranges in
Hebrew ("140–60 words", "4–1" players), and English puzzle titles rendered RTL. Later: Detective options were always in the same order with the answer first (now shuffled),
and Detective/Real Life did not feed the learning engine (now they record evidence — Real Life as reading/grammar, never as speaking).

## Performance and offline check (session 2)
Production build with the service worker at 360 px: after the idle warm-up, the network was switched off and two screens
that had never been opened (Escape Room, a Word Battle match with Phaser) loaded and worked. Initial JS: 86 kB gzip (+ React 60 kB).

## Final QA (session 3, production build)
- **Screen sweep:** all 27 flows (every screen and mode, both Detective/Escape samples, every Real Life scenario to the end)
  at 360 px touch and 1366 px: no page errors, no element outside the screen.
- **Button crawler:** every visible button on 17 screens (lobby, play, practice, profile, settings, customize, leaderboard,
  friends, Bagrut, adventure, tournaments, mode picker, Debate/Detective/Real Life/Escape lists, Conquest setup) clicked from
  the same saved state, reporting buttons with no visible effect or with errors. Found and fixed: copying a friend code /
  room code / invite link threw an unhandled error where the clipboard is blocked (now falls back and, if still blocked,
  shows the text to copy by hand); "Add friend" with an invalid code did nothing (now explains the format). Remaining
  "no effect" clicks were options that were already selected, a file download (data export) and an external link.
- **RTL:** on 11 screens every visible all-English text of three or more words renders left-to-right.
- **Performance (emulated Pixel 7):** first/largest contentful paint 0.34 s; with 4× CPU slowdown and fast 3G 1.76 s.
  Initial JS ≈ 150 kB gzip (lobby; every other screen is a lazy chunk). The animated lobby held ≈ 48 fps in headless
  Chromium without a GPU, also with the slowed CPU. Lite mode verified: with `deviceMemory = 1 GB` the scene is still
  (`data-perf="lite"`, no backdrop animation, no motes); with 8 GB it animates.
- **Security:** `pnpm audit --prod` → no known vulnerabilities; tracked files contain no keys, tokens or private pools;
  `pnpm bundle:check` passes (also against the private pool) and fails on planted leaks; the server image runs as a
  non-root user and refuses to start in production without `SERVER_SECRET`.
- **Docker:** the server image builds and runs (see HANDOFF §2).

## Not tested (requires external services)
Supabase Auth/magic links, `SupabaseStore` against a live project (including `wallets`/`user_achievements` writes), deployed hosting,
real mobile devices (only emulated), AI/speech recognition (not implemented). Browser text-to-speech depends on the voices installed on the device.
