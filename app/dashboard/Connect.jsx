'use client';
import { useEffect, useState } from 'react';
import { api, copy, useToast } from './ui';

export default function Connect({ status, reload }) {
  const [phoneNumberId, setPid] = useState('');
  const [accessToken, setTok] = useState('');
  const [verifyToken, setVt] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [toast, toastNode] = useToast();
  const [origin, setOrigin] = useState('');

  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => {
    if (status?.whatsapp) { setPid((v) => v || status.whatsapp.phoneNumberId || ''); setVt((v) => v || status.whatsapp.verifyToken || ''); }
  }, [status]);

  async function save() {
    setBusy(true); setResult(null);
    try {
      const r = await api('/api/admin/whatsapp', { method: 'PUT', body: { phoneNumberId, accessToken, verifyToken } });
      setResult(r); setTok(''); reload();
      toast(r.connected ? 'WhatsApp linked' : 'Saved, but WhatsApp did not accept these details', !r.connected);
    } catch (e) { toast(e.message, true); }
    setBusy(false);
  }

  const w = status?.whatsapp;
  const rows = [
    [true, 'Dashboard login', 'Protected by the email and password in your Vercel settings.'],
    [status?.store === 'redis', 'Database', status?.store === 'redis' ? 'Upstash Redis connected. Chats and training are saved.' : 'Not connected. Messages are only kept temporarily. Add Upstash Redis in Vercel (see Step 3 of the guide).'],
    [status?.gemini, 'Gemini AI', status?.gemini ? `Ready, using ${status.model}.` : 'GEMINI_API_KEY is missing in your Vercel environment variables.'],
    [w?.connected, 'WhatsApp number', w?.connected ? `${w.name || 'Linked'} (${w.number}).` : w?.error || 'Not linked yet. Fill the form below.'],
  ];

  return (
    <div className="page">
      {toastNode}
      <h1>Connect WhatsApp</h1>
      <p className="sub">Link your WhatsApp Business number once. After that, every message sent to it appears in your inbox and gets answered by the AI.</p>
      <div className="checks">
        {rows.map(([ok, t, d]) => (
          <div className="check" key={t}><i className={`dot ${ok ? 'on' : 'bad'}`} /><div className="t"><b>{t}</b><span>{d}</span></div></div>
        ))}
      </div>

      <div className="grid2">
        <div className="panel">
          <h3>Your WhatsApp details</h3>
          <p className="hint">Copy these from Meta for Developers, in your app under WhatsApp, then API Setup.</p>
          <div className="field"><label htmlFor="pid">Phone number ID</label><input id="pid" inputMode="numeric" value={phoneNumberId} onChange={(e) => setPid(e.target.value)} placeholder="e.g. 109876543210987" /></div>
          <div className="field">
            <label htmlFor="tok">Access token</label>
            <input id="tok" type="password" autoComplete="off" value={accessToken} onChange={(e) => setTok(e.target.value)} placeholder={w?.hasToken ? 'Saved. Paste a new one only to replace it.' : 'Paste your permanent access token'} />
            <span className="help">Use a permanent token from a System User. A temporary token stops working after 24 hours.</span>
          </div>
          <div className="field"><label htmlFor="vt">Webhook verify token</label><input id="vt" value={verifyToken} onChange={(e) => setVt(e.target.value)} /><span className="help">Any word you like. You paste the same word into Meta in the next step.</span></div>
          <button className="btn green" onClick={save} disabled={busy}>{busy ? 'Checking…' : 'Save and link'}</button>
          {result && <p className={`note ${result.connected ? '' : 'err'}`} style={{ marginTop: 12 }}>{result.connected ? `Linked to ${result.name || ''} ${result.number || ''}` : result.error || 'Could not reach WhatsApp with those details.'}</p>}
        </div>

        <div className="panel">
          <h3>Webhook for Meta</h3>
          <p className="hint">This is how WhatsApp tells your app about new messages.</p>
          <div className="field"><label>Callback URL</label><div className="copyrow"><input readOnly value={`${origin}/api/webhook`} aria-label="Callback URL" /><button className="btn small" onClick={() => copy(`${origin}/api/webhook`, toast)}>Copy</button></div></div>
          <div className="field"><label>Verify token</label><div className="copyrow"><input readOnly value={verifyToken} aria-label="Verify token" /><button className="btn small" onClick={() => copy(verifyToken, toast)}>Copy</button></div></div>
          <ol className="steps">
            <li>In Meta, open WhatsApp, then Configuration, then Webhook.</li>
            <li>Paste the callback URL and verify token, then press Verify and save.</li>
            <li>Under Webhook fields, subscribe to <b>messages</b>.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
