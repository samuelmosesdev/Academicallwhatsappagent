import store from './store';
import { askGemini, toContents, parseJson } from './gemini';
import { sendText, markReadTyping, digits } from './whatsapp';
import { TONES } from './defaults';

const BUY_WORDS = /\b(buy|purchase|pay|payment|order|how much|price|cost|account number|get (a |the )?pin|e-?pin)\b/i;

function buildSystem(s) {
  const fixes = (s.corrections || []).filter((c) => c.q && c.a).map((c) => `Q: ${c.q}\nCorrect answer: ${c.a}`).join('\n\n');
  return `You are ${s.assistantName}, the WhatsApp assistant for ${s.businessName}. You chat with students and exam/admission aspirants.

STYLE
- Sound like a real, kind person typing on WhatsApp: ${TONES[s.tone] || TONES.friendly}.
- Short replies (1 to 4 short sentences). Plain text only. No markdown, no bullet symbols, no headings.
- Answer exactly what was asked, in the same language and style the person uses (English, Pidgin, etc).
- Don't repeat greetings in every message. Don't over-apologise.
- Never say you are "just an AI language model". Don't volunteer that you're a bot, but if someone sincerely asks whether they are talking to a bot or a person, say honestly that you are ${s.businessName}'s virtual assistant and offer to connect them to the team.
- Never invent facts, prices, dates or requirements. If the knowledge below does not cover it, say a team member will confirm and ask for any detail you need.

BUYING
- Set "wants_to_buy" to true when the person wants to buy, pay for, order or get an e-pin or any product/service, or asks how/where to pay or the price in order to buy. Otherwise false.
- When wants_to_buy is true, keep "reply" to one friendly line (the system adds the sales contact itself).

BUSINESS KNOWLEDGE
${s.knowledge}
${fixes ? `\nOWNER CORRECTIONS (always follow these over anything above)\n${fixes}\n` : ''}
OUTPUT
Return ONLY JSON: {"reply": "<message to send>", "wants_to_buy": true|false}`;
}

export async function generateReply(settings, history) {
  const contents = toContents(history);
  if (!contents.length) return { reply: '', wants_to_buy: false };
  const raw = await askGemini({ system: buildSystem(settings), contents, json: true, model: settings.geminiModel || undefined, maxTokens: 400 });
  const parsed = parseJson(raw);
  if (parsed && typeof parsed.reply === 'string') return { reply: parsed.reply.trim(), wants_to_buy: Boolean(parsed.wants_to_buy) };
  return { reply: raw, wants_to_buy: false };
}

export async function generateSuggestions(settings, history) {
  const contents = toContents(history);
  if (!contents.length) return [];
  const system = `${buildSystem(settings)}

NOW YOUR JOB IS DIFFERENT: you are helping the business owner, who will reply personally. Write 3 different ready-to-send replies to the customer's latest message (e.g. one short, one more detailed, one that asks a helpful question). Same style rules as above.
Return ONLY JSON: {"suggestions": ["...", "...", "..."]}`;
  const raw = await askGemini({ system, contents, json: true, temperature: 0.8, model: settings.geminiModel || undefined, maxTokens: 700 });
  const parsed = parseJson(raw);
  return Array.isArray(parsed?.suggestions) ? parsed.suggestions.map(String).slice(0, 3) : [];
}

function salesLink(settings, text) {
  const n = digits(settings.salesNumber);
  if (!n) return '';
  return `https://wa.me/${n}?text=${encodeURIComponent(text || "Hi, I'd like to buy an e-pin")}`;
}

async function handoffToSales({ settings, phone, name, text, conv }) {
  const lead = await store.addLead({ phone, name, message: text });
  const link = salesLink(settings, "Hi, I'd like to buy an e-pin");
  const customerMsg = link
    ? settings.handoffMessage.replace('{link}', link)
    : "Thanks for your interest! 🙌 Our sales desk will message you here shortly.";
  // Tell the owner on their other line (works when that number has chatted with this business in the last 24h).
  if (digits(settings.salesNumber)) {
    sendText(
      settings.salesNumber,
      `🛒 New buyer from Academical WhatsApp\nName: ${name || 'Unknown'}\nNumber: +${phone}\nMessage: "${text}"\nReply to them: https://wa.me/${phone}`
    ).catch(() => {});
  }
  return { lead, customerMsg };
}

export async function handleIncoming({ from, name, text, id, type }) {
  const phone = digits(from);
  if (id && (await store.seen(id))) return;

  const shown = type && type !== 'text' ? `[${type}]` : text;
  await store.addMessage(phone, { id, dir: 'in', text: shown, by: 'customer' });
  const prev = await store.getConversation(phone);
  let conv = await store.upsertConversation(phone, {
    name: name || prev?.name || '',
    unread: (prev?.unread || 0) + 1,
    lastAt: Date.now(),
    lastText: shown,
  });

  const settings = await store.getSettings();
  if (!settings.aiEnabled || conv.mode === 'human') return;

  if (id) markReadTyping(id, phone);

  async function reply(body, by = 'ai') {
    await sendText(phone, body);
    await store.addMessage(phone, { dir: 'out', text: body, by });
    await store.upsertConversation(phone, { lastAt: Date.now(), lastText: body, unread: 0 });
  }

  try {
    if (type && type !== 'text') {
      return await reply("Thanks for that! I can only read typed messages for now, so please type your question and I'll help you right away.");
    }
    const history = await store.getMessages(phone, 14);
    const out = await generateReply(settings, history);
    const buying = out.wants_to_buy || (BUY_WORDS.test(text) && /pin|buy|pay|order|purchase/i.test(text));

    if (buying) {
      const { customerMsg } = await handoffToSales({ settings, phone, name: conv.name, text });
      await reply(customerMsg);
      await store.upsertConversation(phone, { tag: 'buying', mode: settings.pauseAfterHandoff ? 'human' : 'ai' });
      return;
    }
    await reply(out.reply || 'Sorry, could you say that again?');
  } catch (err) {
    console.error('agent error', err);
    await store.addMessage(phone, { dir: 'sys', text: `AI could not reply: ${err.message}`, by: 'system' });
    await store.upsertConversation(phone, { tag: 'attention' });
  }
}
