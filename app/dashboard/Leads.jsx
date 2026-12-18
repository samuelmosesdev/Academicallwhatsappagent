'use client';
import { useEffect, useState } from 'react';
import { api, short, pretty } from './ui';

export default function Leads() {
  const [leads, setLeads] = useState(null);
  const load = () => api('/api/admin/leads').then((d) => setLeads(d.leads));
  useEffect(() => { load(); const id = setInterval(load, 8000); return () => clearInterval(id); }, []);

  async function mark(id, status) { await api('/api/admin/leads', { method: 'PATCH', body: { id, status } }); load(); }

  return (
    <div className="page">
      <h1>Buyers</h1>
      <p className="sub">Everyone who asked to buy an e-pin or pay for something. They were sent your sales line, and you were notified there too.</p>
      {leads === null && <div className="note">Loading…</div>}
      {leads && !leads.length && <div className="panel empty"><b>No buyers yet</b>When someone says they want to buy, they appear here.</div>}
      {leads && leads.length > 0 && (
        <table className="table">
          <thead><tr><th>Customer</th><th>What they said</th><th>When</th><th>Status</th><th /></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td><b>{l.name || 'Unknown'}</b><div className="note">{pretty(l.phone)}</div></td>
                <td style={{ maxWidth: 380 }}>{l.message}</td>
                <td>{short(l.at)}</td>
                <td><span className={`tag ${l.status === 'new' ? 'buying' : 'ai'}`}>{l.status === 'new' ? 'New' : 'Contacted'}</span></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <a className="btn small" style={{ textDecoration: 'none', marginRight: 6, display: 'inline-block' }} href={`https://wa.me/${l.phone}`} target="_blank" rel="noreferrer">Message</a>
                  <button className="btn small" onClick={() => mark(l.id, l.status === 'new' ? 'done' : 'new')}>{l.status === 'new' ? 'Mark contacted' : 'Reopen'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
