import store from './store';

const GRAPH = process.env.WHATSAPP_GRAPH_URL || 'https://graph.facebook.com/v21.0';

export const digits = (s) => String(s || '').replace(/\D/g, '');

// ---- talk to the QR "bridge" service (the always-on helper that holds the WhatsApp Web link) ----
export async function bridgeCall(wa, path, body) {
  if (!wa.bridgeUrl) throw new Error('The QR bridge address is not set yet. Open "Connect WhatsApp" in the dashboard.');
  const res = await fetch(`${wa.bridgeUrl}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-bridge-secret': wa.bridgeSecret || '' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Bridge error ${res.status}`);
  return data;
}

async function cloudCreds() {
  const wa = await store.getWa();
  if (!wa.phoneNumberId || !wa.accessToken) throw new Error('WhatsApp is not connected yet. Open "Connect WhatsApp" in the dashboard.');
  return wa;
}

export async function sendText(to, body) {
  const wa = await store.getWa();
  if (wa.provider === 'bridge') {
    const d = await bridgeCall(wa, '/send', { to: digits(to), text: body });
    return d.id;
  }
  const c = await cloudCreds();
  const res = await fetch(`${GRAPH}/${c.phoneNumberId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${c.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: digits(to), type: 'text', text: { body, preview_url: true } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `WhatsApp error ${res.status}`);
  return data?.messages?.[0]?.id;
}

// Marks the customer's message as read and shows "typing..."
export async function markReadTyping(messageId, to) {
  try {
    const wa = await store.getWa();
    if (wa.provider === 'bridge') {
      await bridgeCall(wa, '/typing', { to: digits(to), messageId });
      return;
    }
    const c = await cloudCreds();
    await fetch(`${GRAPH}/${c.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', status: 'read', message_id: messageId, typing_indicator: { type: 'text' } }),
    });
  } catch {}
}

export async function checkConnection() {
  const wa = await store.getWa();
  if (wa.provider === 'bridge') {
    if (!wa.bridgeUrl) return { connected: false, provider: 'bridge' };
    try {
      const s = await bridgeCall(wa, '/status');
      return { connected: s.state === 'open', provider: 'bridge', state: s.state, number: s.number ? `+${s.number}` : '', name: s.name || '' };
    } catch (e) {
      return { connected: false, provider: 'bridge', state: 'unreachable', error: 'Cannot reach the bridge. Is it running and is the address right?' };
    }
  }
  if (!wa.phoneNumberId || !wa.accessToken) return { connected: false, provider: 'cloud' };
  const res = await fetch(`${GRAPH}/${wa.phoneNumberId}?fields=display_phone_number,verified_name`, {
    headers: { Authorization: `Bearer ${wa.accessToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { connected: false, provider: 'cloud', error: data?.error?.message || `Error ${res.status}` };
  return { connected: true, provider: 'cloud', number: data.display_phone_number, name: data.verified_name };
}
