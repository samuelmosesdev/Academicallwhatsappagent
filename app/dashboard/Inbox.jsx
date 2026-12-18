'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, clock, short, initials, pretty, copy, useToast } from './ui';

function ModeTag({ c }) {
  if (c.tag === 'buying') return <span className="tag buying">Wants to buy</span>;
  if (c.tag === 'attention') return <span className="tag attention">Needs you</span>;
  return c.mode === 'human' ? <span className="tag human">You</span> : <span className="tag ai">AI</span>;
}

export default function Inbox({ status, goConnect }) {
  const [convs, setConvs] = useState(null);
  const [sel, setSel] = useState(null);
  const [thread, setThread] = useState({ conversation: null, messages: [] });
  const [q, setQ] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sug, setSug] = useState({ forId: null, items: [], loading: false, error: '' });
  const [view, setView] = useState('list');
  const [assistOpen, setAssistOpen] = useState(false);
  const [toast, toastNode] = useToast();
  const paper = useRef();
  const asked = useRef(null);

  const loadList = useCallback(async () => {
    try { const d = await api('/api/admin/conversations'); setConvs(d.conversations); } catch {}
  }, []);
  const loadThread = useCallback(async (phone) => {
    try { const d = await api(`/api/admin/conversations/${phone}`); setThread(d); } catch {}
  }, []);

  useEffect(() => { loadList(); const id = setInterval(loadList, 4000); return () => clearInterval(id); }, [loadList]);
  useEffect(() => {
    if (!sel) return;
    loadThread(sel);
    const id = setInterval(() => loadThread(sel), 3000);
    return () => clearInterval(id);
  }, [sel, loadThread]);
  useEffect(() => { if (paper.current) paper.current.scrollTop = paper.current.scrollHeight; }, [thread.messages.length, sel]);

  const last = thread.messages[thread.messages.length - 1];

  const suggest = useCallback(async (phone, forId) => {
    setSug({ forId, items: [], loading: true, error: '' });
    try {
      const d = await api('/api/admin/suggest', { method: 'POST', body: { phone } });
      setSug({ forId, items: d.suggestions, loading: false, error: '' });
    } catch (e) {
      setSug({ forId, items: [], loading: false, error: e.message });
    }
  }, []);

  // Whenever a new customer message arrives, prepare suggested replies automatically.
  useEffect(() => {
    if (!sel || !last || last.dir !== 'in' || !status?.gemini) return;
    const key = `${sel}:${last.id}`;
    if (asked.current === key) return;
    asked.current = key;
    suggest(sel, last.id);
  }, [sel, last, status, suggest]);

  function open(phone) { setSel(phone); setView('chat'); setText(''); setSug({ forId: null, items: [], loading: false, error: '' }); asked.current = null; }

  async function send() {
    if (!text.trim() || !sel) return;
    setSending(true);
    try {
      await api(`/api/admin/conversations/${sel}`, { method: 'POST', body: { text } });
      setText('');
      await Promise.all([loadThread(sel), loadList()]);
    } catch (e) { toast(e.message, true); }
    setSending(false);
  }

  async function patch(p) {
    await api(`/api/admin/conversations/${sel}`, { method: 'PATCH', body: p });
    loadThread(sel); loadList();
  }

  const conv = thread.conversation || (convs || []).find((c) => c.phone === sel);
  const filtered = (convs || []).filter((c) => !q || `${c.name} ${c.phone} ${c.lastText}`.toLowerCase().includes(q.toLowerCase()));
  const aiOn = conv?.mode !== 'human';

  return (
    <div className="inbox" data-view={view}>
      {toastNode}
      <section className="col listcol" aria-label="Conversations">
        <div className="col-head">
          <h2>Conversations</h2>
          <input className="search" placeholder="Search name, number or message" aria-label="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="list">
          {convs === null && <div className="empty">Loading…</div>}
          {convs && !convs.length && (
            <div className="empty"><b>No messages yet</b>{status?.whatsapp?.connected ? 'When someone messages your WhatsApp number, the chat shows up here.' : <>Link your WhatsApp number first. <br /><button className="btn small" style={{ marginTop: 12 }} onClick={goConnect}>Connect WhatsApp</button></>}</div>
          )}
          {filtered.map((c) => (
            <button key={c.phone} className="conv" aria-current={sel === c.phone} onClick={() => open(c.phone)}>
              <span className="avatar">{initials(c)}</span>
              <span className="body">
                <span className="top"><span className="nm">{c.name || pretty(c.phone)}</span><span className="tm">{short(c.lastAt)}</span></span>
                <span className="pv"><span>{c.lastText}</span>{c.unread > 0 && <i className="badge">{c.unread}</i>}</span>
                <span style={{ marginTop: 5, display: 'inline-block' }}><ModeTag c={c} /></span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="col thread" aria-label="Chat">
        {!sel ? (
          <div className="empty" style={{ margin: 'auto' }}><b>Pick a conversation</b>Read the chat, reply yourself, or let the AI keep answering.</div>
        ) : (
          <>
            <div className="thread-head">
              <button className="back" onClick={() => setView('list')}>Back</button>
              <span className="avatar">{conv ? initials(conv) : ''}</span>
              <div className="who"><b>{conv?.name || pretty(sel)}</b><span>{pretty(sel)}</span></div>
              <button className="switch" role="switch" aria-checked={aiOn} onClick={() => patch({ mode: aiOn ? 'human' : 'ai', tag: '' })}>
                <span>{aiOn ? 'AI replying' : 'AI paused'}</span><i />
              </button>
              <button className="btn small show-assist" onClick={() => setAssistOpen(true)}>Suggestions</button>
            </div>
            <div className="paper" ref={paper}>
              {thread.messages.map((m) =>
                m.dir === 'sys' ? (
                  <div className="sys" key={m.id}>{m.text}</div>
                ) : (
                  <div key={m.id} className={`msg ${m.dir === 'out' ? 'out' : ''} ${m.by === 'human' ? 'human' : ''}`}>
                    {m.text}
                    <div className="meta">{m.dir === 'out' && <span>{m.by === 'ai' ? 'AI' : 'You'}</span>}<span>{clock(m.at)}</span></div>
                  </div>
                )
              )}
            </div>
            <div className="composer">
              <textarea
                aria-label="Your reply" placeholder="Type a reply, or use a suggestion" rows={1} value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              />
              <button className="btn primary" onClick={send} disabled={sending || !text.trim()}>{sending ? 'Sending…' : 'Send'}</button>
            </div>
          </>
        )}
      </section>

      <aside className={`col assist${assistOpen ? ' open' : ''}`} aria-label="Suggested replies">
        <div className="col-head">
          <h2>Suggested replies <button className="btn small" style={{ display: assistOpen ? 'inline-block' : 'none' }} onClick={() => setAssistOpen(false)}>Close</button></h2>
          <div className="note">Written from the chat and your training notes. Use one as it is, or edit it first.</div>
        </div>
        <div className="body">
          {!sel && <div className="note">Open a conversation to see suggestions.</div>}
          {sel && !status?.gemini && <div className="note err">Add GEMINI_API_KEY in Vercel to turn suggestions on.</div>}
          {sug.loading && <><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></>}
          {sug.error && <div className="note err">{sug.error}</div>}
          {!sug.loading && sug.items.map((s, i) => (
            <div className="sug" key={i}>
              <p>{s}</p>
              <div className="acts">
                <button className="btn small primary" onClick={() => { setText(s); setAssistOpen(false); }}>Use</button>
                <button className="btn small" onClick={() => copy(s, toast)}>Copy</button>
              </div>
            </div>
          ))}
          {sel && status?.gemini && !sug.loading && (
            <button className="btn small" onClick={() => suggest(sel, last?.id)}>{sug.items.length ? 'Get new suggestions' : 'Suggest replies'}</button>
          )}
          {conv && (
            <div className="ctx">
              <div className="r"><span>Number</span><span>{pretty(conv.phone)}</span></div>
              <div className="r"><span>Status</span><ModeTag c={conv} /></div>
              <div className="r"><a href={`https://wa.me/${conv.phone}`} target="_blank" rel="noreferrer">Open in WhatsApp</a>
                {conv.tag ? <button className="linkbtn" style={{ color: 'var(--green)' }} onClick={() => patch({ tag: '' })}>Clear label</button> : <button className="linkbtn" style={{ color: 'var(--green)' }} onClick={() => patch({ tag: 'buying' })}>Mark as buyer</button>}</div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
