# Steam desktop integration

App ID: `5595200`.

## Current scope

- Steam identity and ownership checks run only in Electron's main process.
- The renderer remains sandboxed, with context isolation and no Node integration.
- Steam launch failures stop startup; they never silently load a different user's save.
- Progress, discoveries, controls, preferences, loadout and endless resumes use an
  atomic versioned file. The previous valid file is retained as a local backup.
- Browser builds retain localStorage. Standalone desktop migrates its previous
  localStorage once; Steam users explicitly import old saves through the Saves menu.
- Steam accounts also use separate Chromium session partitions (including replays).
- Replays are local only. Multiplayer, achievements, overlay and dynamic Cloud sync
  are not integrated in this step.

## Development

Keep Steam running under an account with a license for this app.

```
npm run steam:check
npm run build
npm run desktop:steam
```

`desktop:start` and `desktop:dev` remain standalone unless `CHARSET_STEAM=1`
or Steam supplies `SteamAppId`. A build launched from Steam selects Steam mode.
Set the Steam launch option arguments to `--steam` as an explicit additional guard.

The pinned `steamworks.js` package includes matching native binaries and its
redistributable DLL. Packaging unpacks the native module and includes the matching
DLL beside the executable. Do not replace that DLL independently with another SDK
version. The downloaded SDK can be used for SteamPipe tools; it is not committed.
No Web API key, publisher credentials or `steam_appid.txt` is shipped.

## Windows Auto-Cloud configuration

After testing a build installed and launched through Steam, configure:

| Setting | Value |
| --- | --- |
| Byte quota per user | `67108864` (64 MiB) |
| Number of files | `10` |
| Root | `WinAppDataRoaming` |
| Subdirectory | `Charset/SteamSaves/{64BitSteamID}` |
| Pattern | `state.json` |
| OS Restriction | `Cross-Platform` |
| Recursive | Off |

Save and publish the Steamworks settings. Leave Dynamic Cloud Sync disabled.
For future native Linux/macOS builds, add the corresponding root overrides first.
Do not sync Chromium profiles, the `backups` subdirectory or the entire AppData tree.

The first version intentionally uses a single atomic profile so imports, resets and
multiple entry updates cannot be partially synchronized. The file limit is 32 MiB;
the suggested cloud quota leaves room for metadata. Very large collections of endless
snapshots may eventually warrant separate transactional files.

Default Steam file: `%APPDATA%/Charset/SteamSaves/<SteamID64>/state.json`.
Standalone file: `<Electron userData>/LocalSaves/state.json`.
`CHARSET_USER_DATA` overrides the root for isolated automated tests; Auto-Cloud does
not follow this override. Files contain a SHA-256 integrity checksum, not anti-cheat.

The game reads on startup and writes locally during play. Steam handles uploads and
downloads around sessions; it does not merge divergent progress. Keep Steam's conflict
selection and local backups. Missing primary files are treated as an empty profile,
not resurrected from a stale backup. Damaged files can recover from a valid backup;
unsupported future versions stop loading to prevent accidental downgrade.

## Verification

```
npm run test:desktop-storage
node scripts/test-steam-desktop.mjs --playwright=<path-to-playwright/index.mjs>
```

The desktop test uses a temporary profile and does not touch real player saves.
Validate cloud upload/download on two Steam installations before marking Cloud ready.
An SDK initialization check or a local executable launch alone does not verify Cloud.

Verified locally: Electron 44.4.3 initializes App 5595200 using the current Steam
account; both the development executable and Windows packaged executable pass the
settings-write / close / restart smoke test. Cloud backend publishing and a
second-device sync test remain manual steps.

References:
- https://partner.steamgames.com/doc/features/cloud
- https://partner.steamgames.com/doc/store/testing
- https://github.com/ceifa/steamworks.js
