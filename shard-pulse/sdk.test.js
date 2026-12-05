import test from 'node:test';
import assert from 'node:assert/strict';
import { PACK_PRESETS, normalizePack } from './pack.js';
import { createPlatform } from './sdk.js';

test('official packs never instant-grant, even if a portal object exists', async () => {
  globalThis.y8Sdk = {
    showAd() {
      throw new Error('ads are off');
    },
  };
  globalThis.CrazyGames = {
    SDK: {
      ad: {
        requestAd() {
          throw new Error('basic launch must not request ads');
        },
      },
    },
  };
  try {
    for (const preset of [PACK_PRESETS.y8, PACK_PRESETS.cgBasic, PACK_PRESETS.itch]) {
      const sdk = createPlatform(normalizePack(preset));
      const result = await sdk.requestRewarded('double_run');
      assert.equal(result.ok, false);
    }
  } finally {
    delete globalThis.y8Sdk;
    delete globalThis.CrazyGames;
  }
});

test('lab preview may instant-grant', async () => {
  const sdk = createPlatform(normalizePack(PACK_PRESETS.lab));
  const result = await sdk.requestRewarded('double_run');
  assert.equal(result.ok, true);
  assert.equal(result.event, 'instant');
});

test('Y8 grants only after adViewed and not after dismiss or a missing SDK', async () => {
  const sdk = createPlatform(normalizePack({ ...PACK_PRESETS.y8, ADS_ENABLED: true }));
  const missing = await sdk.requestRewarded('double_run');
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, 'unavailable');

  let hooks = null;
  globalThis.y8Sdk = {
    showAd(opts) {
      hooks = opts;
    },
  };
  try {
    const dismissedPromise = sdk.requestRewarded('double_run');
    hooks.adDismissed();
    const dismissed = await dismissedPromise;
    assert.equal(dismissed.ok, false);
    assert.equal(dismissed.reason, 'skipped');

    const viewedPromise = sdk.requestRewarded('double_run');
    hooks.beforeReward(() => {});
    hooks.adViewed();
    const viewed = await viewedPromise;
    assert.equal(viewed.ok, true);
    assert.equal(viewed.event, 'adViewed');
  } finally {
    delete globalThis.y8Sdk;
  }
});
