import {
  CATALOG,
  COORDINATED_LOOKS,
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

const stageBackdrop = document.getElementById('stage-backdrop');
const lookBadge = document.getElementById('look-badge');
const characterMount = document.getElementById('character-mount');
const presetsRow = document.getElementById('presets-row');
const slotTabs = document.getElementById('slot-tabs');
const piecesGrid = document.getElementById('pieces-grid');
const savedList = document.getElementById('saved-list');

const btnShowLook = document.getElementById('btn-show-look');
const btnShuffle = document.getElementById('btn-shuffle');
const btnReset = document.getElementById('btn-reset');
const btnSave = document.getElementById('btn-save');

const showModal = document.getElementById('show-modal');
const modalTitle = document.getElementById('modal-title');
const modalSubtitle = document.getElementById('modal-subtitle');
const modalPreview = document.getElementById('modal-preview');
const summaryList = document.getElementById('summary-list');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnModalSave = document.getElementById('btn-modal-save');
const btnModalDone = document.getElementById('btn-modal-done');

const state = createWardrobeState();

function renderHairBack(hair) {
  if (hair === 'bob') {
    return `
      <path d="M84 96 C82 54 178 54 176 96 C178 124 168 140 156 142 L104 142 C92 140 82 124 84 96 Z"
        fill="#2b242a" stroke="#1b151a" stroke-width="2.5" stroke-linejoin="round"/>
    `;
  }
  if (hair === 'buns') {
    return `
      <circle cx="90" cy="58" r="21" fill="#3d2822" stroke="#221410" stroke-width="2.5"/>
      <circle cx="170" cy="58" r="21" fill="#3d2822" stroke="#221410" stroke-width="2.5"/>
      <path d="M92 92 C92 58 168 58 168 92 C166 112 158 122 150 124 L110 124 C102 122 94 112 92 92 Z"
        fill="#3d2822" stroke="#221410" stroke-width="2.5"/>
      <line x1="74" y1="48" x2="96" y2="62" stroke="#e9c46a" stroke-width="3" stroke-linecap="round"/>
      <line x1="186" y1="48" x2="164" y2="62" stroke="#e9c46a" stroke-width="3" stroke-linecap="round"/>
    `;
  }
  // waves
  return `
    <path d="M82 95 C80 48 180 48 178 95 C186 138 192 182 180 226 C174 246 160 250 154 236
      L106 236 C100 250 86 246 80 226 C68 182 74 138 82 95 Z"
      fill="#6d3b27" stroke="#3c1e12" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M84 150 Q94 176 84 202 M176 150 Q166 176 176 202"
      stroke="#8d5137" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  `;
}

function renderHairFront(hair) {
  if (hair === 'bob') {
    return `
      <path d="M94 86 C98 62 162 62 166 86 C154 78 142 84 130 82 C118 84 106 78 94 86 Z"
        fill="#2b242a" stroke="#1b151a" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M92 86 C89 105 92 124 98 134 C103 122 103 106 101 92 Z"
        fill="#2b242a" stroke="#1b151a" stroke-width="2"/>
      <path d="M168 86 C171 105 168 124 162 134 C157 122 157 106 159 92 Z"
        fill="#2b242a" stroke="#1b151a" stroke-width="2"/>
    `;
  }
  if (hair === 'buns') {
    return `
      <path d="M96 86 C102 60 158 60 164 86 C152 75 138 74 130 82 C122 74 108 75 96 86 Z"
        fill="#3d2822" stroke="#221410" stroke-width="2.2" stroke-linejoin="round"/>
    `;
  }
  // waves
  return `
    <path d="M93 90 C98 58 162 58 167 90 C154 76 138 72 126 84 C112 76 102 82 93 90 Z"
      fill="#6d3b27" stroke="#3c1e12" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M93 90 Q86 122 94 148 Q102 134 100 100 Z" fill="#6d3b27" stroke="#3c1e12" stroke-width="2"/>
    <path d="M167 90 Q174 122 166 148 Q158 134 160 100 Z" fill="#6d3b27" stroke="#3c1e12" stroke-width="2"/>
  `;
}

function renderShoes(shoes) {
  if (shoes === 'maryjanes') {
    return `
      <!-- Tall ribbed socks -->
      <rect x="104" y="318" width="18" height="44" rx="4" fill="#fffaf3" stroke="#241f1c" stroke-width="2.2"/>
      <rect x="138" y="318" width="18" height="44" rx="4" fill="#fffaf3" stroke="#241f1c" stroke-width="2.2"/>
      <line x1="105" y1="324" x2="121" y2="324" stroke="#9b2c3d" stroke-width="2"/>
      <line x1="139" y1="324" x2="155" y2="324" stroke="#9b2c3d" stroke-width="2"/>
      <!-- Glossy Mary Jane flats + ankle straps -->
      <path d="M98 368 C98 358 124 358 124 368 L124 377 C124 381 96 381 96 376 Z" fill="#2c1f24" stroke="#160f12" stroke-width="2.2"/>
      <path d="M136 368 C136 358 162 358 164 368 L164 376 C164 381 136 381 136 377 Z" fill="#2c1f24" stroke="#160f12" stroke-width="2.2"/>
      <rect x="103" y="356" width="20" height="4.5" rx="2" fill="#2c1f24"/>
      <rect x="137" y="356" width="20" height="4.5" rx="2" fill="#2c1f24"/>
      <circle cx="113" cy="358" r="2" fill="#e9c46a"/>
      <circle cx="147" cy="358" r="2" fill="#e9c46a"/>
    `;
  }
  if (shoes === 'sneakers') {
    return `
      <!-- Crew athletic socks -->
      <rect x="104" y="338" width="18" height="20" rx="3" fill="#f7f4ee" stroke="#241f1c" stroke-width="2"/>
      <rect x="138" y="338" width="18" height="20" rx="3" fill="#f7f4ee" stroke="#241f1c" stroke-width="2"/>
      <!-- Chunky platform skate sneakers -->
      <path d="M93 367 C95 352 124 352 126 366 L126 378 L92 378 Z" fill="#e76f51" stroke="#241f1c" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="M134 366 C136 352 165 352 167 367 L168 378 L134 378 Z" fill="#e76f51" stroke="#241f1c" stroke-width="2.3" stroke-linejoin="round"/>
      <!-- Thick sculpted white platform soles -->
      <rect x="90" y="373" width="38" height="10" rx="5" fill="#fffdf9" stroke="#241f1c" stroke-width="2.3"/>
      <rect x="132" y="373" width="38" height="10" rx="5" fill="#fffdf9" stroke="#241f1c" stroke-width="2.3"/>
      <path d="M100 364 L118 364 M142 364 L160 364" stroke="#fffdf9" stroke-width="2.5" stroke-linecap="round"/>
    `;
  }
  // boots
  return `
    <!-- Mid-calf combat boots -->
    <path d="M100 302 L123 302 L125 362 L126 374 L94 374 L96 360 Z" fill="#3c2f2f" stroke="#1b1414" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M137 302 L160 302 L164 360 L166 374 L134 374 L135 362 Z" fill="#3c2f2f" stroke="#1b1414" stroke-width="2.4" stroke-linejoin="round"/>
    <!-- Lug soles -->
    <path d="M92 374 L127 374 L127 383 L121 383 L121 380 L114 380 L114 383 L106 383 L106 380 L99 380 L99 383 L92 383 Z" fill="#1e1717" stroke="#1b1414" stroke-width="1.8"/>
    <path d="M133 374 L168 374 L168 383 L161 383 L161 380 L154 380 L154 383 L146 383 L146 380 L139 380 L139 383 L133 383 Z" fill="#1e1717" stroke="#1b1414" stroke-width="1.8"/>
    <!-- Laces -->
    <path d="M107 314 L117 318 M117 314 L107 318 M107 326 L117 330 M117 326 L107 330 M107 338 L117 342 M117 338 L107 342" stroke="#d9c6b0" stroke-width="1.8"/>
    <path d="M143 314 L153 318 M153 314 L143 318 M143 326 L153 330 M153 326 L143 330 M143 338 L153 342 M153 338 L143 342" stroke="#d9c6b0" stroke-width="1.8"/>
  `;
}

function renderBottom(bottom) {
  if (bottom === 'skirt') {
    return `
      <!-- Flared pleated mini skirt -->
      <path d="M101 214 L159 214 L182 282 C164 288 148 286 130 286 C112 286 96 288 78 282 Z"
        fill="#7c2d3b" stroke="#241f1c" stroke-width="2.5" stroke-linejoin="round"/>
      <!-- Waistband & knife pleats -->
      <rect x="100" y="210" width="60" height="10" rx="3" fill="#5e1f2b" stroke="#241f1c" stroke-width="2.2"/>
      <line x1="112" y1="220" x2="98" y2="285" stroke="#47151f" stroke-width="2"/>
      <line x1="124" y1="220" x2="118" y2="286" stroke="#47151f" stroke-width="2"/>
      <line x1="136" y1="220" x2="142" y2="286" stroke="#47151f" stroke-width="2"/>
      <line x1="148" y1="220" x2="162" y2="285" stroke="#47151f" stroke-width="2"/>
    `;
  }
  if (bottom === 'cargo') {
    return `
      <!-- Wide-leg baggy cargo trousers -->
      <path d="M98 212 L162 212 L173 354 L136 354 L130 256 L124 354 L87 354 Z"
        fill="#596858" stroke="#241f1c" stroke-width="2.5" stroke-linejoin="round"/>
      <!-- Utility cargo pockets -->
      <rect x="88" y="256" width="18" height="28" rx="3" fill="#495748" stroke="#241f1c" stroke-width="2"/>
      <line x1="88" y1="264" x2="106" y2="264" stroke="#241f1c" stroke-width="2"/>
      <rect x="154" y="256" width="18" height="28" rx="3" fill="#495748" stroke="#241f1c" stroke-width="2"/>
      <line x1="154" y1="264" x2="172" y2="264" stroke="#241f1c" stroke-width="2"/>
      <!-- Cinched ankle cuffs -->
      <rect x="90" y="346" width="32" height="9" rx="3" fill="#424e41" stroke="#241f1c" stroke-width="2"/>
      <rect x="138" y="346" width="32" height="9" rx="3" fill="#424e41" stroke="#241f1c" stroke-width="2"/>
    `;
  }
  // denim shorts
  return `
    <!-- High-waist cuffed denim shorts -->
    <path d="M100 210 L160 210 L168 268 L134 268 L130 248 L126 268 L92 268 Z"
      fill="#4a6b8a" stroke="#241f1c" stroke-width="2.5" stroke-linejoin="round"/>
    <!-- Belt + brass buckle -->
    <rect x="99" y="210" width="62" height="10" rx="2" fill="#523523" stroke="#241f1c" stroke-width="2"/>
    <rect x="124" y="209" width="12" height="12" rx="2" fill="#e9c46a" stroke="#241f1c" stroke-width="2"/>
    <!-- Cuffed hems -->
    <rect x="91" y="261" width="36" height="8" rx="2" fill="#688cad" stroke="#241f1c" stroke-width="2"/>
    <rect x="133" y="261" width="36" height="8" rx="2" fill="#688cad" stroke="#241f1c" stroke-width="2"/>
  `;
}

function renderTop(top) {
  if (top === 'blouse') {
    return `
      <!-- Dramatic puff sleeves -->
      <ellipse cx="83" cy="164" rx="20" ry="26" fill="#f5ebe0" stroke="#241f1c" stroke-width="2.4"/>
      <ellipse cx="177" cy="164" rx="20" ry="26" fill="#f5ebe0" stroke="#241f1c" stroke-width="2.4"/>
      <!-- Fitted tucked blouse bodice -->
      <path d="M96 140 L164 140 L158 218 L102 218 Z" fill="#fff8f0" stroke="#241f1c" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Scalloped collar -->
      <path d="M108 139 Q118 158 130 150 Q142 158 152 139 Z" fill="#f5ebe0" stroke="#241f1c" stroke-width="2"/>
      <!-- Velvet neck bow -->
      <path d="M130 148 L116 142 L119 156 Z M130 148 L144 142 L141 156 Z" fill="#9b2c3d" stroke="#241f1c" stroke-width="1.8"/>
      <path d="M128 152 L122 174 M132 152 L138 174" stroke="#9b2c3d" stroke-width="4" stroke-linecap="round"/>
      <circle cx="130" cy="150" r="4" fill="#7c2d3b" stroke="#241f1c" stroke-width="1.6"/>
    `;
  }
  if (top === 'varsity') {
    return `
      <!-- Inner cropped white tee peek -->
      <rect x="104" y="198" width="52" height="16" fill="#fffdf9" stroke="#241f1c" stroke-width="2"/>
      <!-- Raglan contrast sleeves -->
      <path d="M96 140 L67 166 L61 214 L79 218 L89 178 L98 168 Z" fill="#f1e4cf" stroke="#241f1c" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M164 140 L193 166 L199 214 L181 218 L171 178 L162 168 Z" fill="#f1e4cf" stroke="#241f1c" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Cropped bomber body -->
      <path d="M95 139 L165 139 L168 202 L92 202 Z" fill="#1f4e5f" stroke="#241f1c" stroke-width="2.5" stroke-linejoin="round"/>
      <!-- Ribbed striped collar & hem -->
      <rect x="92" y="194" width="76" height="9" rx="3" fill="#163744" stroke="#241f1c" stroke-width="2"/>
      <line x1="94" y1="198.5" x2="166" y2="198.5" stroke="#e9c46a" stroke-width="2"/>
      <line x1="130" y1="140" x2="130" y2="194" stroke="#f1e4cf" stroke-width="2.5"/>
      <!-- Varsity chenille letter patch -->
      <circle cx="147" cy="164" r="9" fill="#e9c46a" stroke="#241f1c" stroke-width="1.8"/>
      <text x="147" y="168" text-anchor="middle" font-size="11" font-weight="800" fill="#1f4e5f">F</text>
    `;
  }
  // oversized hoodie
  return `
    <!-- Cozy draped hood collar behind neck -->
    <path d="M92 142 Q130 124 168 142 Q160 162 130 160 Q100 162 92 142 Z"
      fill="#b45a38" stroke="#241f1c" stroke-width="2.4"/>
    <!-- Wide dropped-shoulder long sleeves -->
    <path d="M90 144 L62 168 L54 226 L77 230 L88 182 L96 176 Z"
      fill="#c96f4b" stroke="#241f1c" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M170 144 L198 168 L206 226 L183 230 L172 182 L164 176 Z"
      fill="#c96f4b" stroke="#241f1c" stroke-width="2.5" stroke-linejoin="round"/>
    <!-- Oversized boxy longline body covering waist -->
    <path d="M88 142 L172 142 L178 232 C160 236 100 236 82 232 Z"
      fill="#c96f4b" stroke="#241f1c" stroke-width="2.5" stroke-linejoin="round"/>
    <!-- Kangaroo front pocket -->
    <path d="M104 196 L156 196 L162 222 L98 222 Z" fill="#b45a38" stroke="#241f1c" stroke-width="2.2" stroke-linejoin="round"/>
    <!-- Hood drawstrings -->
    <path d="M120 156 L118 184 M140 156 L142 184" stroke="#fff4e6" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="118" cy="185" r="2.6" fill="#fff4e6"/>
    <circle cx="142" cy="185" r="2.6" fill="#fff4e6"/>
  `;
}

function renderAccessory(accessory) {
  if (accessory === 'none') return '';
  if (accessory === 'beret') {
    return `
      <!-- Sculptural tilted French beret -->
      <path d="M84 72 C88 40 154 34 176 62 C182 70 168 78 144 74 C118 70 90 79 84 72 Z"
        fill="#9b2c3d" stroke="#241f1c" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M132 45 L136 37" stroke="#241f1c" stroke-width="3" stroke-linecap="round"/>
      <!-- Pearl stud earrings -->
      <circle cx="96" cy="104" r="4" fill="#fffdf9" stroke="#241f1c" stroke-width="1.6"/>
      <circle cx="164" cy="104" r="4" fill="#fffdf9" stroke="#241f1c" stroke-width="1.6"/>
    `;
  }
  if (accessory === 'headphones') {
    return `
      <!-- Over-ear studio headphones -->
      <path d="M92 94 C92 48 168 48 168 94" fill="none" stroke="#241f1c" stroke-width="5.5" stroke-linecap="round"/>
      <rect x="83" y="84" width="13" height="28" rx="6" fill="#e9c46a" stroke="#241f1c" stroke-width="2.2"/>
      <rect x="164" y="84" width="13" height="28" rx="6" fill="#e9c46a" stroke="#241f1c" stroke-width="2.2"/>
      <!-- Looped cozy knit scarf with trailing end -->
      <path d="M104 132 C116 146 144 146 156 132 C160 144 152 154 130 154 C108 154 100 144 104 132 Z"
        fill="#e9c46a" stroke="#241f1c" stroke-width="2.2"/>
      <path d="M138 148 L156 148 L161 196 L142 194 Z" fill="#e9c46a" stroke="#241f1c" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="145" y1="194" x2="145" y2="203" stroke="#241f1c" stroke-width="2"/>
      <line x1="151" y1="195" x2="151" y2="204" stroke="#241f1c" stroke-width="2"/>
      <line x1="157" y1="196" x2="157" y2="204" stroke="#241f1c" stroke-width="2"/>
    `;
  }
  // tote & cat-eye shades
  return `
    <!-- Retro cat-eye sunglasses -->
    <path d="M96 92 L124 94 C124 106 104 108 99 99 Z" fill="#1e293b" stroke="#f4f1ea" stroke-width="2"/>
    <path d="M164 92 L136 94 C136 106 156 108 161 99 Z" fill="#1e293b" stroke="#f4f1ea" stroke-width="2"/>
    <line x1="124" y1="95" x2="136" y2="95" stroke="#f4f1ea" stroke-width="2.2"/>
    <!-- Structured canvas tote bag hanging on right forearm -->
    <path d="M180 218 C182 192 204 192 206 218" fill="none" stroke="#1f6f65" stroke-width="3.2"/>
    <path d="M170 218 L216 218 L212 272 L174 272 Z" fill="#2a9d8f" stroke="#241f1c" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="182" y="232" width="22" height="18" rx="3" fill="#fffdf9" opacity="0.88"/>
  `;
}

function buildCharacterSvg(outfit) {
  return `
    <svg class="character-svg" viewBox="0 0 260 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Character wearing selected outfit">
      <!-- Ground spotlight shadow -->
      <ellipse cx="130" cy="382" rx="64" ry="11" fill="rgba(36, 31, 28, 0.14)"/>

      <!-- Back Hair Layer -->
      ${renderHairBack(outfit.hair)}

      <!-- Base Character Body (original flat vector doll) -->
      <g id="base-body">
        <!-- Legs -->
        <rect x="106" y="246" width="15" height="114" rx="7" fill="#f3ccb0" stroke="#241f1c" stroke-width="2.2"/>
        <rect x="139" y="246" width="15" height="114" rx="7" fill="#f3ccb0" stroke="#241f1c" stroke-width="2.2"/>
        <!-- Arms & hands -->
        <path d="M98 148 L74 176 L67 234" fill="none" stroke="#241f1c" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M98 148 L74 176 L67 234" fill="none" stroke="#f3ccb0" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M162 148 L186 176 L193 234" fill="none" stroke="#241f1c" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M162 148 L186 176 L193 234" fill="none" stroke="#f3ccb0" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Neck -->
        <rect x="121" y="118" width="18" height="25" rx="6" fill="#eabfa0" stroke="#241f1c" stroke-width="2.2"/>
        <!-- Ears -->
        <circle cx="98" cy="98" r="7" fill="#f3ccb0" stroke="#241f1c" stroke-width="2.2"/>
        <circle cx="162" cy="98" r="7" fill="#f3ccb0" stroke="#241f1c" stroke-width="2.2"/>
        <!-- Head -->
        <ellipse cx="130" cy="94" rx="31" ry="33" fill="#f6d3b8" stroke="#241f1c" stroke-width="2.5"/>
        <!-- Blush -->
        <ellipse cx="112" cy="105" rx="6" ry="3.2" fill="#e58c7e" opacity="0.5"/>
        <ellipse cx="148" cy="105" rx="6" ry="3.2" fill="#e58c7e" opacity="0.5"/>
        <!-- Eyes -->
        <circle cx="117" cy="96" r="3.4" fill="#241f1c"/>
        <circle cx="143" cy="96" r="3.4" fill="#241f1c"/>
        <circle cx="118.2" cy="94.7" r="1.2" fill="#ffffff"/>
        <circle cx="144.2" cy="94.7" r="1.2" fill="#ffffff"/>
        <!-- Brows & warm smile -->
        <path d="M111 88 Q117 85 123 88" fill="none" stroke="#241f1c" stroke-width="2" stroke-linecap="round"/>
        <path d="M137 88 Q143 85 149 88" fill="none" stroke="#241f1c" stroke-width="2" stroke-linecap="round"/>
        <path d="M123 109 Q130 115 137 109" fill="none" stroke="#241f1c" stroke-width="2.2" stroke-linecap="round"/>
      </g>

      <!-- Equipped Outfit Layers -->
      ${renderShoes(outfit.shoes)}
      ${renderBottom(outfit.bottom)}
      ${renderTop(outfit.top)}
      ${renderHairFront(outfit.hair)}
      ${renderAccessory(outfit.accessory)}
    </svg>
  `;
}

function renderAll() {
  const info = identifyLook(state.outfit);
  stageBackdrop.dataset.backdrop = state.backdrop;
  lookBadge.textContent = info.title;
  characterMount.innerHTML = buildCharacterSvg(state.outfit);

  // Coordinated Look presets
  presetsRow.innerHTML = '';
  for (const look of COORDINATED_LOOKS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `preset-btn${info.matchedPresetId === look.id ? ' active' : ''}`;
    btn.textContent = look.name;
    btn.addEventListener('click', () => {
      applyPresetLook(state, look.id);
      renderAll();
    });
    presetsRow.appendChild(btn);
  }

  // Slot tabs
  slotTabs.innerHTML = '';
  for (const slot of SLOTS) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.role = 'tab';
    tab.setAttribute('aria-selected', String(state.activeSlot === slot.id));
    tab.className = `slot-tab${state.activeSlot === slot.id ? ' active' : ''}`;
    tab.textContent = slot.label;
    tab.addEventListener('click', () => {
      state.activeSlot = slot.id;
      renderAll();
    });
    slotTabs.appendChild(tab);
  }

  // Pieces grid for active slot
  piecesGrid.innerHTML = '';
  const items = CATALOG[state.activeSlot] || [];
  for (const item of items) {
    const card = document.createElement('button');
    card.type = 'button';
    const equipped = state.outfit[state.activeSlot] === item.id;
    card.className = `piece-card${equipped ? ' active' : ''}`;
    card.setAttribute('aria-pressed', String(equipped));
    card.innerHTML = `
      <div class="piece-top">
        <span class="piece-name">${item.name}</span>
        <span class="swatch" style="background:${item.swatch}"></span>
      </div>
      <span class="piece-desc">${item.desc}</span>
    `;
    card.addEventListener('click', () => {
      equipPiece(state, state.activeSlot, item.id);
      renderAll();
    });
    piecesGrid.appendChild(card);
  }

  // Saved session looks
  savedList.innerHTML = '';
  if (state.savedLooks.length === 0) {
    savedList.innerHTML = '<p class="saved-empty">No saved looks yet. Tap Save Look to bookmark a mix in this session.</p>';
  } else {
    for (const saved of state.savedLooks) {
      const chip = document.createElement('div');
      chip.className = 'saved-chip';
      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.textContent = saved.label;
      loadBtn.addEventListener('click', () => {
        loadSavedLook(state, saved.id);
        renderAll();
      });
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'del-btn';
      delBtn.setAttribute('aria-label', `Remove ${saved.label}`);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        removeSavedLook(state, saved.id);
        renderAll();
      });
      chip.appendChild(loadBtn);
      chip.appendChild(delBtn);
      savedList.appendChild(chip);
    }
  }
}

function openShowLook() {
  const info = identifyLook(state.outfit);
  modalTitle.textContent = info.title;
  modalSubtitle.textContent = info.subtitle;
  modalPreview.dataset.backdrop = state.backdrop;
  modalPreview.innerHTML = buildCharacterSvg(state.outfit);

  summaryList.innerHTML = '';
  for (const row of getEquippedSummary(state.outfit)) {
    const li = document.createElement('li');
    li.innerHTML = `<span>${row.slotLabel}</span><strong>${row.name}</strong>`;
    summaryList.appendChild(li);
  }
  showModal.hidden = false;
}

btnShuffle.addEventListener('click', () => {
  randomizeOutfit(state);
  renderAll();
});
btnReset.addEventListener('click', () => {
  resetWardrobe(state);
  renderAll();
});
btnSave.addEventListener('click', () => {
  saveCurrentLook(state);
  renderAll();
});
btnShowLook.addEventListener('click', openShowLook);
btnCloseModal.addEventListener('click', () => {
  showModal.hidden = true;
});
btnModalDone.addEventListener('click', () => {
  showModal.hidden = true;
});
btnModalSave.addEventListener('click', () => {
  saveCurrentLook(state);
  renderAll();
  showModal.hidden = true;
});
showModal.addEventListener('click', (e) => {
  if (e.target === showModal) showModal.hidden = true;
});

renderAll();
