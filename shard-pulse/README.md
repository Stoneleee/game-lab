# SHARD PULSE

Thirty-second neon arena. One core, four packs. Clear the Pulse Core by filling all 15 nodes (63/63). Lifetime shards are a stat, not a win gate.

## Play the lab source

From this folder:

```bash
python3 -m http.server 8765
```

Open `http://127.0.0.1:8765/`. This boot is the lab pack: Claim / Convert rewards resolve immediately, and the `←` link back to the lab stays.

## Build the packs

```bash
node pack-build.mjs
```

| Folder | Platform | Ads | Watch Ad | Instant grant | Lab link |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `dist-y8/` | Y8 | off until a real SDK is wired | hidden | no | hidden |
| `dist-cg-basic/` | CrazyGames Basic | off | never | no | hidden |
| `dist-itch/` | itch.io | none | never | no | hidden |
| `dist-lab/` | lab / Pages | n/a | hidden (Claim preview) | yes, on the ad API only | kept |

Each dist folder is static. Serve that folder, not the repo root:

```bash
python3 -m http.server 8765 --directory dist-y8
python3 -m http.server 8766 --directory dist-cg-basic
python3 -m http.server 8767 --directory dist-itch
python3 -m http.server 8768 --directory dist-lab
```

`dist-*/pack-config.js` sets `window.__SHARD_PULSE_PACK__` before the module loads. Official configs force `INSTANT_GRANT` off and remove the lab link from `index.html`.

## Y8 ads

This repo does not contain the official Y8 SDK. `dist-y8` ships with `ADS_ENABLED: false`, so 2X and +15s use Claim (3 and 5 per save) and then Convert. The laser trial is one Claim. No Watch Ad button is shown.

When a real `y8Sdk.showAd({ type: 'reward' })` is available, set `ADS_ENABLED: true` in the Y8 preset and rebuild. Rewards grant only inside `adViewed`. Dismiss, failure, and a missing SDK grant nothing. Do not invent a stand-in SDK.

CrazyGames Full is not built. The `adFinished` switch exists in code and stays unused while `ADS_ENABLED` is false.

## Tests

```bash
node --check sim.js main.js skills.js sdk.js renderer.js audio.js pack.js rewards.js pack-build.mjs
node --test sim.test.js rewards.test.js sdk.test.js
```

## v1 rules that replaced the demo

- Clear once, at 63/63. Then an ENDLESS chase. No prestige.
- Pause has RESUME and END RUN. The in-run skill tree is a preview: RESUME RUN, no purchases, no 2X, no laser trial.
- 2X must be resolved before upgrades. It doubles only the unspent run packet.
- +15s no longer requires Overdrive. The prompt stays up for 6 seconds. Skip or timeout settles with no bonus.
- The laser trial is stored in the save and cannot be claimed twice.
- Player-facing copy is English. Privacy Policy and Credits are in settings.
