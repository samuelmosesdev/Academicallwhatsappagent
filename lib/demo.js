// Sample chats for a local look-around (DEMO_MODE=1, memory store only).
export async function seedDemo(store) {
  const now = Date.now();
  const min = 60 * 1000;
  const chats = [
    {
      phone: '2348031234567', name: 'Chiamaka Obi', unread: 2, mode: 'ai', tag: '', ago: 1,
      msgs: [
        ['in', 'Good evening, please what is the cut-off mark for Pharmacy in UNILAG?', 'customer', 14],
        ['out', "Good evening Chiamaka! 😊 Cut-off marks change every year, so I don't want to give you a wrong number. Which year are you applying for? I'll get the team to confirm the latest.", 'ai', 14],
        ['in', 'This year o. Also is post-UTME still holding?', 'customer', 3],
        ['in', 'Please reply fast, I am running out of time', 'customer', 1],
      ],
    },
    {
      phone: '2347012223344', name: 'Ibrahim Danladi', unread: 0, mode: 'human', tag: 'buying', ago: 9,
      msgs: [
        ['in', 'I want to buy WAEC result checker pin, how much?', 'customer', 12],
        ['out', "Thanks for your interest! 🙌 I've passed your request to our sales desk. You can also message them directly here: https://wa.me/2348000000000 and they'll sort you out quickly.", 'ai', 12],
        ['out', 'Hello Ibrahim, it is ₦3,500 per pin. Send me your name and I will send the account details.', 'human', 9],
      ],
    },
    {
      phone: '2349055566677', name: 'Tolu A.', unread: 0, mode: 'ai', tag: '', ago: 55,
      msgs: [
        ['in', 'Hi, how do I register for JAMB?', 'customer', 56],
        ['out', "Hi Tolu! You register on JAMB's official portal with your NIN, then pick your subjects and centre. Do you want me to walk you through it step by step?", 'ai', 55],
      ],
    },
    {
      phone: '2348122200011', name: '', unread: 1, mode: 'ai', tag: 'attention', ago: 190,
      msgs: [['in', 'Hello', 'customer', 190]],
    },
  ];
  for (const c of chats) {
    for (const [dir, text, by, ago] of c.msgs) {
      await store.addMessage(c.phone, { dir, text, by, at: now - ago * min });
    }
    await store.upsertConversation(c.phone, {
      name: c.name, unread: c.unread, mode: c.mode, tag: c.tag,
      lastAt: now - c.ago * min, lastText: c.msgs[c.msgs.length - 1][1],
    });
  }
  await store.addLead({ phone: '2347012223344', name: 'Ibrahim Danladi', message: 'I want to buy WAEC result checker pin, how much?', status: 'new' });
  await store.saveSettings({ salesNumber: '2348000000000', corrections: [{ q: 'Is post-UTME still holding?', a: 'It depends on the school. Ask which school and we confirm with the admissions office.' }] });
}
