import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  COORDINATED_LOOKS,
  MAX_SAVED_LOOKS,
  SLOTS,
  applyPresetLook,
  createWardrobeState,
  equipPiece,
  getEquippedSummary,
  identifyLook,
  loadSavedLook,
  randomizeOutfit,
  removeSavedLook,
  resetWardrobe,
  saveCurrentLook,
} from './logic.js';

test('default wardrobe starts with valid items across at least 4 slots and 3 coordinated looks exist', () => {
  assert.ok(SLOTS.length >= 4);
  assert.equal(COORDINATED_LOOKS.length, 3);
  const state = createWardrobeState();
  const summary = getEquippedSummary(state.outfit);
  assert.equal(summary.length, SLOTS.length);
  for (const row of summary) {
    assert.ok(CATALOG[row.slot].some((p) => p.id === row.id));
  }
  assert.equal(identifyLook(state.outfit).isCoordinated, true);
});

test('equipping items updates only the targeted slot and rejects invalid inputs', () => {
  const state = createWardrobeState();
  assert.equal(equipPiece(state, 'top', 'hoodie'), true);
  assert.equal(state.outfit.top, 'hoodie');
  assert.equal(state.outfit.bottom, 'skirt');
  assert.equal(identifyLook(state.outfit).isCoordinated, false);
  assert.equal(identifyLook(state.outfit).title, 'Custom Mix');

  assert.equal(equipPiece(state, 'top', 'nonexistent'), false);
  assert.equal(equipPiece(state, 'invalid-slot', 'hoodie'), false);
});

test('applying each coordinated preset matches all slots and identifies its title', () => {
  const state = createWardrobeState();
  for (const look of COORDINATED_LOOKS) {
    assert.equal(applyPresetLook(state, look.id), true);
    const info = identifyLook(state.outfit);
    assert.equal(info.matchedPresetId, look.id);
    assert.equal(info.title, look.name);
  }
});

test('reset restores the baseline coordinated look after mixing', () => {
  const state = createWardrobeState();
  randomizeOutfit(state, () => 0.99);
  resetWardrobe(state);
  assert.deepEqual(state.outfit, COORDINATED_LOOKS[0].outfit);
});

test('session lookbook saves immutable snapshots, respects max cap, loads, and removes looks', () => {
  const state = createWardrobeState();
  applyPresetLook(state, 'street-skate');
  const first = saveCurrentLook(state, 'My Skate Fit');
  equipPiece(state, 'top', 'hoodie');

  // Snapshot should stay untouched after further edits
  assert.equal(first.outfit.top, 'varsity');

  for (let i = 0; i < MAX_SAVED_LOOKS + 2; i++) {
    saveCurrentLook(state, `Look ${i}`);
  }
  assert.equal(state.savedLooks.length, MAX_SAVED_LOOKS);

  const targetId = state.savedLooks[0].id;
  assert.equal(loadSavedLook(state, targetId), true);
  assert.equal(removeSavedLook(state, targetId), true);
  assert.equal(state.savedLooks.length, MAX_SAVED_LOOKS - 1);
});
