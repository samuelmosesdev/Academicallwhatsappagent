'use client';
import { useEffect, useState } from 'react';
import { api, useToast } from './ui';

export default function SettingsTab() {
  const [s, setS] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, toastNode] = useToast();
  useEffect(() => { api('/api/admin/settings').then((d) => setS(d.settings)); }, []);
  if (!s) return <div className="page">Loading…</div>;
  const set = (k, v) => { setS({ ...s, [k]: v }); setDirty(true); };

  async function save() {
    setSaving(true);
    try {
      const { knowledge, corrections, ...rest } = s;
      const d = await api('/api/admin/settings', { method: 'PUT', body: rest });
      setS(d.settings); setDirty(false); toast('Settings saved');
    } catch (e) { toast(e.message, true); }
    setSaving(false);
  }

  const Toggle = ({ k, label, help }) => (
    <div className="field">
      <button className="switch" role="switch" aria-checked={Boolean(s[k])} onClick={() => set(k, !s[k])} style={{ padding: 0, color: 'var(--ink)', fontWeight: 600, fontSize: 14.5 }}>
        <i /> {label}
      </button>
      <span className="help">{help}</span>
    </div>
  );

  return (
    <div className="page">
      {toastNode}
      <h1>Settings</h1>
      <p className="sub">How the assistant introduces itself, and where buyers are sent.</p>
      <div className="grid2">
        <div>
          <div className="panel">
            <h3>Assistant</h3>
            <p className="hint">&nbsp;</p>
            <Toggle k="aiEnabled" label="AI replies to new messages" help="Turn this off to stop all automatic replies. You can still read chats and reply yourself." />
            <div className="row2">
              <div className="field"><label htmlFor="bn">Business name</label><input id="bn" value={s.businessName} onChange={(e) => set('businessName', e.target.value)} /></div>
              <div className="field"><label htmlFor="an">Assistant name</label><input id="an" value={s.assistantName} onChange={(e) => set('assistantName', e.target.value)} /></div>
            </div>
            <div className="field">
              <label htmlFor="tone">Way of talking</label>
              <select id="tone" value={s.tone} onChange={(e) => set('tone', e.target.value)}>
                <option value="friendly">Friendly and relaxed</option>
                <option value="professional">Professional</option>
                <option value="playful">Upbeat, with emojis</option>
              </select>
            </div>
            <div className="field"><label htmlFor="gm">Gemini model (optional)</label><input id="gm" value={s.geminiModel} placeholder="Leave empty to use gemini-2.5-flash" onChange={(e) => set('geminiModel', e.target.value)} /></div>
          </div>
          <div className="panel">
            <h3>Buyers</h3>
            <p className="hint">When someone wants to buy an e-pin, they are sent to this line and you are notified there.</p>
            <div className="field">
              <label htmlFor="sn">Your sales WhatsApp number</label>
              <input id="sn" inputMode="tel" value={s.salesNumber} placeholder="2348012345678 (country code, no plus)" onChange={(e) => set('salesNumber', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="hm">Message sent to the buyer</label>
              <textarea id="hm" style={{ minHeight: 90 }} value={s.handoffMessage} onChange={(e) => set('handoffMessage', e.target.value)} />
              <span className="help">{'{link}'} becomes a tap-to-chat link to your sales number.</span>
            </div>
            <Toggle k="pauseAfterHandoff" label="Pause the AI for buyers after handing over" help="Stops the AI from jumping into the chat while you are dealing with the sale." />
          </div>
          <div className="savebar">
            <button className="btn primary" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save settings'}</button>
            {dirty && <span className="note">You have unsaved changes.</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
