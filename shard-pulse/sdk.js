// v2 PlatformSDK abstraction for itch.io / CrazyGames SDK v3 / Poki / Demo fallback.
// Guarantees safe no-op or demo preview behavior when hosted outside ad portals.

export const PlatformSDK = {
  platform: 'demo',
  initialized: false,

  async init() {
    if (this.initialized) return this.platform;
    this.initialized = true;
    if (window.CrazyGames?.SDK) {
      this.platform = 'crazygames';
      try {
        await window.CrazyGames.SDK.init?.();
      } catch {}
    } else if (window.PokiSDK) {
      this.platform = 'poki';
      try {
        await window.PokiSDK.init?.();
      } catch {}
    } else {
      this.platform = 'demo';
    }
    return this.platform;
  },

  loadingStart() {
    try {
      window.CrazyGames?.SDK?.game?.loadingStart?.();
    } catch {}
  },

  loadingStop() {
    try {
      window.CrazyGames?.SDK?.game?.loadingStop?.();
      window.PokiSDK?.gameLoadingFinished?.();
    } catch {}
  },

  gameplayStart() {
    try {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
      window.PokiSDK?.gameplayStart?.();
    } catch {}
  },

  gameplayStop() {
    try {
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
      window.PokiSDK?.gameplayStop?.();
    } catch {}
  },

  happytime() {
    try {
      window.CrazyGames?.SDK?.game?.happytime?.();
      window.PokiSDK?.happyTime?.(0.8);
    } catch {}
  },

  async requestMidroll() {
    if (window.CrazyGames?.SDK?.ad?.requestAd) {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd('midgame', {
          adFinished: () => resolve(true),
          adError: () => resolve(false),
        });
      });
    }
    return true;
  },

  async requestRewarded(placement) {
    if (window.CrazyGames?.SDK?.ad?.requestAd) {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd('rewarded', {
          adFinished: () => resolve(true),
          adError: () => resolve(false),
        });
      });
    }
    if (window.PokiSDK?.rewardedBreak) {
      try {
        return Boolean(await window.PokiSDK.rewardedBreak());
      } catch {
        return false;
      }
    }
    // Demo mode: grant reward immediately so reviewers can inspect UX placements
    return Boolean(placement);
  },
};
