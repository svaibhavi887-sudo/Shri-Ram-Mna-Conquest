/**
 * Shri Ram M&A Conquest – Finance Wordle
 * Client-side game logic
 * 
 * Security note: The answer word is NEVER stored or accessible on the client.
 * All validation is done server-side.
 */

// ─────────────────────────────────────────────────────────────
//  CONNECTION
// ─────────────────────────────────────────────────────────────

const socket = io({ autoConnect: true, reconnection: true, reconnectionAttempts: 10 });

// ─────────────────────────────────────────────────────────────
//  CLIENT STATE
// ─────────────────────────────────────────────────────────────

const state = {
  myId: null,
  myName: '',
  phase: 'lobby',
  round: 1,
  totalRounds: 3,
  wordLength: 5,
  currentRow: 0,
  currentInput: '',
  keyStates: {},         // letter -> 'correct' | 'present' | 'absent'
  guessCount: 0,
  solved: false,
  failed: false,
  timerInterval: null,
  roundStartTime: null,
  roundDuration: 120000,
  animating: false,      // prevent input during flip animation
};

// ─────────────────────────────────────────────────────────────
//  DOM HELPERS
// ─────────────────────────────────────────────────────────────

function $(id) { return document.getElementById(id); }
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.toggle('active', s.id === id);
  });
}

function showMessage(text, type = 'error', duration = 2500) {
  const bar = $('message-bar');
  bar.textContent = text;
  bar.className = `message-bar ${type}`;
  bar.classList.remove('hidden');
  clearTimeout(bar._timeout);
  if (duration > 0) {
    bar._timeout = setTimeout(() => bar.classList.add('hidden'), duration);
  }
}

// ─────────────────────────────────────────────────────────────
//  SCREEN: JOIN
// ─────────────────────────────────────────────────────────────

$('join-btn').addEventListener('click', joinGame);
$('team-name-input').addEventListener('keydown', e => { if (e.key === 'Enter') joinGame(); });

function joinGame() {
  const name = $('team-name-input').value.trim();
  if (!name) {
    showJoinError('Please enter a team name.');
    return;
  }
  $('join-btn').disabled = true;
  state.myName = name;
  socket.emit('join', { teamName: name });
}

function showJoinError(msg) {
  const el = $('join-error');
  el.textContent = msg;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 3000);
}

// ─────────────────────────────────────────────────────────────
//  BOARD BUILDER
// ─────────────────────────────────────────────────────────────

function buildBoard(wordLen) {
  const board = $('game-board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${wordLen}, var(--tile-size))`;
  board.style.gridTemplateRows = `repeat(6, var(--tile-size))`;

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < wordLen; c++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.id = `tile-${r}-${c}`;
      board.appendChild(tile);
    }
  }
}

function buildKeyboard() {
  const rows = [
    ['Q','W','E','R','T','Y','U','I','O','P'],
    ['A','S','D','F','G','H','J','K','L'],
    ['ENTER','Z','X','C','V','B','N','M','⌫'],
  ];
  rows.forEach((keys, ri) => {
    const row = $(`kb-row-${ri + 1}`);
    row.innerHTML = '';
    keys.forEach(k => {
      const btn = document.createElement('button');
      btn.className = 'key' + (['ENTER','⌫'].includes(k) ? ' wide' : '');
      btn.textContent = k;
      btn.dataset.key = k;
      btn.addEventListener('click', () => handleKey(k));
      row.appendChild(btn);
    });
  });
}

// ─────────────────────────────────────────────────────────────
//  TIMER
// ─────────────────────────────────────────────────────────────

function startTimer(serverTime, roundStart, duration) {
  clearInterval(state.timerInterval);
  state.roundStartTime = roundStart;
  state.roundDuration = duration;

  // Account for server-client time offset
  const offset = serverTime - Date.now();

  function update() {
    const elapsed = (Date.now() + offset) - state.roundStartTime;
    const remaining = Math.max(0, state.roundDuration - elapsed);
    const secs = Math.ceil(remaining / 1000);
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    const display = `${m}:${String(s).padStart(2, '0')}`;

    const timerEl = $('game-timer');
    const timerM = $('game-timer-m');
    if (timerEl) {
      timerEl.textContent = display;
      timerEl.className = 'game-timer' + (secs <= 10 ? ' danger' : secs <= 30 ? ' warning' : '');
    }
    if (timerM) {
      timerM.textContent = display;
      timerM.className = 'game-timer-mobile' + (secs <= 10 ? ' danger' : '');
    }

    if (secs <= 10 && secs > 0) window.SFX?.tick();
    if (remaining <= 0) clearInterval(state.timerInterval);
  }

  update();
  state.timerInterval = setInterval(update, 500);
}

function stopTimer() { clearInterval(state.timerInterval); }

// ─────────────────────────────────────────────────────────────
//  KEYBOARD INPUT
// ─────────────────────────────────────────────────────────────

document.addEventListener('keydown', e => {
  if (!document.getElementById('screen-game').classList.contains('active')) return;
  if (state.solved || state.failed || state.animating) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;

  if (e.key === 'Enter')     handleKey('ENTER');
  else if (e.key === 'Backspace') handleKey('⌫');
  else if (/^[A-Za-z]$/.test(e.key)) handleKey(e.key.toUpperCase());
});

function handleKey(k) {
  if (state.solved || state.failed || state.animating) return;
  if (state.phase !== 'playing') return;

  if (k === '⌫') {
    if (state.currentInput.length > 0) {
      state.currentInput = state.currentInput.slice(0, -1);
      updateCurrentRow();
    }
    return;
  }

  if (k === 'ENTER') {
    submitGuess();
    return;
  }

  if (state.currentInput.length < state.wordLength) {
    state.currentInput += k;
    updateCurrentRow();
    window.SFX?.type();
  }
}

function updateCurrentRow() {
  for (let c = 0; c < state.wordLength; c++) {
    const tile = $(`tile-${state.currentRow}-${c}`);
    if (!tile) continue;
    const letter = state.currentInput[c] || '';
    tile.textContent = letter;
    tile.classList.toggle('filled', letter !== '');
    if (letter) { tile.classList.add('pop-anim'); setTimeout(() => tile.classList.remove('pop-anim'), 120); }
  }
}

// ─────────────────────────────────────────────────────────────
//  SUBMIT GUESS
// ─────────────────────────────────────────────────────────────

function submitGuess() {
  if (state.currentInput.length < state.wordLength) {
    shakeRow(state.currentRow);
    showMessage('Not enough letters', 'error');
    window.SFX?.invalid();
    return;
  }
  socket.emit('guess', { guess: state.currentInput });
}

// ─────────────────────────────────────────────────────────────
//  REVEAL ROW
// ─────────────────────────────────────────────────────────────

function revealRow(row, word, result, onComplete) {
  state.animating = true;
  const colors = { correct: '#2d8a5e', present: '#c5960a', absent: '#1c2e50' };

  result.forEach((state_result, c) => {
    const tile = $(`tile-${row}-${c}`);
    if (!tile) return;

    setTimeout(() => {
      tile.classList.add('flip-anim');
      window.SFX?.flip(c);

      // Apply colour at the midpoint of flip
      setTimeout(() => {
        tile.classList.add(state_result);
        tile.style.backgroundColor = colors[state_result];
        tile.style.borderColor = colors[state_result];
      }, 250); // halfway through 500ms flip

      // Clean up animation class after it completes
      setTimeout(() => {
        tile.classList.remove('flip-anim');
      }, 520);

    }, c * 130);
  });

  // All tiles done
  setTimeout(() => {
    state.animating = false;
    if (onComplete) onComplete();
  }, result.length * 130 + 550);
}

function shakeRow(row) {
  for (let c = 0; c < state.wordLength; c++) {
    const tile = $(`tile-${row}-${c}`);
    if (tile) {
      tile.classList.add('shake');
      setTimeout(() => tile.classList.remove('shake'), 500);
    }
  }
}

function bounceRow(row) {
  for (let c = 0; c < state.wordLength; c++) {
    const tile = $(`tile-${row}-${c}`);
    if (tile) {
      setTimeout(() => {
        tile.classList.add('bounce');
        setTimeout(() => tile.classList.remove('bounce'), 500);
      }, c * 70);
    }
  }
}

// ─────────────────────────────────────────────────────────────
//  UPDATE KEYBOARD COLOURS
// ─────────────────────────────────────────────────────────────

function updateKeyboard(word, result) {
  const priority = { correct: 3, present: 2, absent: 1 };
  result.forEach((s, i) => {
    const letter = word[i];
    if ((priority[s] || 0) > (priority[state.keyStates[letter]] || 0)) {
      state.keyStates[letter] = s;
    }
  });

  document.querySelectorAll('.key[data-key]').forEach(btn => {
    const k = btn.dataset.key;
    if (state.keyStates[k]) {
      btn.className = `key${['ENTER','⌫'].includes(k) ? ' wide' : ''} ${state.keyStates[k]}`;
    }
  });
}

// ─────────────────────────────────────────────────────────────
//  LEADERBOARD RENDER
// ─────────────────────────────────────────────────────────────

function renderLeaderboard(data, containerId, showRoundPips = false) {
  const el = $(containerId);
  if (!el) return;
  el.innerHTML = '';

  const rankClasses = ['r1', 'r2', 'r3'];

  data.forEach((team, idx) => {
    const isYou = team.id === state.myId;
    const row = document.createElement('div');
    row.className = `lb-row${isYou ? ' lb-you' : ''}`;

    if (containerId === 'leaderboard') {
      // Sidebar compact leaderboard
      row.innerHTML = `
        <span class="lb-rank ${rankClasses[idx] || ''}">${idx + 1}</span>
        <span class="lb-name">${escHtml(team.name)}${isYou ? ' ★' : ''}</span>
        ${team.solved ? '<span class="lb-solved"></span>' : ''}
        <span class="lb-score">${team.totalScore}</span>
      `;
    } else {
      // Full leaderboard (round-end / game-over)
      row.className = `go-lb-row${idx === 0 ? ' winner' : ''}`;
      const pips = (team.roundScores || []).map((s, r) =>
        `<span class="go-lb-pip${s > 0 ? ' s' : ''}">${s}</span>`
      ).join('');
      row.innerHTML = `
        <span class="go-lb-rank ${rankClasses[idx] || ''}">${idx + 1}</span>
        <span class="go-lb-name">${escHtml(team.name)}${isYou ? ' ★' : ''}</span>
        <div class="go-lb-rounds">${pips}</div>
        <span class="go-lb-total">${team.totalScore}</span>
      `;
    }

    el.appendChild(row);
  });
}

function renderRoundEndLeaderboard(data) {
  const el = $('re-leaderboard');
  if (!el) return;
  el.innerHTML = '';
  const rankClasses = ['r1', 'r2', 'r3'];

  data.forEach((team, idx) => {
    const isYou = team.id === state.myId;
    const row = document.createElement('div');
    row.className = `re-lb-row${isYou ? ' re-you' : ''}`;
    const currentRoundScore = team.roundScores?.[state.round - 1] ?? 0;
    row.innerHTML = `
      <span class="re-lb-rank ${rankClasses[idx] || ''}">${idx + 1}</span>
      <span class="re-lb-name">${escHtml(team.name)}${isYou ? ' ★' : ''}</span>
      <span class="re-lb-round">+${currentRoundScore}</span>
      <span class="re-lb-total">${team.totalScore}</span>
    `;
    el.appendChild(row);
  });
}

// ─────────────────────────────────────────────────────────────
//  PLAYERS LIST
// ─────────────────────────────────────────────────────────────

function updatePlayersList(players) {
  // Waiting room list
  const list = $('players-list');
  if (list) {
    list.innerHTML = players.map(p =>
      `<div class="player-chip">${escHtml(p.name)}</div>`
    ).join('');
  }

  // Lobby count
  const lobbyCount = $('lobby-count');
  if (lobbyCount) lobbyCount.textContent = players.length;

  // Sidebar list
  const sidebar = $('players-sidebar');
  if (sidebar) {
    sidebar.innerHTML = players.map(p => `
      <div class="ps-item">
        <div class="ps-dot"></div>
        <span>${escHtml(p.name)}</span>
      </div>
    `).join('');
  }
}

// ─────────────────────────────────────────────────────────────
//  LIVE FEED
// ─────────────────────────────────────────────────────────────

function addFeedItem(text, type = '') {
  const feed = $('live-feed');
  if (!feed) return;
  const item = document.createElement('div');
  item.className = `feed-item ${type}`;
  item.textContent = text;
  feed.insertBefore(item, feed.firstChild);
  // Keep feed to last 20 items
  while (feed.children.length > 20) feed.removeChild(feed.lastChild);
}

// ─────────────────────────────────────────────────────────────
//  RESET GAME STATE FOR NEW ROUND
// ─────────────────────────────────────────────────────────────

function resetRound() {
  state.currentRow = 0;
  state.currentInput = '';
  state.keyStates = {};
  state.guessCount = 0;
  state.solved = false;
  state.failed = false;
  state.animating = false;

  // Hide overlays
  $('solved-overlay').classList.add('hidden');
  $('failed-overlay').classList.add('hidden');
  $('message-bar').classList.add('hidden');

  buildKeyboard();
  buildBoard(state.wordLength);

  // Clear live feed for new round
  const feed = $('live-feed');
  if (feed) feed.innerHTML = '';
}

// ─────────────────────────────────────────────────────────────
//  COUNTDOWN ANIMATION
// ─────────────────────────────────────────────────────────────

function runCountdown(roundNum, startsIn, onDone) {
  $('countdown-round').textContent = roundNum;
  showScreen('screen-countdown');

  const steps = Math.ceil(startsIn / 1000);
  let remaining = steps;

  function step() {
    $('countdown-num').textContent = remaining;
    window.SFX?.tick();
    if (remaining <= 0) { onDone(); return; }
    remaining--;
    setTimeout(step, 1000);
  }
  step();
}

// ─────────────────────────────────────────────────────────────
//  CONFETTI
// ─────────────────────────────────────────────────────────────

function launchConfetti() {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const pieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height,
    w: Math.random() * 12 + 6,
    h: Math.random() * 8 + 4,
    rot: Math.random() * Math.PI * 2,
    speed: Math.random() * 3 + 2,
    drift: (Math.random() - .5) * 2,
    color: ['#c9a84c','#f0d98b','#3baf78','#e05252','#5b8de0','#fff'][Math.floor(Math.random() * 6)],
  }));

  let frame;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
      p.y += p.speed; p.x += p.drift; p.rot += .05;
    });
    if (pieces.every(p => p.y > canvas.height + 20)) {
      cancelAnimationFrame(frame);
      canvas.remove();
      return;
    }
    frame = requestAnimationFrame(draw);
  }
  draw();
  setTimeout(() => { cancelAnimationFrame(frame); canvas.remove(); }, 6000);
}

// ─────────────────────────────────────────────────────────────
//  UTILITY
// ─────────────────────────────────────────────────────────────

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─────────────────────────────────────────────────────────────
//  SOCKET EVENT HANDLERS
// ─────────────────────────────────────────────────────────────

// ── JOINED ───────────────────────────────────────────────────
socket.on('joined', (data) => {
  state.myId = data.id;
  state.phase = data.phase;
  state.round = data.round;
  state.totalRounds = data.totalRounds;

  $('waiting-team-name').textContent = data.name;

  if (data.phase === 'playing') {
    // Rejoin mid-round
    state.wordLength = data.wordLength || 5;
    showScreen('screen-game');
    $('game-round').textContent = data.round;
    $('game-round-m').textContent = data.round;
    $('game-hint').textContent = data.hint || '';
    $('game-hint-m').textContent = data.hint || '';
    $('game-category').textContent = data.category || '';
    resetRound();
    if (data.roundStartTime) {
      startTimer(data.serverTime, data.roundStartTime, data.timeLeft + (Date.now() - data.serverTime));
    }
  } else {
    showScreen('screen-waiting');
  }
});

// ── PLAYERS UPDATE ───────────────────────────────────────────
socket.on('players_update', (data) => {
  updatePlayersList(data.players);
  $('lobby-count').textContent = data.count;
});

// ── LEADERBOARD UPDATE ───────────────────────────────────────
socket.on('leaderboard_update', (data) => {
  renderLeaderboard(data, 'leaderboard');
});

// ── ROUND COUNTDOWN ──────────────────────────────────────────
socket.on('round_countdown', (data) => {
  runCountdown(data.round, data.startsIn, () => {
    // Wait for round_start event
  });
});

// ── ROUND START ───────────────────────────────────────────────
socket.on('round_start', (data) => {
  state.phase = 'playing';
  state.round = data.round;
  state.wordLength = data.wordLength || 5;

  // Update UI labels
  $('game-round').textContent = data.round;
  $('game-round-m').textContent = data.round;
  $('game-hint').textContent = data.hint;
  $('game-hint-m').textContent = data.hint;
  $('game-category').textContent = data.category;

  resetRound();
  showScreen('screen-game');
  startTimer(data.serverTime, data.serverTime, data.duration);

  addFeedItem(`⚡ Round ${data.round} started! Category: ${data.category}`);
});

// ── GUESS RESULT ──────────────────────────────────────────────
socket.on('guess_result', (data) => {
  const { word, result, solved, guessNum, score, solveTime } = data;
  const row = guessNum - 1;

  // Fill tiles with letters first (they may already have them from typing)
  for (let c = 0; c < word.length; c++) {
    const tile = $(`tile-${row}-${c}`);
    if (tile) tile.textContent = word[c];
  }

  // Animate reveal
  revealRow(row, word, result, () => {
    updateKeyboard(word, result);

    if (solved) {
      state.solved = true;
      bounceRow(row);
      window.SFX?.win();

      $('solved-word-display').textContent = word;
      $('solved-score').textContent = score;
      $('solved-overlay').classList.remove('hidden');

      addFeedItem(`✅ You solved it in ${guessNum} guess${guessNum > 1 ? 'es' : ''}! (+${score} pts)`, 'first-solve');
    } else {
      state.currentRow = guessNum;
      state.currentInput = '';
    }
  });

  state.guessCount = guessNum;
});

// ── ROUND FAILED ─────────────────────────────────────────────
socket.on('round_failed', (data) => {
  state.failed = true;
  stopTimer();
  window.SFX?.wrong();
  $('failed-word-display').textContent = data.word;
  $('failed-overlay').classList.remove('hidden');
  addFeedItem(`❌ You ran out of guesses!`, 'failed');
});

// ── FIRST SOLVE ──────────────────────────────────────────────
socket.on('first_solve', (data) => {
  addFeedItem(`🥇 ${data.teamName} solved it FIRST!`, 'first-solve');
  showMessage(`🥇 ${data.teamName} was FIRST to solve!`, 'info', 3000);
});

// ── TEAM FINISHED ────────────────────────────────────────────
socket.on('team_finished', (data) => {
  if (data.isFirstSolver) {
    addFeedItem(`🥇 ${data.teamName}: first solve! +${data.score} pts`, 'first-solve');
  } else if (data.failed) {
    addFeedItem(`❌ ${data.teamName}: did not solve`, 'failed');
  } else {
    addFeedItem(`✅ ${data.teamName}: ${data.guesses} guess${data.guesses > 1 ? 'es' : ''} · +${data.score} pts`);
  }
});

// ── ROUND END ────────────────────────────────────────────────
socket.on('round_end', (data) => {
  state.phase = 'round_end';
  stopTimer();

  $('re-round').textContent = data.round;
  $('re-word').textContent = data.word;
  $('re-hint').textContent = data.hint;

  renderRoundEndLeaderboard(data.leaderboard);

  if (data.isGameOver) {
    $('re-next-info').textContent = 'Final results coming up…';
  } else {
    $('re-next-info').textContent = 'Next round starting soon…';
  }

  showScreen('screen-round-end');
});

// ── GAME OVER ────────────────────────────────────────────────
socket.on('game_over', (data) => {
  state.phase = 'game_over';
  stopTimer();

  const winner = data.leaderboard[0];
  if (winner) {
    $('go-winner').textContent = `🏆 ${winner.name} wins with ${winner.totalScore} points!`;
  }

  renderLeaderboard(data.leaderboard, 'go-leaderboard');

  showScreen('screen-gameover');
  launchConfetti();
  window.SFX?.win();
});

// ── GAME RESET ───────────────────────────────────────────────
socket.on('game_reset', (data) => {
  state.phase = 'lobby';
  state.round = 1;
  state.keyStates = {};
  state.solved = false;
  state.failed = false;
  stopTimer();
  showScreen('screen-waiting');
  showMessage('Game has been reset by the host.', 'info', 4000);
});

// ── ROUND COUNTDOWN ──────────────────────────────────────────
socket.on('round_countdown', (data) => {
  runCountdown(data.round, data.startsIn, () => {});
});

// ── ERROR ────────────────────────────────────────────────────
socket.on('error', (data) => {
  showMessage(data.message, 'error');
  if (data.message.includes('not a valid word') || data.message.includes('not a real')) {
    shakeRow(state.currentRow);
    window.SFX?.invalid();
  }
});

// ── CONNECT / DISCONNECT ──────────────────────────────────────
socket.on('connect', () => {
  if (state.myName) socket.emit('join', { teamName: state.myName });
});

socket.on('disconnect', () => {
  showMessage('Connection lost. Reconnecting…', 'error', 0);
});

socket.on('reconnect', () => {
  $('message-bar').classList.add('hidden');
});

// ─────────────────────────────────────────────────────────────
//  INIT: Build keyboard immediately
// ─────────────────────────────────────────────────────────────
buildKeyboard();
buildBoard(5);
