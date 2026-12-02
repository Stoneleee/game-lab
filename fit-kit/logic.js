export const SLOTS = [
  { id: 'hair', label: 'Hair' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'accessory', label: 'Extras' },
];

export const CATALOG = {
  hair: [
    { id: 'bob', name: 'Cloud Bob', style: 'Café Chic', swatch: '#2b242a', desc: 'Chin-length rounded bob with soft bangs' },
    { id: 'buns', name: 'Twin Buns', style: 'Street Skate', swatch: '#3d2822', desc: 'High twin buns with gold pins' },
    { id: 'waves', name: 'Long Waves', style: 'Weekend Cozy', swatch: '#6d3b27', desc: 'Flowing waist-length auburn waves' },
  ],
  top: [
    { id: 'blouse', name: 'Ruffled Blouse', style: 'Café Chic', swatch: '#f5ebe0', desc: 'Puff sleeves with velvet neck bow' },
    { id: 'varsity', name: 'Varsity Jacket', style: 'Street Skate', swatch: '#1f4e5f', desc: 'Cropped bomber with raglan sleeves' },
    { id: 'hoodie', name: 'Knit Hoodie', style: 'Weekend Cozy', swatch: '#c96f4b', desc: 'Oversized longline hoodie with pocket' },
  ],
  bottom: [
    { id: 'skirt', name: 'Pleated Skirt', style: 'Café Chic', swatch: '#7c2d3b', desc: 'Flared A-line skirt with crisp pleats' },
    { id: 'cargo', name: 'Cargo Pants', style: 'Street Skate', swatch: '#596858', desc: 'Wide-leg utility pants with cuffed hems' },
    { id: 'denim', name: 'Cuffed Shorts', style: 'Weekend Cozy', swatch: '#4a6b8a', desc: 'High-waist belted denim shorts' },
  ],
  shoes: [
    { id: 'maryjanes', name: 'Mary Janes', style: 'Café Chic', swatch: '#2c1f24', desc: 'Buckled flats with tall ribbed socks' },
    { id: 'sneakers', name: 'Chunky Sneakers', style: 'Street Skate', swatch: '#e76f51', desc: 'Sculpted platform skate sneakers' },
    { id: 'boots', name: 'Combat Boots', style: 'Weekend Cozy', swatch: '#3c2f2f', desc: 'Mid-calf lace-up lug-sole boots' },
  ],
  accessory: [
    { id: 'none', name: 'Clean Minimal', style: 'Minimal', swatch: '#d6cfc2', desc: 'No extra accessories' },
    { id: 'beret', name: 'Beret & Pearls', style: 'Café Chic', swatch: '#9b2c3d', desc: 'Tilted wool beret + pearl studs' },
    { id: 'headphones', name: 'Cans & Scarf', style: 'Street Skate', swatch: '#e9c46a', desc: 'Studio headphones + knit scarf' },
    { id: 'tote', name: 'Shades & Tote', style: 'Weekend Cozy', swatch: '#2a9d8f', desc: 'Cat-eye sunglasses + canvas tote' },
  ],
};

export const COORDINATED_LOOKS = [
  {
    id: 'cafe-chic',
    name: 'Café Chic',
    tagline: 'Tailored silhouettes, pleats, and a Parisian beret.',
    backdrop: 'cream',
    outfit: {
      hair: 'bob',
      top: 'blouse',
      bottom: 'skirt',
      shoes: 'maryjanes',
      accessory: 'beret',
    },
  },
  {
    id: 'street-skate',
    name: 'Street Skate',
    tagline: 'Cropped varsity layers, wide cargos, and chunky platforms.',
    backdrop: 'sage',
    outfit: {
      hair: 'buns',
      top: 'varsity',
      bottom: 'cargo',
      shoes: 'sneakers',
      accessory: 'headphones',
    },
  },
  {
    id: 'weekend-cozy',
    name: 'Weekend Cozy',
    tagline: 'Oversized knit drape, belted denim, and lug-sole boots.',
    backdrop: 'terracotta',
    outfit: {
      hair: 'waves',
      top: 'hoodie',
      bottom: 'denim',
      shoes: 'boots',
      accessory: 'tote',
    },
  },
];

export const MAX_SAVED_LOOKS = 6;

export function createWardrobeState() {
  return {
    outfit: { ...COORDINATED_LOOKS[0].outfit },
    activeSlot: 'top',
    backdrop: COORDINATED_LOOKS[0].backdrop,
    savedLooks: [],
    nextSaveId: 1,
  };
}

export function equipPiece(state, slot, itemId) {
  const list = CATALOG[slot];
  if (!list) return false;
  if (!list.some((item) => item.id === itemId)) return false;
  state.outfit[slot] = itemId;
  return true;
}

export function applyPresetLook(state, presetId) {
  const preset = COORDINATED_LOOKS.find((l) => l.id === presetId);
  if (!preset) return false;
  state.outfit = { ...preset.outfit };
  state.backdrop = preset.backdrop;
  return true;
}

export function resetWardrobe(state) {
  state.outfit = { ...COORDINATED_LOOKS[0].outfit };
  state.backdrop = COORDINATED_LOOKS[0].backdrop;
  return state;
}

export function randomizeOutfit(state, rng = Math.random) {
  for (const slot of SLOTS) {
    const items = CATALOG[slot.id];
    const pick = items[Math.floor(rng() * items.length)];
    state.outfit[slot.id] = pick.id;
  }
  return state;
}

export function identifyLook(outfit) {
  for (const preset of COORDINATED_LOOKS) {
    const matches = SLOTS.every((s) => outfit[s.id] === preset.outfit[s.id]);
    if (matches) {
      return {
        matchedPresetId: preset.id,
        title: preset.name,
        subtitle: preset.tagline,
        isCoordinated: true,
      };
    }
  }
  // Tally dominant style tag
  const counts = {};
  for (const s of SLOTS) {
    const item = CATALOG[s.id].find((p) => p.id === outfit[s.id]);
    if (item && item.style !== 'Minimal') {
      counts[item.style] = (counts[item.style] || 0) + 1;
    }
  }
  const topStyle = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Eclectic';
  return {
    matchedPresetId: null,
    title: 'Custom Mix',
    subtitle: `Original mix leaning ${topStyle}.`,
    isCoordinated: false,
  };
}

export function getEquippedSummary(outfit) {
  return SLOTS.map((slot) => {
    const piece = CATALOG[slot.id].find((p) => p.id === outfit[slot.id]);
    return {
      slot: slot.id,
      slotLabel: slot.label,
      id: piece?.id ?? '',
      name: piece?.name ?? 'Unknown',
      desc: piece?.desc ?? '',
    };
  });
}

export function saveCurrentLook(state, label) {
  const info = identifyLook(state.outfit);
  const entry = {
    id: state.nextSaveId++,
    label: label || `${info.title} #${state.savedLooks.length + 1}`,
    backdrop: state.backdrop,
    outfit: { ...state.outfit },
  };
  if (state.savedLooks.length >= MAX_SAVED_LOOKS) {
    state.savedLooks.shift();
  }
  state.savedLooks.push(entry);
  return entry;
}

export function loadSavedLook(state, saveId) {
  const found = state.savedLooks.find((s) => s.id === saveId);
  if (!found) return false;
  state.outfit = { ...found.outfit };
  state.backdrop = found.backdrop;
  return true;
}

export function removeSavedLook(state, saveId) {
  const idx = state.savedLooks.findIndex((s) => s.id === saveId);
  if (idx === -1) return false;
  state.savedLooks.splice(idx, 1);
  return true;
}
