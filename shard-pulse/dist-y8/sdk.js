// Pack-aware platform adapter.
// Lab may instant-grant for preview. Official packs never do.
// Y8 grants only on the official adViewed callback, and only when ADS_ENABLED
// and window.y8Sdk.showAd already exist. This file does not load or invent an SDK.
// CrazyGames Basic never requests ads. adFinished is reserved and unused in v1.
// itch.io does not embed a portal ad SDK.

import { resolvePack } from './pack.js';

const AD_WAIT_MS = 120000;

function finishOnce(resolve) {
  let done = false;
  return (result) => {
    if (done) return;
    done = true;
    resolve(result);
  };
}

export function createPlatform(pack = resolvePack()) {
  return {
    pack,
    initialized: false,

    async init() {
      if (this.initialized) return this.pack.platform;
      this.initialized = true;
      if (this.pack.platform === 'crazygames') {
        try {
          await globalThis.CrazyGames?.SDK?.init?.();
        } catch {
          /* portal module missing or rejected — keep playing */
        }
      }
      return this.pack.platform;
    },

    loadingStart() {
      if (this.pack.platform !== 'crazygames') return;
      try {
        globalThis.CrazyGames?.SDK?.game?.loadingStart?.();
      } catch {
        /* ignore */
      }
    },

    loadingStop() {
      if (this.pack.platform !== 'crazygames') return;
      try {
        globalThis.CrazyGames?.SDK?.game?.loadingStop?.();
      } catch {
        /* ignore */
      }
    },

    gameplayStart() {
      if (this.pack.platform !== 'crazygames') return;
      try {
        globalThis.CrazyGames?.SDK?.game?.gameplayStart?.();
      } catch {
        /* ignore */
      }
    },

    gameplayStop() {
      if (this.pack.platform !== 'crazygames') return;
      try {
        globalThis.CrazyGames?.SDK?.game?.gameplayStop?.();
      } catch {
        /* ignore */
      }
    },

    happytime() {
      if (this.pack.platform !== 'crazygames') return;
      try {
        globalThis.CrazyGames?.SDK?.game?.happytime?.();
      } catch {
        /* ignore */
      }
    },

    async requestRewarded() {
      if (this.pack.platform === 'lab' && this.pack.instantGrant) {
        return { ok: true, event: 'instant' };
      }
      if (!this.pack.adsEnabled || this.pack.instantGrant) {
        return { ok: false, reason: 'unavailable' };
      }
      if (this.pack.platform === 'y8' && this.pack.adSuccessEvent === 'adViewed') {
        return requestY8Reward();
      }
      if (this.pack.platform === 'crazygames' && this.pack.adSuccessEvent === 'adFinished') {
        return requestCrazyGamesReward();
      }
      return { ok: false, reason: 'unavailable' };
    },
  };
}

function requestY8Reward() {
  const sdk = globalThis.y8Sdk;
  if (!sdk || typeof sdk.showAd !== 'function') {
    return Promise.resolve({ ok: false, reason: 'unavailable' });
  }
  return new Promise((resolve) => {
    const finish = finishOnce(resolve);
    const timer = setTimeout(() => finish({ ok: false, reason: 'failed' }), AD_WAIT_MS);
    const done = (result) => {
      clearTimeout(timer);
      finish(result);
    };
    try {
      sdk.showAd({
        type: 'reward',
        beforeReward(showAdFn) {
          try {
            showAdFn();
          } catch {
            done({ ok: false, reason: 'failed' });
          }
        },
        adViewed() {
          done({ ok: true, event: 'adViewed' });
        },
        adDismissed() {
          done({ ok: false, reason: 'skipped' });
        },
      });
    } catch {
      done({ ok: false, reason: 'failed' });
    }
  });
}

function requestCrazyGamesReward() {
  const requestAd = globalThis.CrazyGames?.SDK?.ad?.requestAd;
  if (typeof requestAd !== 'function') {
    return Promise.resolve({ ok: false, reason: 'unavailable' });
  }
  return new Promise((resolve) => {
    const finish = finishOnce(resolve);
    const timer = setTimeout(() => finish({ ok: false, reason: 'failed' }), AD_WAIT_MS);
    const done = (result) => {
      clearTimeout(timer);
      finish(result);
    };
    try {
      requestAd('rewarded', {
        adStarted() {},
        adFinished() {
          done({ ok: true, event: 'adFinished' });
        },
        adError() {
          done({ ok: false, reason: 'failed' });
        },
      });
    } catch {
      done({ ok: false, reason: 'failed' });
    }
  });
}

export const PlatformSDK = createPlatform(resolvePack());
