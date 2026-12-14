'use strict';
/* 天台对决 · 联机服务
   - 静态托管游戏资源（预压缩 + 长缓存）
   - /ws 房间中继：房主权威同步，客机按键上行
   零第三方依赖，Node 18+。 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.txt']);

/* 启动时预压缩文本资源，避免每次请求重复压缩 */
const gzCache = new Map();
function warm(file) {
  try {
    const buf = fs.readFileSync(path.join(ROOT, file));
    gzCache.set(file, { raw: buf, gz: zlib.gzipSync(buf, { level: 9 }) });
  } catch (e) { /* 缺文件时按需读取 */ }
}
['index.html', 'game.js', 'net.js'].forEach(warm);

/* ── 房间 ── */
const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const IDLE_MS = 30 * 60 * 1000;

function makeCode() {
  for (let i = 0; i < 500; i++) {
    let c = '';
    const rnd = crypto.randomBytes(4);
    for (let j = 0; j < 4; j++) c += CODE_CHARS[rnd[j] % CODE_CHARS.length];
    if (!rooms.has(c)) return c;
  }
  return 'A' + Date.now().toString(36).slice(-4).toUpperCase();
}

function dropRoom(room, except) {
  if (!room) return;
  rooms.delete(room.code);
  for (const c of [room.host, room.guest]) {
    if (c && c !== except) {
      c.room = null;
      c.send({ t: 'closed', m: '房间已关闭' });
    }
  }
  room.host = room.guest = null;
}

function leaveRoom(conn) {
  const room = conn.room;
  if (!room) return;
  if (room.host === conn) {
    dropRoom(room, conn);
  } else if (room.guest === conn) {
    room.guest = null;
    room.touched = Date.now();
    if (room.host) room.host.send({ t: 'peer', state: 'left' });
  }
  conn.room = null;
}

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const stale = now - (room.touched || 0) > IDLE_MS;
    const dead = (!room.host || !room.host.alive) && (!room.guest || !room.guest.alive);
    if (stale || dead) dropRoom(room, null);
  }
}, 60 * 1000).unref();

/* ── WebSocket 帧 ── */
function frame(op, payload) {
  const len = payload.length;
  let head;
  if (len < 126) { head = Buffer.from([0x80 | op, len]); }
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeUInt32BE(0, 2); head.writeUInt32BE(len, 6); }
  return Buffer.concat([head, payload]);
}

class Conn {
  constructor(socket) {
    this.socket = socket;
    this.buf = Buffer.alloc(0);
    this.frags = [];
    this.alive = true;
    this.room = null;
    this.role = null;
    this.lastSeen = Date.now();
    socket.on('data', d => {
      this.lastSeen = Date.now();
      this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
      this.parse();
    });
    socket.on('close', () => this.onClose());
    socket.on('error', () => this.onClose());
    socket.setNoDelay(true);
  }
  parse() {
    for (;;) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0;
      const op = b[0] & 0x0f;
      const masked = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) { this.close(); return; }
      const maskLen = masked ? 4 : 0;
      if (b.length < off + maskLen + len) return;
      const mask = masked ? b.subarray(off, off + 4) : null;
      const payload = Buffer.from(b.subarray(off + maskLen, off + maskLen + len));
      if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      this.buf = b.subarray(off + maskLen + len);
      this.onFrame(fin, op, payload);
    }
  }
  onFrame(fin, op, payload) {
    if (op === 0x8) { this.close(); return; }
    if (op === 0x9) { this.sendRaw(frame(0xA, payload)); return; }
    if (op === 0xA) return;
    if (op !== 0x0 && op !== 0x1 && op !== 0x2) return;
    if (op !== 0x0) this.frags = [];
    this.frags.push(payload);
    if (!fin) return;
    const full = Buffer.concat(this.frags);
    this.frags = [];
    let msg;
    try { msg = JSON.parse(full.toString('utf8')); } catch (e) { return; }
    handle(this, msg);
  }
  sendRaw(buf) { if (this.alive) { try { this.socket.write(buf); } catch (e) { this.close(); } } }
  send(obj) { this.sendRaw(frame(0x1, Buffer.from(JSON.stringify(obj)))); }
  close() {
    if (!this.alive) return;
    this.alive = false;
    try { this.socket.end(); } catch (e) { }
    this.onClose();
  }
  onClose() {
    if (this.closed) return;
    this.closed = true;
    this.alive = false;
    leaveRoom(this);
  }
}

/* ── 消息处理 ── */
function handle(conn, msg) {
  if (!msg || typeof msg.t !== 'string') return;
  switch (msg.t) {
    case 'create': {
      leaveRoom(conn);
      const code = makeCode();
      const room = { code, host: conn, guest: null, touched: Date.now() };
      rooms.set(code, room);
      conn.room = room; conn.role = 'host';
      conn.send({ t: 'room', code, role: 'host' });
      break;
    }
    case 'join': {
      const code = String(msg.code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) { conn.send({ t: 'err', m: '房间不存在或已关闭' }); return; }
      if (room.guest) { conn.send({ t: 'err', m: '房间已满' }); return; }
      if (room.host === conn) { conn.send({ t: 'err', m: '不能加入自己的房间' }); return; }
      leaveRoom(conn);
      room.guest = conn; room.touched = Date.now();
      conn.room = room; conn.role = 'guest';
      conn.send({ t: 'joined', code, role: 'guest' });
      if (room.host && room.host.alive) room.host.send({ t: 'peer', state: 'joined' });
      break;
    }
    case 'ping':
      conn.send({ t: 'pong', s: msg.s });
      break;
    case 'bye':
      leaveRoom(conn);
      break;
    default: {
      // 其余消息一律转发给房间内的另一方（s / m / k / x / home / sel / selend …）
      const room = conn.room;
      if (!room) return;
      room.touched = Date.now();
      const target = room.host === conn ? room.guest : room.host;
      if (target && target.alive) target.send(msg);
    }
  }
}

/* ── 静态资源 ── */
function serveFile(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  if (rel.includes('..')) { res.writeHead(403).end('forbidden'); return; }
  const file = path.join(ROOT, rel);
  const ext = path.extname(file).toLowerCase();
  if (!MIME[ext]) { res.writeHead(404).end('not found'); return; }

  const cached = gzCache.get(rel.slice(1));
  let body, stat;
  if (cached) { body = cached.raw; stat = fs.statSync(file); }
  else {
    try { stat = fs.statSync(file); body = fs.readFileSync(file); }
    catch (e) { res.writeHead(404).end('not found'); return; }
  }

  const etag = '"' + stat.size.toString(16) + '-' + Math.floor(stat.mtimeMs).toString(16) + '"';
  const headers = {
    'Content-Type': MIME[ext],
    'ETag': etag,
    'Cache-Control': rel.startsWith('/assets/') || rel.startsWith('/audio/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache'
  };

  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers).end(); return; }

  const acceptGz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (COMPRESSIBLE.has(ext) && acceptGz) {
    const gz = cached ? cached.gz : zlib.gzipSync(body, { level: 9 });
    headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = gz.length;
    headers['Vary'] = 'Accept-Encoding';
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : gz);
  } else {
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  }
}

const server = http.createServer((req, res) => {
  if (req.url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok'); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end('method not allowed'); return; }
  serveFile(req, res, req.url);
});

server.on('upgrade', (req, socket) => {
  if (!req.url.startsWith('/ws')) { socket.destroy(); return; }
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  );
  new Conn(socket);
});

/* 死连接清理 */
setInterval(() => {
  const now = Date.now();
  // 由 Conn 自身记录 lastSeen，超时未发任何消息则关闭
  for (const room of rooms.values()) {
    for (const c of [room.host, room.guest]) {
      if (c && c.alive && now - c.lastSeen > 70000) c.close();
    }
  }
}, 30000).unref();

server.listen(PORT, '0.0.0.0', () => {
  console.log('天台对决 · 联机服务已启动  http://0.0.0.0:' + PORT);
});
