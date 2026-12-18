'use client';
import { useEffect, useState } from 'react';
import { api, icons } from './ui';
import Inbox from './Inbox';
import Training from './Training';
import Leads from './Leads';
import Connect from './Connect';
import SettingsTab from './SettingsTab';

const TABS = [
  ['inbox', 'Inbox', icons.inbox],
  ['training', 'Training', icons.book],
  ['leads', 'Buyers', icons.cart],
  ['connect', 'Connect WhatsApp', icons.link],
  ['settings', 'Settings', icons.gear],
];

export default function Dashboard() {
  const [tab, setTab] = useState('inbox');
  const [status, setStatus] = useState(null);
  const [newLeads, setNewLeads] = useState(0);

  async function loadStatus() {
    try { setStatus(await api('/api/admin/status')); } catch {}
  }
  useEffect(() => {
    const h = window.location.hash.replace('#', '');
    if (TABS.some((t) => t[0] === h)) setTab(h);
    loadStatus();
  }, []);
  useEffect(() => {
    let off = false;
    async function poll() {
      try { const { leads } = await api('/api/admin/leads'); if (!off) setNewLeads(leads.filter((l) => l.status === 'new').length); } catch {}
    }
    poll();
    const id = setInterval(poll, 8000);
    return () => { off = true; clearInterval(id); };
  }, []);

  function go(t) { setTab(t); window.history.replaceState(null, '', `#${t}`); if (t === 'connect') loadStatus(); }

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  const linked = status?.whatsapp?.connected;

  return (
    <div className="shell">
      <aside className="rail">
        <div className="brand"><b>Academical</b><span>WhatsApp agent</span></div>
        <nav className="nav" aria-label="Main">
          {TABS.map(([id, label, icon]) => (
            <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
              {icon}<span>{id === 'connect' ? 'WhatsApp' : label}</span>
              {id === 'leads' && newLeads > 0 && <span className="count">{newLeads}</span>}
            </button>
          ))}
        </nav>
        <div className="rail-foot">
          <div className="row"><i className={`dot ${linked ? 'on' : 'bad'}`} /> {linked ? `Linked ${status.whatsapp.number || ''}` : 'WhatsApp not linked'}</div>
          <div className="row"><i className={`dot ${status?.gemini ? 'on' : 'bad'}`} /> {status?.gemini ? 'Gemini ready' : 'Gemini key missing'}</div>
          <button className="linkbtn" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <main className="main">
        {tab === 'inbox' && <Inbox status={status} goConnect={() => go('connect')} />}
        {tab === 'training' && <Training />}
        {tab === 'leads' && <Leads openChat={() => go('inbox')} />}
        {tab === 'connect' && <Connect status={status} reload={loadStatus} />}
        {tab === 'settings' && <SettingsTab />}
      </main>
    </div>
  );
}
