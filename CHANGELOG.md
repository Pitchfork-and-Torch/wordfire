# Changelog

## Unreleased - Polish pass

No change to how the game is played. The version stays 2.3.2 until this ships.

**Look and layout**
- The campfire scales with the space it has. The home page leads with it, fits one screen on a 320px phone, and uses two columns when a phone is held sideways.
- Play and remote rooms fit one screen at every size: the story scrolls inside its card and the word box stays put. Tool buttons sit in an even grid with full-size touch targets.
- Long story titles wrap instead of being cut off, and can be cleared and retyped.
- Content clears the notch and home indicator.

**Errors and edge cases**
- Unknown addresses get a designed page (still a real 404), and a crash shows a recovery screen instead of a blank page.
- A missing story or a malformed room code explains what happened and offers a way back.
- Damaged, outdated or blocked saved data no longer stops the app from starting; whatever can be read is kept.
- Reloading or joining during a remote story brings you back as a spectator with the full story, and no longer leaves the others waiting on a turn that cannot be taken.
- Deleting a story or clearing the archive asks first in a dialog that matches the site.

**Accessibility**
- Focus moves to the new page and its title is announced after each navigation.
- Form fields have real labels; switches, chips and icon buttons announce their state.
- The system reduced-motion and increased-contrast settings are respected alongside the in-app switches.

**Speed and offline**
- Fonts ship with the site: no request to Google Fonts, and they load with the stylesheet.
- The saved theme, text size and contrast apply before the first paint.
- Offline play is dependable: the pages and files for a local story are saved up front. Room signalling and AI replies are never answered from a saved copy.

**Metadata and security**
- A proper favicon, app shortcuts and separate standard and maskable icon entries in the manifest.
- Every page, API response and static file now carries a content security policy and the usual hardening headers.

**Checks**
- CI now runs lint, the audits and a production build as well as the typecheck.
- `npm run check:browser` walks every screen in a headless browser at four sizes. See [Testing](docs/TESTING.md).

## 2.3.2 - Stamps and contrast (2026-12-10)

The version shown in the app matches the public stamp. Secondary text is easier to read on every theme. Public pages name their own address for search and link previews, and in-progress screens ask not to be indexed. Link-preview cards read the version from VERSION and the codename from the README.

## 2.3.1 - Card refresh (2026-10-11)

Public stamps and the features infographic print 2.3.1 Ember Circle.
Circle behavior is unchanged from 2.3.0.
