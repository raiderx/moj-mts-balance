# Moj MTS Balance

**English** · [Русский](README.ru.md)

An unofficial Firefox and Chrome extension showing balance, bonuses, add-ons and spending for several MTS Serbia numbers.
It is not affiliated with MTS and uses the unofficial web API of moj.mts.rs, which may change at any time.

<img src="docs/screenshot.en.png" alt="The extension popup with the balance of two numbers (made-up data)" width="380">

## Features

- Balance, credit expiry date, bonuses and active add-ons for several numbers.
- Spending for a chosen month.
- Names for numbers ("Me", "Wife").
- The last received data is shown as soon as you open it, then refreshed.
- Dates less than a week away are highlighted.
- Interface languages: Serbian, Russian, English.

## Installation

**Firefox 140+**: download the signed `.xpi` file from the [latest release](https://github.com/raiderx/moj-mts-balance/releases/latest) and open it in Firefox
(or `about:addons` → gear icon → "Install Add-on From File"). Starting with version 1.1.1, Firefox then installs new releases by itself (to check right away: `about:addons` → gear icon → "Check for Updates"). Chrome does not update an unpacked extension.

If the extension says it has no access to moj.mts.rs, allow it in `about:addons` → Moj MTS Balance → "Permissions".

**Chrome**: download `moj-mts-balance.zip` from the release, unpack it, then `chrome://extensions` → "Developer mode" → "Load unpacked".

## Signing in

"+ Number" → your MTS number → the code from the SMS. No password is needed.

## Data

The extension talks only to moj.mts.rs. Sign-in tokens, number names and the last received balances are stored in the browser's `storage.local`.
The tokens give access to your number: never add them to a repository or send them to anyone (including inside HAR recordings).

## Development

- Firefox: `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on" → `manifest.json`.
- Chrome: "Load unpacked" → the repository folder.
- `./build.sh` creates `moj-mts-balance.zip`.

`api.js` contains the public constants of the moj.mts.rs web client.

### Releasing a version

1. Raise `version` in `manifest.json` and commit.
2. Push a tag with the same number, for example `v1.2.0`.

GitHub Actions builds the archive, signs the extension with Mozilla (unlisted channel, secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`) and creates the release with `updates.json`, which installed copies read to update themselves.

## License

[MIT](LICENSE)
