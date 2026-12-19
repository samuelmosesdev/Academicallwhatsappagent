'use client';
import { useEffect, useState } from 'react';
import { api, copy, useToast } from './ui';

function QrLink({ status, reload, toast }) {
  const w = status?.whatsapp;
  const [live, setLive] = useState(null);
  const [url, setUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const configured = Boolean(w?.bridgeUrl) && w?.hasBridgeSecret;

  useEffect(() => {
    if (!configured) return;
    let off = false;
    const tick = async () => { try { const d = await api('/api/admin/bridge'); if (!off) { setLive(d); if (d.state === 'open') setCode(''); } } catch {} };
    tick();
    const id = setInterval(tick, 3000);
    return () => { off = true; clearInterval(id); };
  }, [configured, w?.bridgeUrl]);

  async function saveBridge() {
    setBusy(true);
    try {
      await api('/api/admin/whatsapp', { method: 'PUT', body: { provider: 'bridge', bridgeUrl: url, bridgeSecret: secret } });
      setSecret(''); reload(); toast('Bridge saved');
    } catch (e) { toast(e.message, true); }
    setBusy(false);
  }
  async function useBridge() {
    await api('/api/admin/whatsapp', { method: 'PUT', body: { provider: 'bridge' } }); reload();
  }
  async function getCode() {
    setBusy(true); setCode('');
    try { const d = await api('/api/admin/bridge', { method: 'POST', body: { action: 'pair', phone } }); setCode(d.code); }
    catch (e) { toast(e.message, true); }
    setBusy(false);
  }
  async function unlink() {
    if (!window.confirm('Unlink this WhatsApp number? The AI will stop replying until you link a number again.')) return;
    try { await api('/api/admin/bridge', { method: 'POST', body: { action: 'logout' } }); toast('Unlinked'); reload(); } catch (e) { toast(e.message, true); }
  }

  if (!configured) {
    return (
      <div className="panel">
        <h3>Step 1: tell the dashboard where your bridge is</h3>
        <p className="hint">The bridge is the small always-on service in the <b>bridge</b> folder (the guide shows how to put it online in 10 minutes). Paste its address and the secret you chose.</p>
        <div className="field"><label htmlFor="bu">Bridge address</label><input id="bu" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://academical-bridge.up.railway.app" /></div>
        <div className="field"><label htmlFor="bs">Bridge secret</label><input id="bs" type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="The same BRIDGE_SECRET you set on the bridge" /></div>
        <button className="btn green" onClick={saveBridge} disabled={busy || !url.trim() || !secret.trim()}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    );
  }

  const st = live?.state;
  return (
    <div className="grid2">
      <div className="panel">
        {w?.provider !== 'bridge' && <div className="err-box" style={{ background: 'var(--pencil-bg)', color: '#6b5200' }}>The official Meta connection is currently selected. <button className="linkbtn" style={{ color: '#6b5200' }} onClick={useBridge}>Use QR link instead</button></div>}
        {st === 'open' && (
          <>
            <h3>WhatsApp is linked</h3>
            <p className="hint">Every message sent to this number now reaches your inbox and gets answered.</p>
            <div className="check" style={{ marginBottom: 14 }}><i className="dot on" /><div className="t"><b>+{live.number}</b><span>{live.name || 'Linked device'}</span></div></div>
            <button className="btn" onClick={unlink}>Unlink this number</button>
          </>
        )}
        {st === 'qr' && (
          <>
            <h3>Scan to link your number</h3>
            <p className="hint">On the phone with your WhatsApp Business app: open <b>Settings, Linked devices, Link a device</b>, then scan this code. It refreshes by itself.</p>
            <img src={live.qr} alt="WhatsApp link QR code" width={280} height={280} style={{ border: '1px solid var(--line)', borderRadius: 12, background: '#fff', padding: 8 }} />
          </>
        )}
        {(st === 'connecting' || st === 'starting') && (<><h3>Getting ready…</h3><p className="hint">The bridge is starting up. The QR code appears here in a few seconds.</p><div className="skeleton" style={{ width: 280, height: 280 }} /></>)}
        {st === 'unreachable' && (<><h3>Cannot reach the bridge</h3><p className="note err">{live.error}</p><p className="hint">Check that the bridge is running, the address is right, and the secret matches on both sides.</p></>)}
        {!st && <p className="hint">Checking…</p>}
      </div>

      <div className="panel">
        <h3>Prefer a code instead?</h3>
        <p className="hint">If you are on the same phone and cannot scan, link with your number. Type the number you are linking, get an 8-character code, then in WhatsApp choose <b>Linked devices, Link a device, Link with phone number instead</b> and enter it.</p>
        <div className="field"><label htmlFor="ph">Your WhatsApp number</label><input id="ph" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="2348012345678 (country code, no plus)" /></div>
        <button className="btn" onClick={getCode} disabled={busy || st === 'open' || phone.replace(/\D/g, '').length < 8}>{busy ? 'Getting code…' : 'Get my code'}</button>
        {code && <div style={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 34, letterSpacing: 4, fontWeight: 700, margin: '16px 0 4px' }} aria-live="polite">{code}</div>}
        {code && <p className="note">Enter this in WhatsApp within a minute.</p>}
        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '20px 0' }} />
        <p className="note">Bridge: {w.bridgeUrl}</p>
      </div>
    </div>
  );
}

function CloudLink({ status, reload, toast }) {
  const [phoneNumberId, setPid] = useState('');
  const [accessToken, setTok] = useState('');
  const [verifyToken, setVt] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [origin, setOrigin] = useState('');
  const w = status?.whatsapp;

  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => { if (w) { setPid((v) => v || w.phoneNumberId || ''); setVt((v) => v || w.verifyToken || ''); } }, [w]);

  async function save() {
    setBusy(true); setResult(null);
    try {
      const r = await api('/api/admin/whatsapp', { method: 'PUT', body: { provider: 'cloud', phoneNumberId, accessToken, verifyToken } });
      setResult(r); setTok(''); reload();
      toast(r.connected ? 'WhatsApp linked' : 'Saved, but WhatsApp did not accept these details', !r.connected);
    } catch (e) { toast(e.message, true); }
    setBusy(false);
  }

  return (
    <div className="grid2">
      <div className="panel">
        <h3>Official Meta connection</h3>
        <p className="hint">For businesses verified with Meta. Copy these from Meta for Developers, WhatsApp, API Setup.</p>
        <div className="field"><label htmlFor="pid">Phone number ID</label><input id="pid" inputMode="numeric" value={phoneNumberId} onChange={(e) => setPid(e.target.value)} /></div>
        <div className="field"><label htmlFor="tok">Access token</label><input id="tok" type="password" autoComplete="off" value={accessToken} onChange={(e) => setTok(e.target.value)} placeholder={w?.hasToken ? 'Saved. Paste a new one only to replace it.' : 'Paste your permanent access token'} /></div>
        <div className="field"><label htmlFor="vt">Webhook verify token</label><input id="vt" value={verifyToken} onChange={(e) => setVt(e.target.value)} /></div>
        <button className="btn green" onClick={save} disabled={busy}>{busy ? 'Checking…' : 'Save and link'}</button>
        {result && <p className={`note ${result.connected ? '' : 'err'}`} style={{ marginTop: 12 }}>{result.connected ? `Linked to ${result.name || ''} ${result.number || ''}` : result.error || 'Could not reach WhatsApp with those details.'}</p>}
      </div>
      <div className="panel">
        <h3>Webhook for Meta</h3>
        <div className="field"><label>Callback URL</label><div className="copyrow"><input readOnly value={`${origin}/api/webhook`} aria-label="Callback URL" /><button className="btn small" onClick={() => copy(`${origin}/api/webhook`, toast)}>Copy</button></div></div>
        <div className="field"><label>Verify token</label><div className="copyrow"><input readOnly value={verifyToken} aria-label="Verify token" /><button className="btn small" onClick={() => copy(verifyToken, toast)}>Copy</button></div></div>
        <ol className="steps"><li>In Meta, open WhatsApp, Configuration, Webhook.</li><li>Paste both, then press Verify and save.</li><li>Subscribe to <b>messages</b>.</li></ol>
      </div>
    </div>
  );
}

export default function Connect({ status, reload }) {
  const [toast, toastNode] = useToast();
  const [mode, setMode] = useState(null);
  const w = status?.whatsapp;

  useEffect(() => {
    if (mode || !w) return;
    setMode(w.provider === 'cloud' && (w.phoneNumberId || w.hasToken) ? 'cloud' : 'qr');
  }, [w, mode]);

  const rows = [
    [status?.store === 'redis', 'Database', status?.store === 'redis' ? 'Upstash Redis connected. Chats and training are saved.' : 'Not connected. Messages are only kept temporarily. Add Upstash Redis in Vercel.'],
    [status?.gemini, 'Gemini AI', status?.gemini ? `Ready, using ${status.model}.` : 'GEMINI_API_KEY is missing in your Vercel environment variables.'],
    [w?.connected, 'WhatsApp number', w?.connected ? `${w.name || 'Linked'} ${w.number || ''} (${w.provider === 'bridge' ? 'QR link' : 'official connection'}).` : w?.error || 'Not linked yet.'],
  ];

  return (
    <div className="page">
      {toastNode}
      <h1>Connect WhatsApp</h1>
      <p className="sub">Link the number your customers message. Once linked, every message reaches your inbox and the AI answers it.</p>
      <div className="checks">
        {rows.map(([ok, t, d]) => (<div className="check" key={t}><i className={`dot ${ok ? 'on' : 'bad'}`} /><div className="t"><b>{t}</b><span>{d}</span></div></div>))}
      </div>
      <div role="tablist" aria-label="Connection type" style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button role="tab" aria-selected={mode === 'qr'} className={`btn ${mode === 'qr' ? 'primary' : ''}`} onClick={() => setMode('qr')}>Scan QR code or use a code</button>
        <button role="tab" aria-selected={mode === 'cloud'} className={`btn ${mode === 'cloud' ? 'primary' : ''}`} onClick={() => setMode('cloud')}>Official Meta connection</button>
      </div>
      {mode === 'qr' && <QrLink status={status} reload={reload} toast={toast} />}
      {mode === 'cloud' && <CloudLink status={status} reload={reload} toast={toast} />}
    </div>
  );
}
