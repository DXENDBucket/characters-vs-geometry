# Steam desktop integration

App ID: `5595200`.
Windows Depot ID: `5595201`.

Background music is temporarily excluded from all packaged desktop releases pending
distribution clearance. Packaged playback is disabled without requesting missing
tracks; synthesized sound effects and browser/local development music are unchanged.
The upload script rejects old packages still containing `dist/audio/*.mp3`.
Already uploaded builds (including 26590746) still contain the previous soundtrack;
replace the build on every distributed branch before inviting external testers.

## Upload a Windows test build

Run from the repository in your own PowerShell terminal:

```powershell
npm run desktop:pack
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/steam-upload.ps1
```

The upload script defaults to the downloaded SDK under
`~/Downloads/steamworks_sdk_165/sdk/tools/ContentBuilder/builder/steamcmd.exe`.
Pass `-SteamCmdPath` to use another SDK location. It prompts for the login name;
SteamCMD itself handles the password and Steam Guard. Never put credentials in
the VDF, source control or chat. SteamCMD may retain login state in the SDK folder,
which stays outside the repository.

`steam/app_build_5595200.vdf` uploads only `release/win-unpacked`, not the installer,
repository, saves or SDK. Upload logs and cache remain under ignored `release/`.
No `SetLive` is configured: uploading does not change any branch automatically.
Check SteamCMD for a successful BuildID and confirm it on SteamPipe > Builds.

In Steamworks, configure and publish a Windows launch option with executable
`Charset.exe`, arguments `--steam`, and the working directory left at the install
root. Ensure Depot 5595201 belongs to the developer's Developer Comp package.
Create a password-protected test branch, assign the uploaded build to it, and
select that branch in Steam's game Properties > Betas. Install and launch from
Steam, change a setting or make progress, then exit normally and wait for Cloud
sync. Verify download on another Steam installation without manually deleting
the original save. Local SDK initialization alone does not verify Auto-Cloud.

SteamPipe reference: https://partner.steamgames.com/doc/sdk/uploading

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
