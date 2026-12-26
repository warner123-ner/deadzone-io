const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/index.html', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/style.css', (req, res) => res.sendFile(path.join(__dirname, 'style.css')));
app.get('/client.js', (req, res) => res.sendFile(path.join(__dirname, 'client.js')));
app.get('/health', (req, res) => res.status(200).send('OK'));

/**
 * ============================================================================
 * KONFIGURASI GAME SERVER OTORITATIF (ANTI-CHEAT)
 * ============================================================================
 */
const MATCH_DURATION_SEC = 300; // 5 menit
const SCORE_LIMITS = {
  '1v1': 20, // First to 20 Kills
  '4v4': 50, // First to 50 Kills
};
const HEADSHOT_MULTIPLIER = 2.5;
const ARENA_HALF_BOUND = 35.6;

const WEAPON_STATS = {
  ar: { damage: 26, magSize: 30, fireIntervalMs: 88, reloadTimeMs: 1550, maxRange: 130 },
  sniper: { damage: 100, magSize: 5, fireIntervalMs: 1050, reloadTimeMs: 2100, maxRange: 220 },
  smg: { damage: 18, magSize: 36, fireIntervalMs: 58, reloadTimeMs: 1200, maxRange: 85 },
};

const SPAWN_POINTS = {
  blue: [
    { x: -8, y: 0, z: 28, yaw: 0 },
    { x: -2.5, y: 0, z: 29, yaw: 0 },
    { x: 2.5, y: 0, z: 29, yaw: 0 },
    { x: 8, y: 0, z: 28, yaw: 0 },
  ],
  red: [
    { x: -8, y: 0, z: -28, yaw: Math.PI },
    { x: -2.5, y: 0, z: -29, yaw: Math.PI },
    { x: 2.5, y: 0, z: -29, yaw: Math.PI },
    { x: 8, y: 0, z: -28, yaw: Math.PI },
  ],
};

const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function getBalancedTeam(room) {
  let blue = 0;
  let red = 0;
  for (const p of room.players.values()) {
    if (p.team === 'blue') blue++;
    else red++;
  }
  return blue <= red ? 'blue' : 'red';
}

function pickSpawn(team, indexOffset = 0) {
  const list = SPAWN_POINTS[team];
  return list[indexOffset % list.length];
}

function dist3D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function serializePlayers(room) {
  return Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    team: p.team,
    weaponId: p.weaponId,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    pitch: p.pitch,
    hp: p.hp,
    alive: p.alive,
    kills: p.kills,
    deaths: p.deaths,
    isSprinting: p.isSprinting,
    isCrouching: p.isCrouching,
    isSliding: p.isSliding,
  }));
}

function startRoomTimer(room) {
  if (room.timerInterval) clearInterval(room.timerInterval);
  room.timerInterval = setInterval(() => {
    if (!rooms.has(room.code) || room.status !== 'playing') return;
    room.timeRemaining = Math.max(0, room.timeRemaining - 1);
    io.to(room.code).emit('matchTimerUpdate', { timeRemaining: room.timeRemaining });

    if (room.timeRemaining <= 0) {
      endMatch(room, 'time');
    }
  }, 1000);
}

function endMatch(room, reason) {
  if (room.status === 'ended') return;
  room.status = 'ended';

  if (room.timerInterval) {
    clearInterval(room.timerInterval);
    room.timerInterval = null;
  }

  for (const p of room.players.values()) {
    if (p.respawnTimer) {
      clearTimeout(p.respawnTimer);
      p.respawnTimer = null;
    }
    if (p.reloadTimer) {
      clearTimeout(p.reloadTimer);
      p.reloadTimer = null;
    }
    p.isReloading = false;
  }

  let winnerTeam = 'draw';
  if (room.scores.blue > room.scores.red) winnerTeam = 'blue';
  else if (room.scores.red > room.scores.blue) winnerTeam = 'red';

  const serialized = serializePlayers(room);
  const sortedForMvp = [...serialized].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const mvp = sortedForMvp[0] || null;

  io.to(room.code).emit('matchEnded', {
    winnerTeam,
    reason,
    scores: room.scores,
    scoreLimit: room.scoreLimit,
    mvp,
    players: serialized,
  });
}

function removePlayerFromCurrentRoom(socket) {
  const code = socket.data.roomCode;
  if (!code || !rooms.has(code)) return;

  const room = rooms.get(code);
  const removed = room.players.get(socket.id);
  if (!removed) return;

  if (removed.respawnTimer) clearTimeout(removed.respawnTimer);
  if (removed.reloadTimer) clearTimeout(removed.reloadTimer);

  room.players.delete(socket.id);
  socket.leave(code);
  socket.data.roomCode = null;

  if (room.players.size === 0) {
    if (room.timerInterval) clearInterval(room.timerInterval);
    rooms.delete(code);
    console.log(`[ROOM] Room ${code} dihapus (kosong).`);
  } else {
    io.to(code).emit('playerLeft', { id: socket.id });
    io.to(code).emit('scoreboardUpdate', {
      scores: room.scores,
      players: serializePlayers(room),
    });
  }
}

io.on('connection', (socket) => {
  console.log(`[CONNECT] Player terhubung: ${socket.id}`);

  socket.on('pingCheck', (clientTime) => {
    socket.emit('pongCheck', clientTime);
  });

  socket.on('createRoom', ({ name, mode, weaponId }, callback) => {
    removePlayerFromCurrentRoom(socket);

    const safeMode = mode === '1v1' ? '1v1' : '4v4';
    const maxPlayers = safeMode === '1v1' ? 2 : 8;
    const scoreLimit = SCORE_LIMITS[safeMode];
    const safeName = (String(name || '').trim() || `Agent_${socket.id.slice(0, 4)}`).slice(0, 16);
    const safeWeapon = WEAPON_STATS[weaponId] ? weaponId : 'ar';

    const code = generateRoomCode();
    const room = {
      code,
      mode: safeMode,
      maxPlayers,
      scoreLimit,
      status: 'playing',
      timeRemaining: MATCH_DURATION_SEC,
      timerInterval: null,
      scores: { blue: 0, red: 0 },
      players: new Map(),
    };

    const spawn = pickSpawn('blue', 0);
    const player = {
      id: socket.id,
      name: safeName,
      team: 'blue',
      weaponId: safeWeapon,
      ammo: WEAPON_STATS[safeWeapon].magSize,
      isReloading: false,
      reloadTimer: null,
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      yaw: spawn.yaw,
      pitch: 0,
      hp: 100,
      alive: true,
      kills: 0,
      deaths: 0,
      isSprinting: false,
      isCrouching: false,
      isSliding: false,
      lastShotTime: 0,
      respawnTimer: null,
    };

    room.players.set(socket.id, player);
    rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;
    startRoomTimer(room);

    if (typeof callback === 'function') {
      callback({
        ok: true,
        roomCode: code,
        mode: room.mode,
        scoreLimit: room.scoreLimit,
        timeRemaining: room.timeRemaining,
        maxPlayers: room.maxPlayers,
        player,
        players: serializePlayers(room),
        scores: room.scores,
      });
    }
  });

  socket.on('joinRoom', ({ name, code, weaponId }, callback) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);

    if (!room) {
      if (typeof callback === 'function') callback({ ok: false, error: `Room "${cleanCode}" tidak ditemukan!` });
      return;
    }
    if (room.players.size >= room.maxPlayers) {
      if (typeof callback === 'function') callback({ ok: false, error: `Room ${cleanCode} sudah penuh (${room.maxPlayers}/${room.maxPlayers})!` });
      return;
    }

    removePlayerFromCurrentRoom(socket);

    const safeName = (String(name || '').trim() || `Agent_${socket.id.slice(0, 4)}`).slice(0, 16);
    const safeWeapon = WEAPON_STATS[weaponId] ? weaponId : 'ar';
    const team = getBalancedTeam(room);
    const teamCount = Array.from(room.players.values()).filter((p) => p.team === team).length;
    const spawn = pickSpawn(team, teamCount);

    const player = {
      id: socket.id,
      name: safeName,
      team,
      weaponId: safeWeapon,
      ammo: WEAPON_STATS[safeWeapon].magSize,
      isReloading: false,
      reloadTimer: null,
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      yaw: spawn.yaw,
      pitch: 0,
      hp: 100,
      alive: room.status === 'playing',
      kills: 0,
      deaths: 0,
      isSprinting: false,
      isCrouching: false,
      isSliding: false,
      lastShotTime: 0,
      respawnTimer: null,
    };

    room.players.set(socket.id, player);
    socket.join(cleanCode);
    socket.data.roomCode = cleanCode;

    socket.to(cleanCode).emit('playerJoined', {
      id: player.id,
      name: player.name,
      team: player.team,
      weaponId: player.weaponId,
      x: player.x,
      y: player.y,
      z: player.z,
      yaw: player.yaw,
      pitch: player.pitch,
      hp: player.hp,
      alive: player.alive,
      kills: player.kills,
      deaths: player.deaths,
      isSprinting: player.isSprinting,
      isCrouching: player.isCrouching,
      isSliding: player.isSliding,
    });

    io.to(cleanCode).emit('scoreboardUpdate', {
      scores: room.scores,
      players: serializePlayers(room),
    });

    if (typeof callback === 'function') {
      callback({
        ok: true,
        roomCode: cleanCode,
        mode: room.mode,
        scoreLimit: room.scoreLimit,
        timeRemaining: room.timeRemaining,
        maxPlayers: room.maxPlayers,
        player,
        players: serializePlayers(room),
        scores: room.scores,
      });
    }
  });

  socket.on('leaveRoom', () => removePlayerFromCurrentRoom(socket));

  socket.on('playerMove', (data) => {
    const code = socket.data.roomCode;
    if (!code || !rooms.has(code)) return;
    const room = rooms.get(code);
    const p = room.players.get(socket.id);
    if (!p || !p.alive || room.status !== 'playing') return;

    p.x = Math.max(-ARENA_HALF_BOUND, Math.min(ARENA_HALF_BOUND, Number(data.x) || 0));
    p.y = Math.max(0, Math.min(12, Number(data.y) || 0));
    p.z = Math.max(-ARENA_HALF_BOUND, Math.min(ARENA_HALF_BOUND, Number(data.z) || 0));
    p.yaw = Number(data.yaw) || 0;
    p.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, Number(data.pitch) || 0));
    p.isSprinting = Boolean(data.isSprinting);
    p.isCrouching = Boolean(data.isCrouching);
    p.isSliding = Boolean(data.isSliding);

    socket.to(code).emit('playerMoved', {
      id: socket.id,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      isSprinting: p.isSprinting,
      isCrouching: p.isCrouching,
      isSliding: p.isSliding,
      weaponId: p.weaponId,
    });
  });

  socket.on('changeWeapon', ({ weaponId }) => {
    const code = socket.data.roomCode;
    if (!code || !rooms.has(code)) return;
    const room = rooms.get(code);
    const p = room.players.get(socket.id);
    if (!p || !WEAPON_STATS[weaponId]) return;

    if (p.reloadTimer) {
      clearTimeout(p.reloadTimer);
      p.reloadTimer = null;
    }
    p.isReloading = false;
    p.weaponId = weaponId;
    p.ammo = WEAPON_STATS[weaponId].magSize;

    socket.emit('ammoSync', { ammo: p.ammo, isReloading: false });
    socket.to(code).emit('playerWeaponChanged', { id: socket.id, weaponId });
    io.to(code).emit('scoreboardUpdate', {
      scores: room.scores,
      players: serializePlayers(room),
    });
  });

  socket.on('playerReload', () => {
    const code = socket.data.roomCode;
    if (!code || !rooms.has(code)) return;
    const room = rooms.get(code);
    const p = room.players.get(socket.id);
    if (!p || !p.alive || room.status !== 'playing') return;

    const spec = WEAPON_STATS[p.weaponId];
    if (p.isReloading || p.ammo >= spec.magSize) return;

    p.isReloading = true;
    socket.emit('ammoSync', { ammo: p.ammo, isReloading: true });

    p.reloadTimer = setTimeout(() => {
      p.reloadTimer = null;
      if (!rooms.has(code) || !room.players.has(socket.id)) return;
      p.isReloading = false;
      p.ammo = spec.magSize;
      socket.emit('ammoSync', { ammo: p.ammo, isReloading: false });
    }, spec.reloadTimeMs);
  });

  socket.on('playerShoot', (data) => {
    const code = socket.data.roomCode;
    if (!code || !rooms.has(code)) return;
    const room = rooms.get(code);
    const shooter = room.players.get(socket.id);
    if (!shooter || !shooter.alive || room.status !== 'playing') return;

    const spec = WEAPON_STATS[shooter.weaponId];
    const now = Date.now();

    if (shooter.isReloading || shooter.ammo <= 0) {
      socket.emit('ammoSync', { ammo: shooter.ammo, isReloading: shooter.isReloading });
      return;
    }

    if (now - shooter.lastShotTime < spec.fireIntervalMs) {
      return;
    }

    const start = data && data.start ? data.start : null;
    const end = data && data.end ? data.end : null;
    if (!start || !end) return;

    const shooterEyePos = { x: shooter.x, y: shooter.y + 1.5, z: shooter.z };
    if (dist3D(shooterEyePos, start) > 4.5) {
      return;
    }

    shooter.ammo -= 1;
    shooter.lastShotTime = now;

    socket.to(code).emit('remoteShoot', {
      shooterId: socket.id,
      start,
      end,
      hitNormal: data.hitNormal || null,
      weaponId: shooter.weaponId,
    });

    if (data.hitPlayerId) {
      const target = room.players.get(data.hitPlayerId);
      if (!target || !target.alive || target.team === shooter.team) return;

      const targetCenter = { x: target.x, y: target.y + 1.0, z: target.z };
      const shotDistance = dist3D(shooterEyePos, targetCenter);

      if (shotDistance > spec.maxRange + 2.0) return;
      if (dist3D(targetCenter, end) > 4.5) return;

      const isHeadshot = data.hitbox === 'head';
      const damage = Math.round(spec.damage * (isHeadshot ? HEADSHOT_MULTIPLIER : 1));
      target.hp = Math.max(0, target.hp - damage);

      io.to(code).emit('playerDamaged', {
        targetId: target.id,
        hp: target.hp,
        attackerId: shooter.id,
        damage,
        isHeadshot,
      });

      if (target.hp <= 0) {
        target.alive = false;
        target.isCrouching = false;
        target.isSliding = false;
        if (target.reloadTimer) {
          clearTimeout(target.reloadTimer);
          target.reloadTimer = null;
        }
        target.isReloading = false;
        target.deaths += 1;
        shooter.kills += 1;
        room.scores[shooter.team] += 1;

        io.to(code).emit('playerKilled', {
          killerId: shooter.id,
          killerName: shooter.name,
          killerTeam: shooter.team,
          victimId: target.id,
          victimName: target.name,
          victimTeam: target.team,
          weaponId: shooter.weaponId,
          isHeadshot,
          scores: room.scores,
          players: serializePlayers(room),
        });

        if (room.scores[shooter.team] >= room.scoreLimit) {
          endMatch(room, 'score');
          return;
        }

        target.respawnTimer = setTimeout(() => {
          target.respawnTimer = null;
          if (!rooms.has(code) || !room.players.has(target.id) || room.status !== 'playing') return;

          const idx = Math.floor(Math.random() * SPAWN_POINTS[target.team].length);
          const sp = pickSpawn(target.team, idx);
          target.hp = 100;
          target.alive = true;
          target.isCrouching = false;
          target.isSliding = false;
          target.ammo = WEAPON_STATS[target.weaponId].magSize;
          target.isReloading = false;
          target.x = sp.x;
          target.y = sp.y;
          target.z = sp.z;
          target.yaw = sp.yaw;
          target.pitch = 0;

          io.to(code).emit('playerRespawn', {
            id: target.id,
            x: sp.x,
            y: sp.y,
            z: sp.z,
            yaw: sp.yaw,
            hp: 100,
            ammo: target.ammo,
          });
          io.to(code).emit('scoreboardUpdate', {
            scores: room.scores,
            players: serializePlayers(room),
          });
        }, 3000);
      }
    }
  });

  socket.on('playAgain', () => {
    const code = socket.data.roomCode;
    if (!code || !rooms.has(code)) return;
    const room = rooms.get(code);
    if (room.status !== 'ended') return;

    room.status = 'playing';
    room.timeRemaining = MATCH_DURATION_SEC;
    room.scores = { blue: 0, red: 0 };

    let blueIdx = 0;
    let redIdx = 0;
    for (const p of room.players.values()) {
      const sp = pickSpawn(p.team, p.team === 'blue' ? blueIdx++ : redIdx++);
      p.kills = 0;
      p.deaths = 0;
      p.hp = 100;
      p.alive = true;
      p.isCrouching = false;
      p.isSliding = false;
      p.isReloading = false;
      p.ammo = WEAPON_STATS[p.weaponId].magSize;
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.pitch = 0;
    }

    startRoomTimer(room);

    io.to(code).emit('matchRestarted', {
      timeRemaining: room.timeRemaining,
      scoreLimit: room.scoreLimit,
      scores: room.scores,
      players: serializePlayers(room),
    });
  });

  socket.on('disconnect', () => {
    console.log(`[DISCONNECT] Player keluar: ${socket.id}`);
    removePlayerFromCurrentRoom(socket);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`==================================================`);
  console.log(`  DEADZONE.IO Server berjalan di port ${PORT}`);
  console.log(`==================================================`);
});