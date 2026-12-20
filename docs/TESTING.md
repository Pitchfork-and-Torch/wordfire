# Wordfire Ember Circle - Testing & Verification Guide

## Automated

From the project root:

```bash
npm run audit
npm run typecheck
npm run lint
npm run build
```

CI runs all four on every pull request.

Local smoke:

```bash
npm run dev
# open http://127.0.0.1:8080/
node scripts/browser-smoke.mjs http://127.0.0.1:8080/
```

### Browser check

`npm run check:browser` drives a headless browser through the whole site at four sizes:
desktop (1280x800), phone (390x844), small phone (320x568) and a phone held sideways (844x390).
It needs Playwright's browser once: `npx playwright install chromium`.

```bash
npm run dev                      # in one terminal
npm run check:browser            # in another; defaults to http://127.0.0.1:8080
```

At each size it loads every public page, plays a short local story through to the archive,
opens an unknown address (expects the designed 404 page with a real 404 status), opens a
missing story and a malformed room code, and checks the skip link and focus after navigation.
It also reloads the site with four kinds of damaged saved data, and runs a remote room in two
browsers: join, one turn each, then a mid-story reload that must come back as a spectator
without stalling the host.

It fails on any console error, uncaught exception, failed request, HTTP error, sideways
scrolling or missing page heading. Screenshots land in `screenshots/check/`. The visit counter
is answered locally, so runs never add to the public count.

To check the production build, serve it the way Cloudflare Pages does and point the script at it:

```bash
npm run build
npx wrangler pages dev dist --port 8788
node scripts/browser-check.mjs http://127.0.0.1:8788
```

Against a production build two more checks run: the security headers are present on pages,
error responses and static files, and a full local story is played with the network off.
The remote room step is skipped there, because a local preview of the production build has
no database for rooms to find each other through. Run it against the dev server instead.

## Saved data

`npm run audit:storage` feeds the saved-data cleaner junk, wrong types, half-finished sessions
and oversized archives. Anything unreadable is dropped and the rest is kept; the app must never
fail to start because of what is in `localStorage`.

## Local pass-and-play

1. Open app offline (or DevTools offline after first load with SW).  
2. Start on this device → add 2+ names → Light fire.  
3. Enter one word each; undo / skip / end sentence.  
4. Finish → archive → rename / favorite.  
5. Confirm refresh restores session (`wordfire-v2` storage).
6. iPhone or iPad (not already installed): hint lists Share, then Add to Home Screen. Dismiss hides it. Chromium still shows Install when `beforeinstallprompt` fires.  

## Remote P2P (happy path)

1. Browser A: Remote circle → nickname → Create room.  
2. Browser B (or second device): Join with code or paste invite link.  
3. Lobby: both names, link state "Linked", QR visible on A.  
4. Host: Light the fire.  
5. Alternate words for 20+ turns; verify story identical on both.  
6. Finish; both see title; archive on each device.  

## Cross-network / multi-device

- Phone on cellular + laptop on Wi-Fi.
- Expect STUN `srflx` or TURN `relay` (`Through the wall` chip). Danger banner only if a peer is terminal after watchdog (even the relay failed).
- `GET /api/ice` is 200 JSON. With secrets: at least one `turn:` URL. Without: `relay: false` STUN-only.
- `npx --yes tsx scripts/audit_turn.ts` must print AUDIT_TURN ok.
- Optional: Chrome + Safari same room.  

## Late join mid-story

1. A+B playing with 10+ words.  
2. C joins via code.  
3. C receives `full_state` (full word list).  
4. C is spectator (no turn) unless host restarts; story still updates live.  
5. B reloads the page: B comes back as a spectator with the full story, and A is not left waiting for B's turn.  

## Disconnect recovery

1. During play, kill tab B or toggle offline 10s then online.  
2. B reopens same room link + nickname.  
3. Expect re-signal, mesh rebuild, full_state catch-up.  
4. Turn pointer still valid (turnPlayerId).  
5. A peer that leaves is dropped from seating; the turn token moves to the next seated player.  

## Reactions & thinking

1. While not your turn, confirm draft does not submit.  
2. On your turn, type slowly: peers show thinking.  
3. Tap reaction on a word; peers show same emoji chip.  

## Host kick

1. Host removes a guest in lobby or play.  
2. Guest sees leave / home guidance; remaining peers continue.  

## Rules

- Word mode rejects spaces.  
- Phrase mode respects max tokens.  
- noRepeatedWords blocks reuse (case-insensitive core), including repeats inside one phrase.  
- Kids mode + banned list reject set-aside words (he'll is allowed; hell is not).  

## Export

1. Finished story → Export card → PNG downloads.  
2. Copy Markdown / plain text match on-screen body.  

## Accessibility

- Keyboard tab through home → setup → play.  
- Screen reader: turn status `aria-live`.  
- Settings: large text, high contrast, reduced motion.  

## Signaling failure

1. Block `/api/rtc` in DevTools.  
2. Remote create fails gracefully; local pass-and-play still works.  
