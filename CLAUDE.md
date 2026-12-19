# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A Firefox and Chrome extension (Manifest V3) showing balance, bonuses, add-ons and spending for several MTS Serbia numbers, using the unofficial web API of moj.mts.rs. Code comments are in Russian. `README.md` (English) and `README.ru.md` (Russian) say the same: change both together.

## Commands

- Build: `./build.sh` creates `moj-mts-balance.zip`, the same archive for Firefox Add-ons and the Chrome Web Store.
- Run in Firefox 140+: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `manifest.json`.
- Run in Chrome: `chrome://extensions` → Developer mode → Load unpacked → the repository folder.

There is no package manager, bundler, linter or test suite. Changes are verified by reloading the extension and using the popup.

## Releases

A `v*` tag matching the `manifest.json` version makes `.github/workflows/build.yml` sign the extension (unlisted) and publish a GitHub release. Installed Firefox copies update through `update_url`, which reads `updates.json` from the latest release, so every release must carry that file.

## Architecture

The popup is the whole extension: there is no background script or content script. `popup.html` loads three classic scripts that share one global scope, in this order:

1. `i18n.js`: aliases `chrome` to `browser` (so all code calls `browser.*`), and defines the `I18N` table, `t()` and the language setting.
2. `api.js`: the moj.mts.rs client and all access to `storage.local`.
3. `popup.js`: rendering and event handling.

### Auth and state (`api.js`)

- Storage key `state` holds `{ deviceId, numbers: { '381…': { name, refresh_token, access_token, expires, saved, balance } }, pending }`. Key `lang` is stored separately.
- Sign-in is by SMS OTP in two steps: `requestOtp`, then `confirmOtp`, which exchanges the code for a refresh token. `pending` is persisted because the popup may close while the user waits for the SMS.
- Numbers are stored in international form (`381…`) and shown or sent to the OTP endpoints in local form (`0…`).
- Access tokens are cached until they expire. Do not refresh right after sign-in: the server answers with the same token, already invalidated. Every data load goes through `forEachNumber`, which returns `{msisdn, data | error}` so one failing number does not break the others.
- The popup can close or start a second load at any moment. `accessToken` therefore exchanges one number's refresh token at a time (`navigator.locks`) and saves new tokens immediately. Write state only through `update()`, never by saving an object loaded before a network call.
- The statistics endpoint counts months from 0; `getTotals` takes 1–12.

### UI (`popup.js`)

`render()` rebuilds `#content` for the current tab. The balance tab first shows the last successful response (`balance`, saved by `getBalances`) and then replaces only the card bodies, so a name being edited survives. `renderId` drops the output of stale renders, but their requests still run. DOM is built with the `h()` helper so that API values only reach `textContent` and attributes; do not use `innerHTML`.

## Localization

There are two separate systems, both covering `sr`, `ru` and `en`:

- UI strings: `I18N` in `i18n.js`, selectable in the popup. Static elements use `data-i="key"`.
- Manifest strings (name, description, toolbar title): `_locales/*/messages.json`, chosen by the browser's language.

## Constraints

- `build.sh` lists what it packages: root `*.js`, `manifest.json`, `popup.html`, `style.css`, `icons/` and `_locales/`. A file anywhere else must be added there.
- Refresh tokens must never enter the repository.
- `api.js` contains the client credentials of the moj.mts.rs web app, which matters before making the repository public.
