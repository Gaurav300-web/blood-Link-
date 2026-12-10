import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, GROUPS } from '../api.js';
import { useApp } from '../context.jsx';
import { Card, EmptyState, Icon, Loaded, PageHead, Switch, useLoad } from '../ui.jsx';
import RequestCard from './RequestCard.jsx';

export default function FeedView() {
  const { me } = useApp();
  const [qs, setQs] = useState(() => sessionStorage.getItem('filters') || '');
  const q = new URLSearchParams(qs);
  const set = (k, v) => {
    const n = new URLSearchParams(qs); v ? n.set(k, v) : n.delete(k);
    sessionStorage.setItem('filters', n.toString()); setQs(n.toString());
  };
  const load = useLoad(() => api('/requests?' + qs), [qs]);
  const chip = (g, label) => {
    const on = (q.get('bloodGroup') || '') === g;
    return <button key={label} className={'badge ' + (on ? 'critical' : '')} style={{ border: 0, cursor: 'pointer', fontSize: '.9rem', padding: '.35rem .8rem' }} aria-pressed={on} onClick={() => set('bloodGroup', g)}>{label}</button>;
  };

  return (
    <div className="stack-lg">
      <PageHead title="Requests" sub="Open requests, most urgent first.">
        <Link className="btn" to="/new"><Icon name="plus" />Ask for blood</Link>
      </PageHead>
      <Card><div className="card-body stack">
        <div className="row">{chip('', 'All')}{GROUPS.map((g) => chip(g, g))}</div>
        <div className="row between">
          <div style={{ flex: 1, minWidth: 180 }}>
            <input name="city" placeholder="Filter by city" aria-label="City" key={q.get('city') || ''} defaultValue={q.get('city') || ''} onBlur={(e) => e.target.value.trim() !== (q.get('city') || '') && set('city', e.target.value.trim())} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />
          </div>
          <Switch label={`Only where my ${me.bloodGroup} blood can help`} checked={q.get('compatible') === 'true'} onChange={(e) => set('compatible', e.target.checked ? 'true' : '')} />
        </div>
      </div></Card>
      <Loaded load={load}>{({ requests }) => requests.length
        ? <div className="stack">{requests.map((r) => <RequestCard key={r._id} r={r} onChange={load.reload} />)}</div>
        : <EmptyState icon="list" title="No open requests match" text="Try a different blood group or clear the city filter.">
            <button className="btn ghost" onClick={() => { sessionStorage.removeItem('filters'); setQs(''); }}>Clear filters</button>
          </EmptyState>}</Loaded>
    </div>
  );
}
