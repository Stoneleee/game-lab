// PlatformSDK abstraction for itch.io / CrazyGames / Poki rewarded & gameplay hooks.
// In Demo Preview mode, rewarded actions resolve smoothly without external ad networks.

export const PlatformSDK = {
  mode: 'demo',

  gameplayStart() {
    if (window.CrazyGames?.SDK?.game?.gameplayStart) {
      try { window.CrazyGames.SDK.game.gameplayStart(); } catch {}
    }
  },

  gameplayStop() {
    if (window.CrazyGames?.SDK?.game?.gameplayStop) {
      try { window.CrazyGames.SDK.game.gameplayStop(); } catch {}
    }
  },

  happytime() {
    if (window.CrazyGames?.SDK?.game?.happytime) {
      try { window.CrazyGames.SDK.game.happytime(); } catch {}
    }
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
    // Demo mode: grant reward immediately so reviewers can test all UX placements
    return Boolean(placement);
  },
};
