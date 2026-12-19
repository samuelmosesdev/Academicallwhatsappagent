import { Redis } from '@upstash/redis';
import { DEFAULT_SETTINGS } from './defaults';
import { seedDemo } from './demo';

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

export const storeType = redis ? 'redis' : 'memory';

const mem = (globalThis.__acad_mem ||= { kv: {}, h: {}, l: {}, seen: new Set(), seeded: false });
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

const db = redis
  ? {
      get: (k) => redis.get(k),
      set: (k, v) => redis.set(k, v),
      hgetall: async (k) => (await redis.hgetall(k)) || {},
      hget: (k, f) => redis.hget(k, f),
      hset: (k, f, v) => redis.hset(k, { [f]: v }),
      rpush: (k, v) => redis.rpush(k, v),
      lrange: (k, a, b) => redis.lrange(k, a, b),
      ltrim: (k, a, b) => redis.ltrim(k, a, b),
      once: async (k) => (await redis.set(k, 1, { nx: true, ex: 86400 })) === 'OK',
    }
  : {
      get: async (k) => clone(mem.kv[k] ?? null),
      set: async (k, v) => void (mem.kv[k] = clone(v)),
      hgetall: async (k) => clone(mem.h[k] || {}),
      hget: async (k, f) => clone((mem.h[k] || {})[f] ?? null),
      hset: async (k, f, v) => void ((mem.h[k] ||= {})[f] = clone(v)),
      rpush: async (k, v) => void (mem.l[k] ||= []).push(clone(v)),
      lrange: async (k, a, b) => {
        const arr = mem.l[k] || [];
        const start = a < 0 ? Math.max(arr.length + a, 0) : a;
        const end = b < 0 ? arr.length + b + 1 : b + 1;
        return clone(arr.slice(start, end));
      },
      ltrim: async (k, a) => void (mem.l[k] && a < 0 && (mem.l[k] = mem.l[k].slice(a))),
      once: async (k) => (mem.seen.has(k) ? false : (mem.seen.add(k), true)),
    };

async function ready() {
  if (!redis && !mem.seeded) {
    mem.seeded = true;
    if (process.env.DEMO_MODE === '1') await seedDemo(api);
  }
}

const api = {
  async getSettings() {
    await ready();
    const s = await db.get('settings');
    return { ...DEFAULT_SETTINGS, ...(s || {}) };
  },
  async saveSettings(patch) {
    const cur = await api.getSettings();
    const next = { ...cur, ...patch };
    await db.set('settings', next);
    return next;
  },
  async getWa() {
    await ready();
    const c = (await db.get('wa')) || {};
    const phoneNumberId = c.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID || '';
    const accessToken = c.accessToken || process.env.WHATSAPP_TOKEN || '';
    const bridgeUrl = (c.bridgeUrl || process.env.BRIDGE_URL || '').replace(/\/$/, '');
    const bridgeSecret = c.bridgeSecret || process.env.BRIDGE_SECRET || '';
    const provider = c.provider || (bridgeUrl && !(phoneNumberId && accessToken) ? 'bridge' : 'cloud');
    return {
      provider,
      phoneNumberId,
      accessToken,
      verifyToken: c.verifyToken || process.env.WEBHOOK_VERIFY_TOKEN || 'academical-verify-123',
      bridgeUrl,
      bridgeSecret,
    };
  },
  async saveWa(patch) {
    const c = (await db.get('wa')) || {};
    await db.set('wa', { ...c, ...patch });
  },
  async listConversations() {
    await ready();
    const all = Object.values(await db.hgetall('convs'));
    return all.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  },
  async getConversation(phone) {
    await ready();
    return (await db.hget('convs', phone)) || null;
  },
  async upsertConversation(phone, patch) {
    const cur = (await db.hget('convs', phone)) || { phone, name: '', unread: 0, mode: 'ai', tag: '', lastAt: 0, lastText: '', createdAt: Date.now() };
    const next = { ...cur, ...patch, phone };
    await db.hset('convs', phone, next);
    return next;
  },
  async getMessages(phone, limit = 100) {
    await ready();
    return (await db.lrange(`msgs:${phone}`, -limit, -1)) || [];
  },
  async addMessage(phone, msg) {
    const m = { id: msg.id || `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), ...msg };
    await db.rpush(`msgs:${phone}`, m);
    await db.ltrim(`msgs:${phone}`, -300, -1);
    return m;
  },
  async seen(id) {
    return !(await db.once(`seen:${id}`));
  },
  async listLeads() {
    await ready();
    const all = Object.values(await db.hgetall('leads'));
    return all.sort((a, b) => b.at - a.at);
  },
  async addLead(lead) {
    const l = { id: `l_${Date.now()}`, at: Date.now(), status: 'new', ...lead };
    await db.hset('leads', l.id, l);
    return l;
  },
  async updateLead(id, patch) {
    const cur = await db.hget('leads', id);
    if (!cur) return null;
    const next = { ...cur, ...patch };
    await db.hset('leads', id, next);
    return next;
  },
};

export default api;
