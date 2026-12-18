'use client';
import { useEffect, useState } from 'react';
import { api, useToast } from './ui';

export default function Training() {
  const [s, setS] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, toastNode] = useToast();
  const [q, setQ] = useState('');
  const [out, setOut] = useState(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => { api('/api/admin/settings').then((d) => setS(d.settings)); }, []);
  if (!s) return <div className="page">Loading…</div>;

  const set = (k, v) => { setS({ ...s, [k]: v }); setDirty(true); };
  const setPair = (i, k, v) => set('corrections', s.corrections.map((c, j) => (j === i ? { ...c, [k]: v } : c)));

  async function save() {
    setSaving(true);
    try {
      const d = await api('/api/admin/settings', { method: 'PUT', body: { knowledge: s.knowledge, corrections: s.corrections } });
      setS(d.settings); setDirty(false); toast('Saved. The AI uses this from the next message.');
    } catch (e) { toast(e.message, true); }
    setSaving(false);
  }

  async function test() {
    if (!q.trim()) return;
    setTesting(true); setOut(null);
    try { setOut(await api('/api/admin/test', { method: 'POST', body: { text: q, draft: { knowledge: s.knowledge, corrections: s.corrections } } })); }
    catch (e) { setOut({ error: e.message }); }
    setTesting(false);
  }

  return (
    <div className="page">
      {toastNode}
      <h1>Training</h1>
      <p className="sub">Tell the AI what your business offers, then fix any answer it gets wrong. Changes apply to the next message. No code needed.</p>
      <div className="grid2">
        <div>
          <div className="panel">
            <h3>What the AI knows</h3>
            <p className="hint">Services, requirements, prices, dates, office hours, rules. Write it the way you would explain it to a new staff member.</p>
            <div className="field"><textarea aria-label="Business knowledge" style={{ minHeight: 320 }} value={s.knowledge} onChange={(e) => set('knowledge', e.target.value)} /></div>
          </div>
          <div className="panel">
            <h3>Corrections</h3>
            <p className="hint">When the AI answers something wrongly, add the question and the right answer here. Corrections beat everything else.</p>
            {s.corrections.map((c, i) => (
              <div className="pair" key={i}>
                <input aria-label="When someone asks" placeholder="When someone asks…" value={c.q} onChange={(e) => setPair(i, 'q', e.target.value)} />
                <textarea aria-label="The right answer" placeholder="The right answer is…" value={c.a} onChange={(e) => setPair(i, 'a', e.target.value)} />
                <button className="btn small" style={{ justifySelf: 'start' }} onClick={() => set('corrections', s.corrections.filter((_, j) => j !== i))}>Remove</button>
              </div>
            ))}
            <button className="btn" onClick={() => set('corrections', [...s.corrections, { q: '', a: '' }])}>Add a correction</button>
          </div>
          <div className="savebar">
            <button className="btn primary" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save changes'}</button>
            {dirty && <span className="note">You have unsaved changes.</span>}
          </div>
        </div>

        <div className="panel" style={{ position: 'sticky', top: 0 }}>
          <h3>Try it</h3>
          <p className="hint">Ask a question like a student would. Nothing is sent on WhatsApp, and it uses your unsaved changes too.</p>
          <div className="field">
            <textarea aria-label="Test question" style={{ minHeight: 80 }} placeholder="e.g. Good afternoon, how do I register for JAMB?" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn green" onClick={test} disabled={testing || !q.trim()}>{testing ? 'Thinking…' : 'Ask the AI'}</button>
          {out && (
            <div className="try-out">
              {out.error ? <div className="note err">{out.error}</div> : (
                <>
                  <div className="bubble q">{q}</div>
                  <div className="bubble">{out.reply}</div>
                  <div className="note">{out.wants_to_buy ? 'Seen as a buying request: the customer would be sent to your sales line. ' : ''}Answered in {(out.ms / 1000).toFixed(1)}s</div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
