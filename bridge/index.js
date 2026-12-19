// Academical QR bridge
// Keeps ONE WhatsApp Web-style link open (scan a QR code or enter a pairing code),
// forwards incoming messages to your Vercel app, and sends the replies your app tells it to send.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pino from 'pino';
import QRCode from 'qrcode';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  normalizeMessageContent,
  makeCacheableSignalKeyStore,
  Browsers,
} from '@whiskeysockets/baileys';

const PORT = Number(process.env.PORT || 3001);
const SECRET = process.env.BRIDGE_SECRET || '';
const APP_URL = (process.env.APP_URL || '').replace(/\/+$/, '');
const DATA_DIR = process.env.DATA_DIR || './data';
const AUTH_DIR = path.join(DATA_DIR, 'auth');
const MAP_FILE = path.join(DATA_DIR, 'jidmap.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

if (!SECRET) console.warn('WARNING: BRIDGE_SECRET is not set. Set it, otherwise nobody can talk to this bridge.');
if (!APP_URL) console.warn('WARNING: APP_URL is not set. Incoming messages cannot be forwarded to your app.');

const logger = pino({ level: process.env.LOG_LEVEL || 'warn' });
const digits = (s) => String(s || '').replace(/\D/g, '');

// who -> full WhatsApp address (needed for contacts that WhatsApp hides behind a "lid" address)
let jidMap = {};
try { jidMap = JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')); } catch {}
const saveMap = () => { try { fs.writeFileSync(MAP_FILE, JSON.stringify(jidMap)); } catch {} };
const lastKey = new Map();

const status = { state: 'starting', qr: null, number: '', name: '' };
let sock = null;
let starting = false;

async function start() {
  if (starting) return;
  starting = true;
  try {
    const { state: auth, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion().catch(() => ({}));
    const s = makeWASocket({
      version,
      logger,
      auth: { creds: auth.creds, keys: makeCacheableSignalKeyStore(auth.keys, logger) },
      browser: Browsers.ubuntu('Academical Agent'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });
    sock = s;
    s.ev.on('creds.update', saveCreds);

    s.ev.on('connection.update', async (u) => {
      if (s !== sock) return;
      const { connection, lastDisconnect, qr } = u;
      if (qr) {
        status.state = 'qr';
        status.qr = await QRCode.toDataURL(qr, { margin: 1, width: 320 });
      }
      if (connection === 'connecting' && status.state !== 'qr') status.state = 'connecting';
      if (connection === 'open') {
        status.state = 'open';
        status.qr = null;
        status.number = digits((s.user?.id || '').split(':')[0].split('@')[0]);
        status.name = s.user?.name || '';
        console.log('WhatsApp linked as', status.number);
      }
      if (connection === 'close') {
        const code = lastDisconnect?.error?.output?.statusCode;
        status.qr = null;
        starting = false;
        if (code === DisconnectReason.loggedOut) {
          console.log('Logged out. Clearing session and waiting for a new link.');
          status.state = 'starting';
          status.number = ''; status.name = '';
          fs.rmSync(AUTH_DIR, { recursive: true, force: true });
          setTimeout(start, 1000);
        } else {
          status.state = 'connecting';
          setTimeout(start, code === DisconnectReason.restartRequired ? 200 : 3000);
        }
      }
    });

    s.ev.on('messages.upsert', ({ messages, type }) => {
      if (type !== 'notify') return;
      for (const m of messages) onMessage(m).catch((e) => console.error('message error', e.message));
    });
  } catch (e) {
    console.error('start failed', e.message);
    setTimeout(() => { starting = false; start(); }, 5000);
    return;
  }
  starting = false;
}

async function onMessage(m) {
  if (!m.message || m.key.fromMe) return;
  const jid = m.key.remoteJid || '';
  if (!jid || jid.endsWith('@g.us') || jid.endsWith('@broadcast') || jid.endsWith('@newsletter')) return;

  const pn = m.key.remoteJidAlt && m.key.remoteJidAlt.endsWith('@s.whatsapp.net') ? m.key.remoteJidAlt : jid;
  const from = digits(pn.split('@')[0].split(':')[0]);
  if (!from) return;
  if (jidMap[from] !== jid) { jidMap[from] = jid; saveMap(); }
  lastKey.set(from, m.key);

  const c = normalizeMessageContent(m.message) || {};
  const text =
    c.conversation || c.extendedTextMessage?.text || c.imageMessage?.caption || c.videoMessage?.caption || c.documentMessage?.caption ||
    c.buttonsResponseMessage?.selectedDisplayText || c.listResponseMessage?.title || c.templateButtonReplyMessage?.selectedDisplayText || '';
  let type = 'text';
  if (!text) {
    if (c.audioMessage) type = 'audio';
    else if (c.imageMessage) type = 'image';
    else if (c.videoMessage) type = 'video';
    else if (c.documentMessage) type = 'document';
    else return; // reactions, stickers, system messages: ignore
  }
  if (!APP_URL) return;

  const res = await fetch(`${APP_URL}/api/bridge/incoming`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-bridge-secret': SECRET },
    body: JSON.stringify({ from, name: m.pushName || '', id: m.key.id, text, type }),
    signal: AbortSignal.timeout(55000),
  });
  if (!res.ok) console.error('app rejected message:', res.status, await res.text().catch(() => ''));
}

function jidFor(to) {
  const d = digits(to);
  return jidMap[d] || `${d}@s.whatsapp.net`;
}

async function sendText(to, text) {
  if (status.state !== 'open' || !sock) throw new Error('WhatsApp is not linked right now.');
  const r = await sock.sendMessage(jidFor(to), { text });
  return r?.key?.id;
}

async function typing(to) {
  if (status.state !== 'open' || !sock) return;
  const d = digits(to);
  const key = lastKey.get(d);
  if (key) await sock.readMessages([key]).catch(() => {});
  await sock.sendPresenceUpdate('composing', jidFor(d)).catch(() => {});
}

async function pair(phone) {
  const d = digits(phone);
  if (d.length < 8) throw new Error('Enter the full phone number with country code, e.g. 2348012345678.');
  if (status.state === 'open') throw new Error('A number is already linked. Unlink it first.');
  for (let i = 0; i < 30 && status.state !== 'qr'; i++) await new Promise((r) => setTimeout(r, 500));
  if (!sock || status.state !== 'qr') throw new Error('The bridge is not ready yet. Wait a few seconds and try again.');
  const code = await sock.requestPairingCode(d);
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

async function logout() {
  try { await sock?.logout(); }
  catch {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
    status.state = 'starting'; status.number = ''; status.name = '';
    try { sock?.end(undefined); } catch {}
  }
}

// ---------------- tiny HTTP API (only your Vercel app should call it) ----------------
function authorised(req) {
  const given = Buffer.from(String(req.headers['x-bridge-secret'] || ''));
  const want = Buffer.from(SECRET);
  return SECRET && given.length === want.length && crypto.timingSafeEqual(given, want);
}

const server = http.createServer(async (req, res) => {
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (req.url === '/' || req.url === '/health') return json(200, { ok: true, service: 'academical-qr-bridge' });
  if (!authorised(req)) return json(401, { error: 'Wrong or missing bridge secret' });

  let body = {};
  if (req.method === 'POST') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    try { body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return json(400, { error: 'Bad JSON' }); }
  }
  try {
    if (req.url === '/status') return json(200, status);
    if (req.url === '/send' && req.method === 'POST') return json(200, { id: await sendText(body.to, body.text) });
    if (req.url === '/typing' && req.method === 'POST') { await typing(body.to); return json(200, { ok: true }); }
    if (req.url === '/pair' && req.method === 'POST') return json(200, { code: await pair(body.phone) });
    if (req.url === '/logout' && req.method === 'POST') { await logout(); return json(200, { ok: true }); }
    return json(404, { error: 'Not found' });
  } catch (e) {
    return json(500, { error: e.message });
  }
});

process.on('unhandledRejection', (e) => console.error('unhandled', e?.message || e));
process.on('uncaughtException', (e) => console.error('uncaught', e?.message || e));

server.listen(PORT, () => console.log(`QR bridge listening on ${PORT}`));
start();
