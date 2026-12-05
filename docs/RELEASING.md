# Releasing Markly

## Cut a release

1. Bump `version` in `apps/desktop/package.json`.
2. Add the version to `CHANGELOG.md` and write `docs/releases/v<version>.md` (Turkish + English
   notes; they become the GitHub Release text).
3. Commit, then tag or push the `release` branch:

```bash
git tag v0.1.0        # use v0.1.0-alpha.1 etc. for test builds (published as pre-release)
git push origin v0.1.0
```

Or, without pushing a tag: set `version` in `apps/desktop/package.json` and push to the `release`
branch (`git push origin main:release`). The workflow creates the `v<version>` tag itself.

`.github/workflows/release.yml` then:

1. creates a draft GitHub Release for the tag,
2. builds installers on Windows, macOS and Linux (version taken from the tag) and uploads them
   together with the `latest*.yml` files used by auto-update,
3. publishes the release (as a pre-release when the tag contains `-`).

Artifacts: `Markly-Setup-<version>.exe` (Windows), `Markly-<version>-mac-universal.dmg`,
`Markly-<version>-linux-x86_64.AppImage`.

## Unsigned builds (current)

- **Windows:** SmartScreen shows "Windows protected your PC" → **More info → Run anyway**.
- **macOS:** the app is not notarized. Right-click the app → **Open**, or run
  `xattr -cr /Applications/Markly.app` once.
- **Linux:** `chmod +x Markly-*.AppImage` and run it.

## Turning on code signing later

Add these repository secrets (Settings → Secrets and variables → Actions). The workflow picks them up
automatically; no code change is needed.

| Secret                        | Platform        | What                                                                      |
| ----------------------------- | --------------- | ------------------------------------------------------------------------- |
| `CSC_LINK`                    | Windows / macOS | Base64 of the `.pfx` (Windows) or `.p12` (macOS Developer ID) certificate |
| `CSC_KEY_PASSWORD`            | Windows / macOS | Certificate password                                                      |
| `APPLE_ID`                    | macOS           | Apple ID email used for notarization                                      |
| `APPLE_APP_SPECIFIC_PASSWORD` | macOS           | App-specific password for that Apple ID                                   |
| `APPLE_TEAM_ID`               | macOS           | Developer team ID                                                         |

For notarization, also set `mac.notarize: true` in `apps/desktop/electron-builder.yml`.
Windows and macOS need separate certificates; run the jobs with the matching `CSC_LINK` per OS if
both are used.
