// Pack policy for SHARD PULSE. One core, four boot configs.
// Official packs must never instant-grant. Lab may.
// Y8 rewarded ads stay off until a real y8Sdk is present and ADS_ENABLED is flipped.

export const PACK_PRESETS = {
  lab: {
    PLATFORM: 'lab',
    ADS_ENABLED: false,
    AD_SUCCESS_EVENT: 'adViewed',
    REWARD_ALT: 'free_claim_then_convert',
    INSTANT_GRANT: true,
    SHOW_LAB_LINK: true,
  },
  y8: {
    PLATFORM: 'y8',
    ADS_ENABLED: false,
    AD_SUCCESS_EVENT: 'adViewed',
    REWARD_ALT: 'free_claim_then_convert',
    INSTANT_GRANT: false,
    SHOW_LAB_LINK: false,
  },
  cgBasic: {
    PLATFORM: 'crazygames',
    ADS_ENABLED: false,
    AD_SUCCESS_EVENT: 'adFinished',
    REWARD_ALT: 'free_claim_then_convert',
    INSTANT_GRANT: false,
    SHOW_LAB_LINK: false,
  },
  itch: {
    PLATFORM: 'itch',
    ADS_ENABLED: false,
    AD_SUCCESS_EVENT: 'adViewed',
    REWARD_ALT: 'free_claim_then_convert',
    INSTANT_GRANT: false,
    SHOW_LAB_LINK: false,
  },
};

const PLATFORMS = new Set(['y8', 'crazygames', 'itch', 'lab']);

export function normalizePack(raw) {
  const source = raw && typeof raw === 'object' ? raw : PACK_PRESETS.lab;
  const platform = PLATFORMS.has(source.PLATFORM) ? source.PLATFORM : 'lab';
  const official = platform !== 'lab';
  const adsRequested = Boolean(source.ADS_ENABLED);
  const adsEnabled = official && adsRequested && (platform === 'y8' || platform === 'crazygames');
  const adSuccessEvent = platform === 'crazygames' ? 'adFinished' : 'adViewed';
  return {
    platform,
    adsEnabled,
    adSuccessEvent,
    rewardAlt: 'free_claim_then_convert',
    instantGrant: official ? false : source.INSTANT_GRANT !== false,
    showLabLink: official ? false : source.SHOW_LAB_LINK !== false,
  };
}

export function resolvePack(globalObj = globalThis) {
  const injected = globalObj && globalObj.__SHARD_PULSE_PACK__;
  if (injected && typeof injected === 'object') return normalizePack(injected);
  return normalizePack(PACK_PRESETS.lab);
}
