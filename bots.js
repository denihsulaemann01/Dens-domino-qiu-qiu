/*
 * Bot meja otomatis — tambahan untuk Domino Qiu Qiu.
 * Host menghitung 15 detik, lalu mengisi kursi kosong dengan bot.
 * Jika 4 manusia sudah bergabung lebih cepat, ronde langsung dimulai.
 */
(() => {
  "use strict";
  const originalEnterRoom = enterRoom;
  const originalHandleMessage = handleMessage;
  const originalStartGame = startGame;
  let countdownTimer = null;
  let countdownValue = 15;
  let autoStarting = false;
  let roomToken = 0;

  function updateCountdownText() {
    const hint = document.getElementById("gameHint");
    const sub = document.getElementById("tableSub");
    if (!hint || !sub || !state.isHost || state.phase !== "waiting") return;
    const humans = state.players.filter(p => !p.isBot).length;
    const bots = state.players.filter(p => p.isBot).length;
    hint.textContent = `Komputer bergabung dalam ${countdownValue} detik. Pemain: ${humans}, komputer: ${bots}.`;
    sub.textContent = `Komputer masuk dalam ${countdownValue} detik`;
  }

  function stopCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = null;
  }

  async function autoStartIfReady() {
    if (!state.isHost || state.phase !== "waiting" || autoStarting) return;
    if (state.players.length < 2) return;
    if (state.players.length < 4 && countdownValue > 0) return;
    autoStarting = true;
    stopCountdown();
    try {
      await send("state", publicState());
      await originalStartGame();
    } finally {
      autoStarting = false;
    }
  }

  async function fillBotsAndStart() {
    if (!state.isHost || state.phase !== "waiting") return;
    const humans = state.players.filter(p => !p.isBot);
    const occupiedSeats = new Set(state.players.map(p => p.seat));
    for (let seat = 0; seat < 4; seat++) {
      if (!occupiedSeats.has(seat)) {
        state.players.push({
          id: `bot-${state.room}-${seat}-${Date.now()}`,
          name: `Komputer ${seat}`,
          seat,
          isBot: true
        });
      }
    }
    state.players.sort((a,b) => a.seat - b.seat);
    await send("state", publicState());
    render();
    toast("Komputer mengisi kursi kosong.");
    if (state.players.length >= 2) {
      autoStarting = true;
      try { await originalStartGame(); }
      finally { autoStarting = false; }
    }
  }

  function beginHostCountdown(token) {
    stopCountdown();
    countdownValue = 15;
    autoStarting = false;
    const tick = async () => {
      if (token !== roomToken || !state.room || !state.isHost || state.phase !== "waiting") {
        stopCountdown();
        return;
      }
      updateCountdownText();
      if (state.players.length >= 4) {
        stopCountdown();
        await autoStartIfReady();
        return;
      }
      if (countdownValue <= 0) {
        stopCountdown();
        await fillBotsAndStart();
        return;
      }
      countdownValue -= 1;
    };
    updateCountdownText();
    countdownTimer = setInterval(tick, 1000);
  }

  enterRoom = async function(room, isHost) {
    roomToken += 1;
    const token = roomToken;
    stopCountdown();
    countdownValue = 15;
    autoStarting = false;
    await originalEnterRoom(room, isHost);
    if (!isHost) return;
    const waitForConnection = setInterval(() => {
      if (token !== roomToken || !state.room) {
        clearInterval(waitForConnection);
        return;
      }
      if (state.connected && state.isHost) {
        clearInterval(waitForConnection);
        beginHostCountdown(token);
      }
    }, 150);
    setTimeout(() => clearInterval(waitForConnection), 10000);
  };

  handleMessage = function(msg) {
    originalHandleMessage(msg);
    if (msg && msg.type === "join" && state.isHost && state.phase === "waiting") {
      if (state.players.filter(p => !p.isBot).length >= 4) {
        stopCountdown();
        countdownValue = 0;
        autoStartIfReady();
      } else {
        updateCountdownText();
      }
    }
  };

  startGame = async function() {
    stopCountdown();
    return originalStartGame();
  };

  const originalNextRound = nextRound;
  nextRound = async function() {
    stopCountdown();
    countdownValue = 15;
    autoStarting = false;
    const result = await originalNextRound();
    if (state.isHost && state.room) beginHostCountdown(roomToken);
    return result;
  };

  const originalLeaveRoom = leaveRoom;
  leaveRoom = function() {
    roomToken += 1;
    stopCountdown();
    countdownValue = 15;
    autoStarting = false;
    return originalLeaveRoom();
  };
})();