import store from './store';

const GRAPH = process.env.WHATSAPP_GRAPH_URL || 'https://graph.facebook.com/v21.0';

export const digits = (s) => String(s || '').replace(/\D/g, '');

async function creds() {
  const wa = await store.getWa();
  if (!wa.phoneNumberId || !wa.accessToken) throw new Error('WhatsApp is not connected yet. Open "Connect WhatsApp" in the dashboard.');
  return wa;
}

export async function sendText(to, body) {
  const wa = await creds();
  const res = await fetch(`${GRAPH}/${wa.phoneNumberId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${wa.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: digits(to), type: 'text', text: { body, preview_url: true } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `WhatsApp error ${res.status}`);
  return data?.messages?.[0]?.id;
}

// Marks the customer's message as read and shows the "typing..." bubble.
export async function markReadTyping(messageId) {
  try {
    const wa = await creds();
    await fetch(`${GRAPH}/${wa.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${wa.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', status: 'read', message_id: messageId, typing_indicator: { type: 'text' } }),
    });
  } catch {}
}

export async function checkConnection() {
  const wa = await store.getWa();
  if (!wa.phoneNumberId || !wa.accessToken) return { connected: false };
  const res = await fetch(`${GRAPH}/${wa.phoneNumberId}?fields=display_phone_number,verified_name`, {
    headers: { Authorization: `Bearer ${wa.accessToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { connected: false, error: data?.error?.message || `Error ${res.status}` };
  return { connected: true, number: data.display_phone_number, name: data.verified_name };
}
