# Steam desktop integration

App ID: `5595200`.
Windows Depot ID: `5595201`.

Windows builds include the battle tracks registered in `src/audio/music.ts`.
Run `node scripts/check-steam-content.mjs` after packaging. The uploader also runs
this check to reject extra MP3s, missing or stale tracks, outdated desktop entry
points and missing co-op files.

## Upload a Windows build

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
- Replays are local only. Achievements, overlay and dynamic Cloud sync are not
  integrated. Steam room-code cooperative play is available as described below.

## Steam cooperative play (first version)

Steam-mode desktop clients use native friends-only lobbies and a numeric lobby
ID as the room code. Add each other as Steam friends, create a room under
Multiplayer, copy its code, and have the other player join with that code.
No external HTTP server, public port or HTTPS tunnel is required by this path.
Each player still needs a license for App 5595200. Browser direct co-op is unchanged;
it is a separate transport, not cross-play with Steam rooms.

The installed steamworks.js 0.4.0 exposes legacy ISteamNetworking P2P, not the newer
ISteamNetworkingSockets/Messages APIs. This version uses reliable P2P packets
(including Steam's default legacy relay fallback); it does not claim a modern SDR
integration. The native transport is isolated in `electron/steam-coop.cjs` so it
can be replaced when a supported binding is available. Friend invite callbacks,
overlay invitations, host migration and persistent multiplayer saves are not yet
implemented. Any admitted player leaving ends the room, matching direct co-op.

The host simulation runs in a Node worker using the same CoopRoom and battle core.
The renderer only gets a restricted IPC request/event bridge; it never loads the
native Steam binding. Steam peer IDs select actors, not renderer-supplied IDs.
Only current room members can submit requests. Lobby metadata pins the simulation
bundle hash. Ordered snapshot fragmentation has per-message size limits, per-peer
queues, room fencing and timeouts; heartbeats close abandoned rooms after 30 seconds.
This is not anti-cheat: local unlock claims remain trusted, and a malicious lobby
member can still disrupt their own room. Keep the room limited to trusted friends.

Build the worker with `npm run steam:host` (automatic for desktop:steam/pack/dist).
Generated runtime files under `electron/generated` are ignored by Git and included
in desktop packages. Upload checks reject packages missing the worker/runtime.

Tests:

```text
npm run test:steam-coop
node scripts/test-steam-lobby.mjs --playwright=<path-to-playwright/index.mjs>
```

The automated suite uses mocked Steam delivery with real worker simulation and
independent battle replicas, including ownership rejection and four-player rooms.
The lobby smoke uses the real Steam account/API, an isolated save profile and the
actual UI. It verifies creation, copy and leave, not two-account connectivity.
Before release, test two licensed accounts on separate machines using the same
build: join, independent loadouts, deploy/upgrade/erase permissions, wave progression,
pause, resync, disconnect and room shutdown. Do not mark Internet co-op verified
solely on the single-account smoke or fake-network tests.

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

## Achievements

Run `node scripts/achievement-assets.mjs --playwright=<path-to-playwright/index.mjs> --browser=<browser-executable>`
to regenerate the in-game icons and `logs/steam-achievements/`. In the Steamworks achievement editor,
configure the game's languages, then import both CSVs and the achieved/unachieved PNGs together.
Check the pending changes against `src/data/achievements.json` before saving and publishing.
Use a test account to verify the API names in a new packaged test build. Do not test on an account
where the unlocks should be preserved. The script does not access Steam.

The game records eligible clears locally in the browser or desktop partition, separately from imported saves.
Each launch reconciles unlocked IDs with Steam. No achievements are cleared on profile import or reset.
Run `npm run test:achievements` for threshold, replay, debug and Steam bridge tests.

## Debug Tools

Packaged desktop builds disable debug settings, complete/unlock-all buttons and
DevTools. The former `--debug-tools` launch option no longer grants access.
Development builds retain access; production web builds hide these tools.
Saved debug preferences cannot enable tools without this runtime capability.
Historical debug replay commands remain intact; multiplayer still denies debug
commands regardless of the launch flag. This is an entry gate, not anti-cheat.

## Store Images

With the Vite dev server running, export local Steam artwork using the trailer's
Electron capture setup:

```powershell
node scripts/render-trailer.mjs --store-assets=logs/steam-store-focus "--audio=<Chars.mp3>" "--ffmpeg=<ffmpeg.exe>" "--playwright=<playwright/index.mjs>"
```

The export writes four capsule sizes, five cropped 1920x1080 gameplay captures,
and an alternate DEL warning capture. The half-health DEL screenshot shows the
live sweep logic on rows 2 and 6. The capture uses an isolated profile and never
uploads anything.

To export the library capsule, header, hero, transparent logos, and Steam app and
shortcut icons, use `--library-assets=logs/steam-library` in place of
`--store-assets`. The library export does not require the audio or FFmpeg options.

## Verification

```
npm run test:desktop-storage
node scripts/test-steam-desktop.mjs --playwright=<path-to-playwright/index.mjs>
node scripts/test-steam-desktop.mjs --executable=release/win-unpacked/Charset.exe --playwright=<path-to-playwright/index.mjs>
```

The desktop test uses a temporary profile and does not touch real player saves.
The packaged test also plays each track muted and checks that debug launch flags are ignored.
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
