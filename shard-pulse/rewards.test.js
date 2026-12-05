import test from 'node:test';
import assert from 'node:assert/strict';
import { PACK_PRESETS, normalizePack } from './pack.js';
import {
  FREE_CLAIM_LIMITS,
  OT_PROMPT_MS,
  buildRewardOffer,
  claimsRemaining,
  convertCost2X,
  convertCostOvertime,
  countLevelsBought,
  countNodesUnlocked,
  hudDisplay,
  isCoreClear,
  overtimeAutoSkipAt,
  overtimeRemainingMs,
  progressRatio,
  shouldDeferOvertimeAutoSkip,
} from './rewards.js';
import { SKILL_NODES, createInitialLevels } from './skills.js';

test('convert costs use the approved floors', () => {
  assert.equal(convertCost2X(0), 5);
  assert.equal(convertCost2X(10), 5);
  assert.equal(convertCost2X(40), 10);
  assert.equal(convertCost2X(1000), 250);
  assert.equal(convertCostOvertime(0), 8);
  assert.equal(convertCostOvertime(10), 8);
  assert.equal(convertCostOvertime(100), 15);
  assert.equal(convertCostOvertime(1000), 150);
});

test('progress counts bought levels and unlocked nodes, and clear is 63/63', () => {
  const levels = createInitialLevels();
  assert.equal(countLevelsBought(levels), 0);
  assert.equal(countNodesUnlocked(levels), 0);
  assert.equal(isCoreClear(levels), false);
  levels.C0 = 2;
  levels.B1 = 1;
  assert.equal(countLevelsBought(levels), 3);
  assert.equal(countNodesUnlocked(levels), 2);
  assert.equal(progressRatio(levels), 3 / 63);
  for (const node of SKILL_NODES) levels[node.id] = node.maxLevel;
  assert.equal(countLevelsBought(levels), 63);
  assert.equal(countNodesUnlocked(levels), 15);
  assert.equal(isCoreClear(levels), true);
});

test('free claims decrement to zero and laser never converts', () => {
  const used = { double: 0, overtime: 0, laser: 0 };
  assert.equal(claimsRemaining(used, 'double'), FREE_CLAIM_LIMITS.double);
  used.double = 3;
  used.overtime = 5;
  used.laser = 1;
  assert.equal(claimsRemaining(used, 'double'), 0);
  assert.equal(claimsRemaining(used, 'overtime'), 0);
  assert.equal(claimsRemaining(used, 'laser'), 0);

  const laser = buildRewardOffer({
    kind: 'laser',
    pack: normalizePack(PACK_PRESETS.itch),
    claimsLeft: 0,
    preRunBank: 9999,
    runShards: 400,
  });
  assert.equal(laser.visible, false);
  assert.equal(laser.actions.some((action) => action.type === 'convert'), false);
});

test('ads-off packs hide Watch Ad; a poor bank hides Convert', () => {
  for (const preset of [PACK_PRESETS.y8, PACK_PRESETS.cgBasic, PACK_PRESETS.itch, PACK_PRESETS.lab]) {
    const offer = buildRewardOffer({
      kind: 'double',
      pack: normalizePack(preset),
      claimsLeft: 2,
      preRunBank: 100,
      runShards: 40,
    });
    assert.equal(offer.actions.some((action) => action.type === 'watch'), false);
    assert.equal(offer.actions.some((action) => action.type === 'claim'), true);
  }

  const poor = buildRewardOffer({
    kind: 'double',
    pack: normalizePack(PACK_PRESETS.itch),
    claimsLeft: 0,
    preRunBank: 4,
    runShards: 100,
  });
  assert.equal(poor.visible, false);

  const convert = buildRewardOffer({
    kind: 'overtime',
    pack: normalizePack(PACK_PRESETS.cgBasic),
    claimsLeft: 0,
    preRunBank: 8,
    runShards: 10,
  });
  assert.equal(convert.visible, true);
  assert.equal(convert.actions.some((action) => action.type === 'convert'), true);
  assert.equal(convert.actions.some((action) => action.type === 'watch'), false);
});

test('Y8 with ads shows Watch Ad plus Convert and never a free Claim', () => {
  const pack = normalizePack({ ...PACK_PRESETS.y8, ADS_ENABLED: true });
  assert.equal(pack.adsEnabled, true);
  assert.equal(pack.adSuccessEvent, 'adViewed');
  assert.equal(pack.instantGrant, false);
  assert.equal(pack.showLabLink, false);

  const offer = buildRewardOffer({
    kind: 'double',
    pack,
    claimsLeft: 3,
    preRunBank: 100,
    runShards: 40,
  });
  assert.deepEqual(
    offer.actions.map((action) => action.type),
    ['watch', 'convert', 'skip'],
  );
  assert.equal(offer.blocksPurchases, true);

  const laser = buildRewardOffer({
    kind: 'laser',
    pack,
    claimsLeft: 1,
    preRunBank: 999,
    runShards: 40,
  });
  assert.deepEqual(
    laser.actions.map((action) => action.type),
    ['watch', 'skip'],
  );
});

test('official packs cannot instant-grant or keep the lab link', () => {
  for (const preset of [PACK_PRESETS.y8, PACK_PRESETS.cgBasic, PACK_PRESETS.itch]) {
    const pack = normalizePack(preset);
    assert.equal(pack.instantGrant, false);
    assert.equal(pack.showLabLink, false);
  }
  const lab = normalizePack(PACK_PRESETS.lab);
  assert.equal(lab.instantGrant, true);
  assert.equal(lab.showLabLink, true);
  assert.equal(lab.platform, 'lab');
});

test('overtime auto-Skip waits a full prompt window from shownAt', () => {
  const shownAt = 1000;
  assert.equal(overtimeAutoSkipAt(shownAt, 1000, OT_PROMPT_MS), 7000);
  assert.equal(overtimeRemainingMs(shownAt, 1000, OT_PROMPT_MS), 6000);
  assert.equal(overtimeRemainingMs(shownAt, 5503, OT_PROMPT_MS), 1497);
  assert.equal(overtimeRemainingMs(shownAt, 7000, OT_PROMPT_MS), 0);
  assert.equal(overtimeRemainingMs(shownAt, 8000, OT_PROMPT_MS), 0);
  // Early fire must leave a remainder; do not skip yet.
  assert.ok(overtimeRemainingMs(shownAt, shownAt + 5513, OT_PROMPT_MS) > 0);
});

test('overtime auto-Skip defers while rewardBusy or overlays are open', () => {
  assert.equal(shouldDeferOvertimeAutoSkip({}), false);
  assert.equal(shouldDeferOvertimeAutoSkip({ rewardBusy: true }), true);
  assert.equal(shouldDeferOvertimeAutoSkip({ settingsOpen: true }), true);
  assert.equal(shouldDeferOvertimeAutoSkip({ legalOpen: true }), true);
  assert.equal(
    shouldDeferOvertimeAutoSkip({ rewardBusy: false, settingsOpen: false, legalOpen: false }),
    false,
  );
});

test('hudDisplay uses lastRunSummary.shards after settle and runShards mid-run', () => {
  const mid = {
    phase: 'arena',
    inRunTreeOpen: false,
    runShards: 37,
    shards: 103,
    lastRunSummary: null,
  };
  assert.deepEqual(hudDisplay(mid), { run: 37, bank: 103 });

  const preview = {
    phase: 'arena',
    inRunTreeOpen: true,
    runShards: 37,
    shards: 103,
    lastRunSummary: { shards: 74 },
  };
  assert.deepEqual(hudDisplay(preview), { run: 37, bank: 103 });

  const settle = {
    phase: 'tree',
    inRunTreeOpen: false,
    runShards: 37,
    shards: 131,
    lastRunSummary: { shards: 74 },
  };
  assert.deepEqual(hudDisplay(settle), { run: 74, bank: 131 });
});
