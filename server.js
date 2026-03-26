/**
 * Shri Ram M&A Conquest – Finance Wordle
 * Backend: Node.js + Express + Socket.IO
 * 
 * Security: answer is NEVER sent to client.
 * All guess validation happens server-side.
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client')));

// ─────────────────────────────────────────────────────────────
//  WORD BANKS
// ─────────────────────────────────────────────────────────────

// Finance round words (answer pool) — all real 5-letter English words
const ROUND_WORDS = [
  { word: 'STOCK', hint: 'Traded shares of a public company', category: 'Markets' },
  { word: 'YIELD', hint: 'Income return on an investment', category: 'Fixed Income' },
  { word: 'ASSET', hint: 'Resource with economic value on a balance sheet', category: 'Accounting' },
  { word: 'BONDS', hint: 'Fixed-income debt securities', category: 'Fixed Income' },
  { word: 'DEBIT', hint: 'Entry that increases assets in double-entry bookkeeping', category: 'Accounting' },
  { word: 'HEDGE', hint: 'Risk-reduction strategy using offsetting positions', category: 'Risk' },
  { word: 'ALPHA', hint: 'Excess return above benchmark', category: 'Performance' },
  { word: 'DELTA', hint: 'Rate of change of option price vs underlying', category: 'Derivatives' },
  { word: 'FLOAT', hint: 'Publicly traded shares of a company', category: 'Equity' },
  { word: 'BEARS', hint: 'Pessimistic investors expecting market decline', category: 'Markets' },
  { word: 'BULLS', hint: 'Optimistic investors expecting market rise', category: 'Markets' },
  { word: 'CALLS', hint: 'Options giving right to buy at strike price', category: 'Derivatives' },
  { word: 'REPOS', hint: 'Short-term collateralised borrowing agreements', category: 'Money Markets' },
  { word: 'SWAPS', hint: 'Derivatives exchanging one cash flow for another', category: 'Derivatives' },
  { word: 'MACRO', hint: 'Strategy based on broad economic trends', category: 'Strategy' },
  { word: 'LIMIT', hint: 'Order type specifying max/min acceptable price', category: 'Trading' },
  { word: 'SHORT', hint: 'Selling borrowed securities to profit from decline', category: 'Trading' },
  { word: 'QUOTE', hint: 'Current bid/ask price of a security', category: 'Trading' },
  { word: 'PRIME', hint: 'Reference rate offered to top-tier borrowers', category: 'Rates' },
  { word: 'TRADE', hint: 'Exchange of a financial instrument on a market', category: 'Trading' },
  { word: 'GROSS', hint: 'Total revenue before deductions', category: 'Accounting' },
  { word: 'PRICE', hint: 'Monetary value at which a security is transacted', category: 'Markets' },
  { word: 'GREED', hint: 'Behavioural driver of market bubbles', category: 'Behavioural' },
  { word: 'RATIO', hint: 'Quantitative comparison used in valuation (e.g. P/E)', category: 'Valuation' },
  { word: 'AMEND', hint: 'To revise terms of a financial contract formally', category: 'Legal' },
  { word: 'LONGS', hint: 'Positions expecting price appreciation', category: 'Trading' },
  { word: 'FLOOR', hint: 'Minimum rate in a financial contract', category: 'Derivatives' },
  { word: 'DRAFT', hint: 'Written order directing one party to pay another', category: 'Banking' },
  { word: 'NOISE', hint: 'Random price fluctuations masking true market signals', category: 'Markets' },
  { word: 'TRIAD', hint: 'Three interrelated economic/financial entities', category: 'Economics' },
];

// Large valid-guess word list (real English words, 5 letters)
// This is the "allowed guesses" dictionary — answers are a subset
const VALID_GUESSES = new Set([
  'ABOUT','ABOVE','ABUSE','ACTOR','ACUTE','ADMIT','ADOPT','ADULT','AFTER','AGAIN',
  'AGENT','AGREE','AHEAD','ALARM','ALBUM','ALERT','ALIKE','ALIGN','ALIVE','ALONE',
  'ALONG','ALPHA','ALTER','AMEND','AMONG','AMPLE','ANGEL','ANGLE','ANGRY','ANNEX',
  'APPLY','ARENA','ARGUE','ARISE','ARMOR','AROMA','ARRAY','ARROW','ASSET','ATONE',
  'AUDIT','AVAIL','AVERT','AVOID','AWARE','AWFUL','AZURE','BADGE','BASIC','BASIS',
  'BATCH','BEACH','BEARS','BEGIN','BEING','BELOW','BENCH','BILLS','BIRTH','BLACK',
  'BLADE','BLAME','BLAND','BLANK','BLAST','BLAZE','BLEAK','BLEND','BLESS','BLIND',
  'BLOCK','BLOOD','BLOWN','BOARD','BONDS','BONUS','BOOST','BOUND','BRAIN','BRAND',
  'BRAVE','BREAK','BREED','BRICK','BRIEF','BRING','BROAD','BROKE','BROWN','BUILD',
  'BULLS','BURST','BUYER','CALLS','CARGO','CARRY','CAUSE','CHAIN','CHAIR','CHAOS',
  'CHART','CHASE','CHEAP','CHECK','CHILD','CLAIM','CLASH','CLASS','CLEAN','CLEAR',
  'CLIMB','CLOSE','CLOUD','COACH','COLOR','COURT','COVER','CRAFT','CRASH','CRAZY',
  'CRIME','CROSS','CROWD','CRUEL','CURVE','CYCLE','DAILY','DANCE','DEBIT','DEBUT',
  'DECAY','DELTA','DEPTH','DIRTY','DOUBT','DRAFT','DRAIN','DRAWN','DRINK','DRIVE',
  'DRONE','EARLY','EARTH','EIGHT','ELITE','EMPTY','ENJOY','ENTER','EQUAL','ERROR',
  'ETHIC','EVERY','EXACT','EXTRA','FAINT','FAITH','FALSE','FANCY','FATAL','FAULT',
  'FEAST','FIELD','FIFTH','FIGHT','FINAL','FIRST','FIXED','FLAME','FLASH','FLEET',
  'FLESH','FLOAT','FLOOD','FLOOR','FOCUS','FORCE','FORGE','FORTH','FORTY','FOUND',
  'FRAME','FRANK','FRAUD','FRESH','FRONT','FULLY','GAINS','GHOST','GIVEN','GLASS',
  'GLOBE','GLORY','GRACE','GRADE','GRAIN','GRAND','GRANT','GRAPH','GRASP','GRAVE',
  'GREAT','GREEN','GREED','GRIND','GROAN','GROSS','GROUP','GROWN','GUARD','GUIDE',
  'GUILT','HEADS','HEART','HEAVY','HEDGE','HENCE','HUMAN','HURRY','IDEAL','IMAGE',
  'INDEX','INNER','INPUT','ISSUE','JAPAN','JOINT','KNIFE','KNOWN','LARGE','LASER',
  'LATER','LAYER','LEARN','LEAST','LEAVE','LEGAL','LEVEL','LIGHT','LIMIT','LOCAL',
  'LOGIC','LONGS','LOOSE','LOWER','LOYAL','LUCKY','MACRO','MAGIC','MAJOR','MAKER',
  'MARCH','MARRY','MATCH','MAYOR','MEDIA','MERGE','METAL','MIGHT','MINOR','MIXED',
  'MODEL','MONEY','MONTH','MORAL','MOUNT','MOUTH','MOVIE','MUSIC','NEEDS','NEVER',
  'NOISE','NORTH','NOTED','NOVEL','NURSE','OCCUR','OFFER','OFTEN','ONSET','ORDER',
  'OUTER','OWNED','OWNER','PAINT','PANEL','PAPER','PARTY','PATCH','PEACE','PENNY',
  'PHASE','PHONE','PILOT','PLACE','PLAIN','PLANE','PLANT','PLATE','POINT','POWER',
  'PRESS','PRICE','PRIDE','PRIME','PRINT','PRIOR','PROBE','PROOF','PROSE','PROUD',
  'PROVE','QUEEN','QUERY','QUEST','QUICK','QUIET','QUOTA','QUOTE','RADAR','RADIO',
  'RAISE','RANGE','RAPID','RATIO','REACH','READY','REALM','REBEL','REFER','REIGN',
  'RELAX','RENEW','REPAY','REPOS','RIDER','RIGHT','RIGID','RISKY','RIVAL','RIVER',
  'ROUGH','ROUND','ROUTE','ROYAL','RURAL','SAUCE','SCALE','SCENE','SCORE','SENSE',
  'SEVEN','SHAPE','SHARE','SHARP','SHELF','SHIFT','SHORT','SINCE','SIXTH','SKILL',
  'SLATE','SLEEP','SLICE','SLIDE','SLOPE','SMALL','SMART','SMILE','SMOKE','SOLID',
  'SOLVE','SORRY','SOUND','SOUTH','SPACE','SPARE','SPARK','SPEAK','SPEND','SPLIT',
  'SPORT','STAGE','STAND','STARK','START','STATE','STEAM','STEEL','STEEP','STICK',
  'STILL','STOCK','STONE','STORE','STORM','STORY','STRIP','STUCK','STUDY','STYLE',
  'SUGAR','SUPER','SURGE','SWAPS','SWEAR','SWEEP','SWEET','SWING','TABLE','TAKEN',
  'TAXES','TENSE','TERMS','THICK','THING','THINK','THIRD','THOSE','THREE','THROW',
  'TIGHT','TIRED','TITLE','TODAY','TOKEN','TOTAL','TOUCH','TOUGH','TOXIC','TRACK',
  'TRADE','TRAIL','TRAIN','TRAIT','TREAT','TREND','TRIAL','TRICK','TRIED','TRIAD',
  'TRUCK','TRULY','TRUST','TRUTH','TWICE','TWIST','ULTRA','UNDER','UNION','UNITE',
  'UNTIL','UPPER','USAGE','USING','USUAL','VALID','VALUE','VALVE','VERSE','VIDEO',
  'VIRAL','VIRUS','VISIT','VITAL','VIVID','VOICE','VOTER','WASTE','WATCH','WATER',
  'WEIRD','WHERE','WHICH','WHILE','WHOLE','WIDER','WOMEN','WORLD','WORSE','WORST',
  'WORTH','WOULD','WOUND','WROTE','YEARS','YIELD','YOUNG','YOUTH','ZONES','AGENT',
  'DRAFT','FLOOR','PRIME','DELTA','DEBIT','ASSET','MACRO','HEDGE','BEARS','BULLS',
  'CALLS','REPOS','SWAPS','LIMIT','SHORT','BONDS','FLOAT','AMEND','GROSS','PRICE',
  'RATIO','LONGS','GREED','TRIAD','ALPHA','NOISE','QUOTE','ABIDE','ADORE','ALGAE',
  'APTLY','ARDOR','ARSON','ATTIC','BASTE','BIRCH','BLISS','BOLTS','BRACE','BRASH',
  'BRISK','BROOD','BROOK','BROTH','BUDGE','BULGE','BUMPY','CABIN','CAGED','CAPER',
  'CEDAR','CHAMP','CHANT','CHARM','CHASM','CHEER','CHESS','CHICK','CHIDE','CHIME',
  'CHIPS','CIVIC','CIVIL','CLAMP','CLANG','CLASP','CLAWS','CLEFT','CLERK','CLICK',
  'CLIFF','CLING','CLOAK','CLONE','CLOUT','COMET','COMMA','CORAL','CORDS','CRAVE',
  'CRAWL','CREEK','CREEP','CRIMP','CRISP','CROAK','CROWN','CRUMB','CRUSH','CRUST',
  'CURLS','DALLY','DAUNT','DAZED','DEATH','DECOY','DENIM','DEPOT','DIGIT','DISCO',
  'DITCH','DODGE','DOLLY','DONOR','DUSTY','EAGLE','EARNS','EASEL','EBONY','ELBOW',
  'ELUDE','EMOTE','EVADE','EVICT','EVOKE','EXALT','FABLE','FACET','FAMED','FARCE',
  'FLANK','FLARE','FLASK','FLECK','FOAMY','FOLIO','FOLLY','FORAY','FRAIL','FREAK',
  'FREED','FRIAR','FROND','FROTH','FROZE','GABLE','GAUZE','GAVEL','GEESE','GENIE',
  'GIDDY','GIRTH','GLADE','GLEAN','GLIDE','GLINT','GLOSS','GLOVE','GNASH','GNOME',
  'GORGE','GOUGE','GRIMY','GRIPE','GROIN','GUILE','GUSTO','HARSH','HAVEN','HAZEL',
  'HERON','HITCH','HOMER','HONOR','HOUND','HOVER','HUSKY','HYENA','IDIOM','IGLOO',
  'INEPT','INERT','INKED','INLAY','INLET','INTER','INTRO','IONIC','IRKED','IRONY',
  'ITCHY','IVORY','JAUNT','JELLY','JEWEL','JOUST','JUICY','JUMBO','JUMPY','KAYAK',
  'KIOSK','KITTY','KNACK','KNAVE','KNEEL','LANCE','LANKY','LARVA','LATCH','LATTE',
  'LEAPT','LEDGE','LEGIT','LINER','LITHE','LIVID','LOAMY','LOBBY','LUSTY','MAXIM',
  'MELEE','MERCY','MESSY','MILKY','MIMIC','MOODY','MOOSE','MORPH','MOSSY','MOTIF',
  'MOURN','MUDDY','MURKY','MUSTY','NAIVE','NIFTY','NITRO','NYMPH','OLIVE','OPTIC',
  'ORBIT','ORGAN','OXIDE','OZONE','PADDY','PAGAN','PALSY','PANDA','PANIC','PAPAL',
  'PEARL','PETAL','PETTY','PIXEL','PIXIE','PLAID','PLAIT','PLANK','PLEAT','PLUME',
  'PLUNK','PLUSH','POLKA','POPPY','PORCH','POUCH','PRANK','PRAWN','PRISM','PRIVY',
  'PRONG','PULPY','PULSE','PURGE','PYLON','QUIRK','RABBI','RALLY','RAVEN','REBUS',
  'RECAP','REEDY','REGAL','REPEL','RESIN','RIDGE','RIPEN','RODEO','ROGUE','ROOMY',
  'RUDDY','RUSTY','SANDY','SASSY','SAUCY','SCALD','SCALP','SCANT','SCARE','SCARF',
  'SCARY','SCONE','SCOOP','SCORN','SCOUT','SCRAM','SCRAP','SCRUB','SEEDY','SEIZE',
  'SHACK','SHALE','SHAWL','SHEEN','SHEER','SHELL','SHINY','SHOCK','SHOOK','SHORE',
  'SHOUT','SHREW','SHRUB','SHUNT','SIGMA','SILKY','SINEW','SKULL','SLUNG','SMEAR',
  'SMIRK','SNEAK','SNEER','SNIDE','SNIFF','SNORE','SNORT','SNOWY','SNUCK','SONIC',
  'SOUPY','SPOOL','SPOOF','SPAWN','SPECK','SPICY','SPILL','SPIRE','SPLAY','SPOUT',
  'SPRIG','SPUNK','SPURN','SPURT','SQUAT','SQUID','STAIN','STALE','STALL','STAMP',
  'STAVE','STEED','STEIN','STERN','STIFF','STOIC','STOKE','STOLE','STOMP','STOOP',
  'STOUT','STOVE','SWAMP','SWARM','SWEPT','SWILL','SWINE','SWOOP','TAFFY','TALON',
  'TANGY','TAROT','TARDY','TATTY','TAUNT','TAWNY','TENOR','TEPID','THETA','THROE',
  'TIMID','TIPSY','TITHE','TONIC','TOPAZ','TRITE','TULIP','TUNIC','ULCER','USURP',
  'UTTER','VENOM','VICAR','VIGIL','VIPER','VOGUE','WALTZ','WRATH','YEARN','ZESTY',
]);

// Make sure all answer words are also valid guesses
ROUND_WORDS.forEach(w => VALID_GUESSES.add(w.word));

// ─────────────────────────────────────────────────────────────
//  GAME STATE
// ─────────────────────────────────────────────────────────────

const ROUND_DURATION_MS = 120000; // 2 minutes per round
const TOTAL_ROUNDS = 3;
const MAX_GUESSES = 6;

/**
 * Game state shape:
 * {
 *   phase: 'lobby' | 'countdown' | 'playing' | 'round_end' | 'game_over',
 *   round: 0-indexed,
 *   roundWord: { word, hint, category },
 *   roundStartTime: timestamp,
 *   roundTimer: NodeJS interval ref,
 *   teams: { [socketId]: TeamState },
 *   leaderboard: computed array,
 *   firstSolver: socketId | null,
 *   roundWords: selected words for this game
 * }
 * 
 * TeamState:
 * { id, name, guesses: [], solved, solveTime, score, roundScores: [], totalScore }
 */

let gameState = createFreshGame();

function createFreshGame() {
  // Randomly pick TOTAL_ROUNDS words
  const shuffled = [...ROUND_WORDS].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, TOTAL_ROUNDS);
  return {
    phase: 'lobby',
    round: 0,
    roundWord: null,
    roundStartTime: null,
    roundTimerRef: null,
    teams: {},
    firstSolver: null,
    selectedWords: selected,
  };
}

function calcScore(guesses, timeMs) {
  if (guesses === 0) return 0; // did not solve
  const timeSecs = Math.floor(timeMs / 1000);
  const extraGuesses = Math.max(0, guesses - 1);
  return Math.max(0, 100 - (extraGuesses * 10) - timeSecs);
}

function buildLeaderboard() {
  return Object.values(gameState.teams)
    .map(t => ({
      id: t.id,
      name: t.name,
      totalScore: t.roundScores.reduce((a, b) => a + b, 0),
      roundScores: t.roundScores,
      currentGuesses: t.guesses.length,
      solved: t.solved,
      solveTime: t.solveTime,
      isFirstSolver: t.id === gameState.firstSolver,
    }))
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      // Tiebreak 1: fewer guesses this round
      const aG = a.currentGuesses || MAX_GUESSES + 1;
      const bG = b.currentGuesses || MAX_GUESSES + 1;
      if (aG !== bG) return aG - bG;
      // Tiebreak 2: faster time
      const aT = a.solveTime || Infinity;
      const bT = b.solveTime || Infinity;
      return aT - bT;
    });
}

function getRoundTimeLeft() {
  if (!gameState.roundStartTime) return ROUND_DURATION_MS;
  const elapsed = Date.now() - gameState.roundStartTime;
  return Math.max(0, ROUND_DURATION_MS - elapsed);
}

function evalGuess(guess, answer) {
  const result = Array(5).fill('absent');
  const ansArr = answer.split('');
  const guessArr = guess.split('');
  const used = Array(5).fill(false);

  // Pass 1: correct
  guessArr.forEach((l, i) => {
    if (l === ansArr[i]) { result[i] = 'correct'; used[i] = true; }
  });

  // Pass 2: present
  guessArr.forEach((l, i) => {
    if (result[i] === 'correct') return;
    const j = ansArr.findIndex((al, ai) => !used[ai] && al === l);
    if (j >= 0) { result[i] = 'present'; used[j] = true; }
  });

  return result;
}

// ─────────────────────────────────────────────────────────────
//  ROUND LIFECYCLE
// ─────────────────────────────────────────────────────────────

function startRound() {
  const wordObj = gameState.selectedWords[gameState.round];
  gameState.roundWord = wordObj;
  gameState.phase = 'playing';
  gameState.roundStartTime = Date.now();
  gameState.firstSolver = null;

  // Reset per-round team state
  Object.values(gameState.teams).forEach(t => {
    t.guesses = [];
    t.solved = false;
    t.solveTime = null;
    t.failed = false;
  });

  // Broadcast round start — do NOT include word
  io.emit('round_start', {
    round: gameState.round + 1,
    totalRounds: TOTAL_ROUNDS,
    hint: wordObj.hint,
    category: wordObj.category,
    wordLength: wordObj.word.length,
    duration: ROUND_DURATION_MS,
    serverTime: Date.now(),
  });

  // Round countdown timer
  if (gameState.roundTimerRef) clearTimeout(gameState.roundTimerRef);
  gameState.roundTimerRef = setTimeout(() => endRound(false), ROUND_DURATION_MS);
}

function endRound(allSolved) {
  if (gameState.phase !== 'playing') return;
  if (gameState.roundTimerRef) { clearTimeout(gameState.roundTimerRef); gameState.roundTimerRef = null; }

  gameState.phase = 'round_end';
  const word = gameState.roundWord.word;

  // Finalise scores for teams that didn't solve
  Object.values(gameState.teams).forEach(t => {
    if (!t.solved) {
      t.roundScores[gameState.round] = 0;
    }
  });

  const leaderboard = buildLeaderboard();

  io.emit('round_end', {
    round: gameState.round + 1,
    word,
    hint: gameState.roundWord.hint,
    category: gameState.roundWord.category,
    leaderboard,
    isGameOver: gameState.round >= TOTAL_ROUNDS - 1,
  });
}

function advanceRound() {
  gameState.round++;
  if (gameState.round >= TOTAL_ROUNDS) {
    endGame();
    return;
  }
  // Brief countdown before next round
  gameState.phase = 'countdown';
  io.emit('round_countdown', { round: gameState.round + 1, startsIn: 5000 });
  setTimeout(() => startRound(), 5000);
}

function endGame() {
  gameState.phase = 'game_over';
  const leaderboard = buildLeaderboard();
  io.emit('game_over', { leaderboard });
}

function resetGame() {
  if (gameState.roundTimerRef) clearTimeout(gameState.roundTimerRef);
  // Preserve connected teams
  const existingTeams = gameState.teams;
  gameState = createFreshGame();
  // Re-add teams but reset scores
  Object.values(existingTeams).forEach(t => {
    gameState.teams[t.id] = {
      id: t.id,
      name: t.name,
      guesses: [],
      solved: false,
      solveTime: null,
      failed: false,
      roundScores: [],
    };
  });
}

// ─────────────────────────────────────────────────────────────
//  SOCKET.IO
// ─────────────────────────────────────────────────────────────

io.on('connection', (socket) => {
  console.log(`[+] Socket connected: ${socket.id}`);

  // ── JOIN ──────────────────────────────────────────────────
  socket.on('join', ({ teamName }) => {
    if (!teamName || typeof teamName !== 'string') return;
    const name = teamName.trim().slice(0, 30) || `Team-${socket.id.slice(0, 4)}`;

    gameState.teams[socket.id] = {
      id: socket.id,
      name,
      guesses: [],
      solved: false,
      solveTime: null,
      failed: false,
      roundScores: Array(TOTAL_ROUNDS).fill(0),
    };

    console.log(`[JOIN] ${name} (${socket.id})`);

    // Send current game state to new joiner
    socket.emit('joined', {
      id: socket.id,
      name,
      phase: gameState.phase,
      round: gameState.round + 1,
      totalRounds: TOTAL_ROUNDS,
      timeLeft: getRoundTimeLeft(),
      ...(gameState.phase === 'playing' ? {
        hint: gameState.roundWord.hint,
        category: gameState.roundWord.category,
        wordLength: gameState.roundWord.word.length,
        serverTime: Date.now(),
        roundStartTime: gameState.roundStartTime,
      } : {}),
    });

    // Notify all about updated player list
    io.emit('players_update', {
      count: Object.keys(gameState.teams).length,
      players: Object.values(gameState.teams).map(t => ({ id: t.id, name: t.name })),
    });

    // Send current leaderboard
    io.emit('leaderboard_update', buildLeaderboard());
  });

  // ── GUESS ─────────────────────────────────────────────────
  socket.on('guess', ({ guess }) => {
    const team = gameState.teams[socket.id];
    if (!team) return socket.emit('error', { message: 'Team not registered. Please refresh.' });
    if (gameState.phase !== 'playing') return socket.emit('error', { message: 'Round is not active.' });
    if (team.solved || team.failed) return socket.emit('error', { message: 'You have already finished this round.' });
    if (team.guesses.length >= MAX_GUESSES) return socket.emit('error', { message: 'No more guesses remaining.' });

    const word = (guess || '').toUpperCase().trim();

    // Validate length
    if (word.length !== 5) return socket.emit('error', { message: 'Word must be exactly 5 letters.' });

    // Validate real word
    if (!VALID_GUESSES.has(word)) return socket.emit('error', { message: `"${word}" is not a valid word. Try again.` });

    // Evaluate guess
    const answer = gameState.roundWord.word;
    const result = evalGuess(word, answer);
    team.guesses.push(word);
    const guessNum = team.guesses.length;
    const solved = word === answer;

    if (solved) {
      team.solved = true;
      team.solveTime = Date.now() - gameState.roundStartTime;
      const score = calcScore(guessNum, team.solveTime);
      team.roundScores[gameState.round] = score;

      if (!gameState.firstSolver) {
        gameState.firstSolver = socket.id;
        io.emit('first_solve', { teamName: team.name });
      }

      socket.emit('guess_result', { word, result, solved: true, guessNum, score, solveTime: team.solveTime });

      // Notify everyone a team finished
      io.emit('team_finished', {
        teamName: team.name,
        guesses: guessNum,
        score,
        isFirstSolver: gameState.firstSolver === socket.id,
      });

    } else {
      socket.emit('guess_result', { word, result, solved: false, guessNum });

      if (guessNum >= MAX_GUESSES) {
        team.failed = true;
        team.roundScores[gameState.round] = 0;
        socket.emit('round_failed', { word: answer });
        io.emit('team_finished', { teamName: team.name, guesses: guessNum, score: 0, failed: true });
      }
    }

    // Update leaderboard for all
    io.emit('leaderboard_update', buildLeaderboard());

    // Check if all teams are done
    const allDone = Object.values(gameState.teams).every(t => t.solved || t.failed);
    if (allDone && Object.keys(gameState.teams).length > 0) {
      setTimeout(() => endRound(true), 1500);
    }
  });

  // ── ADMIN: START GAME ─────────────────────────────────────
  socket.on('admin_start', ({ adminKey }) => {
    if (adminKey !== process.env.ADMIN_KEY && adminKey !== 'conquest2025') {
      return socket.emit('error', { message: 'Invalid admin key.' });
    }
    if (gameState.phase === 'playing') return socket.emit('error', { message: 'Game already in progress.' });

    if (gameState.phase === 'round_end') {
      advanceRound();
    } else {
      gameState.phase = 'countdown';
      io.emit('round_countdown', { round: 1, startsIn: 5000 });
      setTimeout(() => startRound(), 5000);
    }
    socket.emit('admin_ack', { message: 'Round started.' });
  });

  // ── ADMIN: NEXT ROUND ─────────────────────────────────────
  socket.on('admin_next_round', ({ adminKey }) => {
    if (adminKey !== process.env.ADMIN_KEY && adminKey !== 'conquest2025') {
      return socket.emit('error', { message: 'Invalid admin key.' });
    }
    if (gameState.phase === 'round_end') {
      advanceRound();
      socket.emit('admin_ack', { message: 'Advanced to next round.' });
    } else {
      socket.emit('error', { message: `Can't advance — phase is "${gameState.phase}".` });
    }
  });

  // ── ADMIN: RESET GAME ─────────────────────────────────────
  socket.on('admin_reset', ({ adminKey }) => {
    if (adminKey !== process.env.ADMIN_KEY && adminKey !== 'conquest2025') {
      return socket.emit('error', { message: 'Invalid admin key.' });
    }
    resetGame();
    io.emit('game_reset', { message: 'Game has been reset by admin.' });
    io.emit('players_update', {
      count: Object.keys(gameState.teams).length,
      players: Object.values(gameState.teams).map(t => ({ id: t.id, name: t.name })),
    });
    socket.emit('admin_ack', { message: 'Game reset.' });
  });

  // ── ADMIN: END ROUND EARLY ────────────────────────────────
  socket.on('admin_end_round', ({ adminKey }) => {
    if (adminKey !== process.env.ADMIN_KEY && adminKey !== 'conquest2025') {
      return socket.emit('error', { message: 'Invalid admin key.' });
    }
    if (gameState.phase === 'playing') {
      endRound(false);
      socket.emit('admin_ack', { message: 'Round ended early.' });
    }
  });

  // ── DISCONNECT ────────────────────────────────────────────
  socket.on('disconnect', () => {
    const team = gameState.teams[socket.id];
    if (team) console.log(`[-] ${team.name} disconnected`);
    delete gameState.teams[socket.id];
    io.emit('players_update', {
      count: Object.keys(gameState.teams).length,
      players: Object.values(gameState.teams).map(t => ({ id: t.id, name: t.name })),
    });
    io.emit('leaderboard_update', buildLeaderboard());
  });
});

// ─────────────────────────────────────────────────────────────
//  HTTP ROUTES
// ─────────────────────────────────────────────────────────────

// Health check (for Render/Railway)
app.get('/health', (_, res) => res.json({ status: 'ok', phase: gameState.phase, teams: Object.keys(gameState.teams).length }));

// Admin panel endpoint
app.get('/admin', (_, res) => {
  res.sendFile(path.join(__dirname, '../client/admin.html'));
});

// Catch-all: serve client
app.get('*', (_, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

// ─────────────────────────────────────────────────────────────
//  START
// ─────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 Shri Ram M&A Conquest running on http://localhost:${PORT}`);
  console.log(`🔑 Admin key: ${process.env.ADMIN_KEY || 'conquest2025'}`);
  console.log(`📋 Admin panel: http://localhost:${PORT}/admin\n`);
});
