export const ROUND_LENGTH = 8;
export const BLITZ_SECONDS = 60;

export const QUESTIONS = [
  {
    id: 'north-capital',
    tag: 'Latitude',
    prompt: 'Which of these capital cities sits farther north than London?',
    choices: ['Moscow', 'Vienna', 'Rome', 'Madrid'],
    answerIndex: 0,
    note: 'Moscow sits at 55.75°N, more than four degrees north of London (51.5°N).',
  },
  {
    id: 'most-time-zones',
    tag: 'Time Zones',
    prompt: 'Counting overseas territories, which country spans the most time zones?',
    choices: ['Russia', 'United States', 'France', 'United Kingdom'],
    answerIndex: 2,
    note: 'France spans 12 time zones thanks to territories across the Pacific, Indian, and Atlantic oceans.',
  },
  {
    id: 'largest-desert',
    tag: 'Extremes',
    prompt: 'By total area, which continent contains Earth’s largest desert?',
    choices: ['Africa', 'Asia', 'Australia', 'Antarctica'],
    answerIndex: 3,
    note: 'Deserts are defined by low precipitation — making icy Antarctica the largest desert at ~14 million km².',
  },
  {
    id: 'north-river',
    tag: 'Rivers',
    prompt: 'Which major river flows generally northward for most of its journey into the Mediterranean?',
    choices: ['Amazon', 'Nile', 'Danube', 'Mekong'],
    answerIndex: 1,
    note: 'The Nile runs roughly south to north from East Africa to its delta on the Mediterranean coast.',
  },
  {
    id: 'longest-coast',
    tag: 'Coastlines',
    prompt: 'Which country has the longest total coastline on Earth?',
    choices: ['Indonesia', 'Russia', 'Canada', 'Australia'],
    answerIndex: 2,
    note: 'Canada’s Arctic archipelago gives it over 202,000 km of coastline — more than triple Indonesia’s.',
  },
  {
    id: 'geothermal-ridge',
    tag: 'Islands',
    prompt: 'Which island nation straddles the Mid-Atlantic Ridge and heats most homes with geothermal energy?',
    choices: ['New Zealand', 'Madagascar', 'Iceland', 'Sri Lanka'],
    answerIndex: 2,
    note: 'Iceland sits directly atop the divergent boundary between the North American and Eurasian plates.',
  },
  {
    id: 'panama-direction',
    tag: 'Compass Twist',
    prompt: 'Sailing from the Atlantic entrance of the Panama Canal to its Pacific exit takes you mostly…',
    choices: ['Due West', 'Southwest', 'Southeast', 'Northwest'],
    answerIndex: 2,
    note: 'Because Panama bends into an S-curve, the Pacific exit actually lies east of the Atlantic entrance.',
  },
  {
    id: 'not-largest-city',
    tag: 'Capitals',
    prompt: 'Which of these national capitals is NOT the most populous city in its country?',
    choices: ['Tokyo', 'Canberra', 'Paris', 'Seoul'],
    answerIndex: 1,
    note: 'Canberra was purpose-built in 1913 as a compromise between much larger Sydney and Melbourne.',
  },
  {
    id: 'two-capitals',
    tag: 'South America',
    prompt: 'Which landlocked South American nation splits capital duties between Sucre and La Paz?',
    choices: ['Paraguay', 'Ecuador', 'Bolivia', 'Uruguay'],
    answerIndex: 2,
    note: 'Sucre is Bolivia’s constitutional capital, while high-altitude La Paz hosts the executive and legislature.',
  },
  {
    id: 'enclave-nation',
    tag: 'Borders',
    prompt: 'Which African country is completely surrounded on all sides by South Africa?',
    choices: ['Botswana', 'Lesotho', 'Namibia', 'Zambia'],
    answerIndex: 1,
    note: 'Lesotho is an enclave entirely encircled by South Africa and sits mostly above 1,400 meters.',
  },
  {
    id: 'narrow-strait',
    tag: 'Straits',
    prompt: 'Which strait separates Europe and Africa by roughly 14 km at its narrowest point?',
    choices: ['Bosphorus Strait', 'Strait of Hormuz', 'Strait of Gibraltar', 'Bering Strait'],
    answerIndex: 2,
    note: 'On a clear day across the Strait of Gibraltar, Spain and Morocco are plainly visible to each other.',
  },
  {
    id: 'no-coast-sea',
    tag: 'Oceans',
    prompt: 'Which named sea has zero land coastline, bounded only by four Atlantic currents?',
    choices: ['Sargasso Sea', 'Baltic Sea', 'Coral Sea', 'Adriatic Sea'],
    answerIndex: 0,
    note: 'The Sargasso Sea sits inside the North Atlantic Gyre and is famous for floating mats of golden seaweed.',
  },
  {
    id: 'amazon-share',
    tag: 'Biomes',
    prompt: 'Roughly 60% of the Amazon Rainforest lies within which single country?',
    choices: ['Colombia', 'Peru', 'Brazil', 'Venezuela'],
    answerIndex: 2,
    note: 'While nine nations share the Amazon basin, Brazil holds roughly three-fifths of the forest.',
  },
  {
    id: 'baikal-record',
    tag: 'Lakes',
    prompt: 'Siberia’s Lake Baikal holds about a fifth of Earth’s unfrozen surface fresh water because it is…',
    choices: ['The largest lake by surface area', 'The deepest lake on Earth', 'Fed by the Arctic Ocean', 'Located at the highest altitude'],
    answerIndex: 1,
    note: 'Lake Baikal plunges to 1,642 meters in a continental rift valley, making it Earth’s deepest lake.',
  },
  {
    id: 'below-sea-level',
    tag: 'Europe',
    prompt: 'Roughly a quarter of which European country lies below sea level behind dikes and polders?',
    choices: ['Denmark', 'Belgium', 'Netherlands', 'Austria'],
    answerIndex: 2,
    note: 'Centuries of Dutch windmills, pumps, and dikes reclaimed fertile lowlands called polders from the sea.',
  },
  {
    id: 'ural-border',
    tag: 'Mountains',
    prompt: 'Which mountain range forms the classic land boundary between Europe and Asia across Russia?',
    choices: ['Carpathians', 'Pyrenees', 'Ural Mountains', 'Apennines'],
    answerIndex: 2,
    note: 'Running roughly north to south for ~2,500 km, the Urals divide European Russia from Siberia.',
  },
  {
    id: 'iberian-neighbor',
    tag: 'Borders',
    prompt: 'Which Iberian Peninsula nation shares a land border with only one other country?',
    choices: ['Andorra', 'Portugal', 'Spain', 'Monaco'],
    answerIndex: 1,
    note: 'Portugal borders only Spain on land, while its entire western and southern sides face the Atlantic.',
  },
  {
    id: 'point-nemo',
    tag: 'Oceans',
    prompt: 'Point Nemo — the ocean spot farthest from any dry land — lies in which ocean?',
    choices: ['Indian Ocean', 'Atlantic Ocean', 'Southern Ocean', 'Pacific Ocean'],
    answerIndex: 3,
    note: 'In the South Pacific, Point Nemo sits ~2,688 km from the nearest tiny islands — closer to astronauts overhead!',
  },
  {
    id: 'two-continents-city',
    tag: 'Cities',
    prompt: 'Which metropolis straddles both Europe and Asia across the Bosphorus Strait?',
    choices: ['Athens', 'Istanbul', 'Baku', 'Ankara'],
    answerIndex: 1,
    note: 'Commuters in Istanbul cross between Europe and Asia daily by ferry, suspension bridge, and rail tunnel.',
  },
  {
    id: 'driest-desert',
    tag: 'Deserts',
    prompt: 'Which desert along northern Chile’s coast is Earth’s driest non-polar desert?',
    choices: ['Atacama Desert', 'Gobi Desert', 'Kalahari Desert', 'Mojave Desert'],
    answerIndex: 0,
    note: 'Trapped between the Andes rain shadow and cold ocean currents, parts of the Atacama go years without rain.',
  },
  {
    id: 'chimborazo-bulge',
    tag: 'Mountains',
    prompt: 'Due to Earth’s equatorial bulge, Mount Chimborazo’s peak is farthest from Earth’s center. Where is it?',
    choices: ['Nepal', 'Peru', 'Ecuador', 'Tanzania'],
    answerIndex: 2,
    note: 'Sitting just south of the Equator in Ecuador, Chimborazo reaches ~2 km farther from Earth’s center than Everest.',
  },
  {
    id: 'island-chain',
    tag: 'Archipelagos',
    prompt: 'Which Southeast Asian nation spans more than 17,000 islands between the Indian and Pacific Oceans?',
    choices: ['Philippines', 'Indonesia', 'Malaysia', 'Maldives'],
    answerIndex: 1,
    note: 'Indonesia is the world’s largest archipelagic state, stretching over 5,000 km from Sumatra to Papua.',
  },
  {
    id: 'east-and-west-state',
    tag: 'Compass Twist',
    prompt: 'Which U.S. state is simultaneously the farthest west AND farthest east by longitude?',
    choices: ['Hawaii', 'Maine', 'Alaska', 'California'],
    answerIndex: 2,
    note: 'Alaska’s Aleutian Islands cross the 180° meridian into the Eastern Hemisphere.',
  },
  {
    id: 'double-landlocked',
    tag: 'Borders',
    prompt: 'Which tiny European principality is double-landlocked, bordered only by other landlocked nations?',
    choices: ['San Marino', 'Luxembourg', 'Liechtenstein', 'Andorra'],
    answerIndex: 2,
    note: 'Sandwiched between Switzerland and Austria, Liechtenstein is one of only two double-landlocked nations (with Uzbekistan).',
  },
];

export function shuffle(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Draw `count` questions prioritizing ones not yet seen in `seenIds`.
 */
export function drawDeck(count, seenIds = new Set(), rng = Math.random) {
  const unseen = QUESTIONS.filter((q) => !seenIds.has(q.id));
  const seen = QUESTIONS.filter((q) => seenIds.has(q.id));
  const ordered = [...shuffle(unseen, rng), ...shuffle(seen, rng)];
  return ordered.slice(0, Math.min(count, ordered.length));
}

export function createQuizState(mode = 'round', seenIds = new Set(), rng = Math.random) {
  const deckSize = mode === 'blitz' ? QUESTIONS.length : ROUND_LENGTH;
  return {
    mode, // 'round' | 'blitz'
    deck: drawDeck(deckSize, seenIds, rng),
    index: 0,
    score: 0,
    correct: 0,
    answered: 0,
    streak: 0,
    bestStreak: 0,
    timeLeft: BLITZ_SECONDS,
    lastSelection: null, // { choiceIndex, isCorrect, earned }
    finished: false,
  };
}

export function submitAnswer(state, choiceIndex) {
  if (state.finished || state.lastSelection !== null) return state;
  const q = state.deck[state.index];
  if (!q) return state;

  const isCorrect = choiceIndex === q.answerIndex;
  const nextStreak = isCorrect ? state.streak + 1 : 0;
  const earned = isCorrect ? 100 + Math.max(0, nextStreak - 1) * 25 : 0;

  return {
    ...state,
    score: state.score + earned,
    correct: state.correct + (isCorrect ? 1 : 0),
    answered: state.answered + 1,
    streak: nextStreak,
    bestStreak: Math.max(state.bestStreak, nextStreak),
    lastSelection: { choiceIndex, isCorrect, earned },
  };
}

export function nextQuestion(state, rng = Math.random) {
  if (state.finished) return state;
  const nextIdx = state.index + 1;
  if (state.mode === 'round' && nextIdx >= state.deck.length) {
    return { ...state, finished: true, lastSelection: null };
  }
  if (state.mode === 'blitz' && nextIdx >= state.deck.length) {
    // Reshuffle fresh deck if player blazes through all 24 questions in 60s
    return {
      ...state,
      deck: shuffle(QUESTIONS, rng),
      index: 0,
      lastSelection: null,
    };
  }
  return {
    ...state,
    index: nextIdx,
    lastSelection: null,
  };
}

export function tickBlitz(state, dt) {
  if (state.mode !== 'blitz' || state.finished) return state;
  const nextTime = Math.max(0, state.timeLeft - Math.max(0, dt));
  return {
    ...state,
    timeLeft: nextTime,
    finished: nextTime <= 0,
  };
}

export function getRankBadge(state) {
  const ratio = state.answered > 0 ? state.correct / state.answered : 0;
  if (state.score >= 950 || (state.mode === 'round' && state.correct >= 7)) {
    return 'Grand Cartographer';
  }
  if (state.score >= 550 || ratio >= 0.65) {
    return 'Seasoned Navigator';
  }
  return 'Compass Rookie';
}
