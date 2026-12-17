'use strict';
// =============================================================
//  多文化共生すごろく サーバー
//  つかいかた:  node server.js   →  http://localhost:3000
//  外部ライブラリは つかっていません（Node.js 18 以上）
// =============================================================
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const game = require('./src/game');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'rooms.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const ROOM_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3日 つかわれない へやは けす
const CODE_CHARS = 'ACDEFGHJKLMNPQRTUVWXY3479'; // まちがえやすい 文字（O/0, I/1 など）は つかわない

/** @type {Map<string, any>} */
const rooms = new Map();
/** @type {Map<string, Set<{res: http.ServerResponse, playerId: string|null}>>} */
const streams = new Map();

// ---------------- ほぞん（サーバーが 止まっても 消えない） ----------------
function loadRooms() {
  try {
    const list = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const now = Date.now();
    for (const r of list) if (now - r.updatedAt < ROOM_TTL_MS) rooms.set(r.code, r);
    console.log(`📂 ${rooms.size} へやを よみこみました`);
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('⚠️ データの よみこみに しっぱい:', e.message);
  }
}

let saveTimer = null;
function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(saveNow, 300);
}
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify([...rooms.values()]));
    fs.renameSync(tmp, DATA_FILE); // とちゅうで 止まっても ファイルが こわれない
  } catch (e) {
    console.error('⚠️ ほぞんに しっぱい:', e.message);
  }
}

function cleanupRooms() {
  const now = Date.now();
  for (const [code, r] of rooms) {
    if (now - r.updatedAt > ROOM_TTL_MS && !(streams.get(code)?.size)) rooms.delete(code);
  }
  saveSoon();
}

// ---------------- リアルタイム（Server-Sent Events） ----------------
function onlineSet(code) {
  const set = new Set();
  for (const s of streams.get(code) || []) if (s.playerId) set.add(s.playerId);
  return set;
}

function broadcast(code) {
  const room = rooms.get(code);
  const subs = streams.get(code);
  if (!room || !subs) return;
  const online = onlineSet(code);
  // 見る人（ホスト / 参加者）ごとに 見せる 内容を かえる
  for (const s of subs) s.res.write(`data: ${JSON.stringify(game.viewFor(room, s.token, online))}\n\n`);
}

function openStream(req, res, code, url) {
  const room = rooms.get(code);
  if (!room) return sendJson(res, 404, { error: 'へやが みつかりません' });
  const token = url.searchParams.get('token') || '';
  const player = game.playerByToken(room, token);
  if (!player && !game.isHost(room, token)) return sendJson(res, 403, { error: 'この へやの メンバーでは ありません' });
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 2000\n\n');
  const sub = { res, token, playerId: player ? player.id : null };
  if (!streams.has(code)) streams.set(code, new Set());
  streams.get(code).add(sub);
  broadcast(code); // オンライン表示を みんなに しらせる
  req.on('close', () => {
    streams.get(code)?.delete(sub);
    if (!streams.get(code)?.size) streams.delete(code);
    broadcast(code);
  });
}

// 接続が きれないように ときどき 合図を おくる
setInterval(() => {
  for (const subs of streams.values()) for (const s of subs) s.res.write(': ping\n\n');
}, 20000).unref();
setInterval(cleanupRooms, 60 * 60 * 1000).unref();

// ---------------- API ----------------
function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 10 * 1024) {
        reject(new game.GameError('データが 大きすぎます'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(new game.GameError('データが まちがっています'));
      }
    });
    req.on('error', reject);
  });
}

function newCode() {
  for (let len = 4; ; len++) {
    for (let i = 0; i < 50; i++) {
      let c = '';
      for (let k = 0; k < len; k++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
      if (!rooms.has(c)) return c;
    }
  }
}

function findRoom(code) {
  const room = rooms.get(String(code || '').toUpperCase());
  if (!room) throw new game.GameError('へやが みつかりません。コードを たしかめてね');
  return room;
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', 'rooms', CODE, ...]
  try {
    if (req.method === 'GET' && url.pathname === '/api/meta') {
      return sendJson(res, 200, { avatars: game.AVATARS, maxPlayers: game.MAX_PLAYERS });
    }
    if (req.method === 'POST' && url.pathname === '/api/rooms') {
      // へやを つくるのは ホスト（進行役）
      const body = await readBody(req);
      const room = game.createRoom(newCode(), body.settings);
      rooms.set(room.code, room);
      saveSoon();
      return sendJson(res, 200, { code: room.code, token: room.hostToken, role: 'host' });
    }
    if (parts[1] === 'rooms' && parts[2]) {
      const code = parts[2].toUpperCase();
      if (req.method === 'GET' && parts.length === 3) {
        // へやが あるか・token が まだ つかえるかの チェック
        const room = findRoom(code);
        const token = url.searchParams.get('token') || '';
        const role = game.isHost(room, token) ? 'host' : game.playerByToken(room, token) ? 'player' : null;
        return sendJson(res, 200, { code, phase: room.phase, players: room.players.length, role });
      }
      if (req.method === 'GET' && parts[3] === 'stream') return openStream(req, res, code, url);
      if (req.method === 'POST' && parts[3] === 'join') {
        const room = findRoom(code);
        const body = await readBody(req);
        // おなじ なまえで、つながっていない 人が いたら → その人として もどる（スマホを かえた とき など）
        const name = String(body.name || '').trim();
        const existing = room.players.find((x) => x.name === name);
        if (existing && !onlineSet(code).has(existing.id)) {
          return sendJson(res, 200, { code, token: existing.token, playerId: existing.id, rejoined: true });
        }
        const p = game.addPlayer(room, body);
        room.rev++;
        room.updatedAt = Date.now();
        saveSoon();
        broadcast(code);
        return sendJson(res, 200, { code, token: p.token, playerId: p.id });
      }
      if (req.method === 'POST' && parts[3] === 'action') {
        const room = findRoom(code);
        const body = await readBody(req);
        game.act(room, String(body.token || ''), body.action, { online: onlineSet(code) });
        saveSoon();
        broadcast(code);
        return sendJson(res, 200, { ok: true });
      }
    }
    return sendJson(res, 404, { error: 'みつかりません' });
  } catch (e) {
    if (e instanceof game.GameError) return sendJson(res, 400, { error: e.message });
    console.error(e);
    return sendJson(res, 500, { error: 'サーバーで エラーが おきました' });
  }
}

// ---------------- 画面ファイル ----------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (p === '/host' || p === '/host/') p = '/host.html';
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      // /ABCD のような URL は トップページを かえす（へやに さんか）
      if (!path.extname(p)) return serveStatic(req, res, new URL('/', url));
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('みつかりません');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end();
  }
  serveStatic(req, res, url);
});

function shutdown() {
  saveNow();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

loadRooms();
server.listen(PORT, HOST, () => {
  console.log('');
  console.log('🎲 多文化共生すごろく が うごきました！');
  console.log(`   このPCで ひらく:      http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`   おなじWi-Fiの スマホ: http://${a.address}:${PORT}`);
    }
  }
  console.log('   とめる ときは Ctrl + C');
  console.log('');
});
