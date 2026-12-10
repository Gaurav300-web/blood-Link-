import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../context.jsx';
import { EmptyState, Icon, Loaded, PageHead, useLoad } from '../ui.jsx';
import RequestCard from './RequestCard.jsx';

export default function HomeView() {
  const { me: m, unread, tick } = useApp();
  const load = useLoad(() => Promise.all([
    api(`/requests?compatible=true&city=${encodeURIComponent(m.city)}`), api('/requests/mine')
  ]), [m.city, tick]);

  return <Loaded load={load}>{([near, mine]) => {
    const next = m.lastDonation ? new Date(new Date(m.lastDonation).getTime() + 90 * 864e5) : null;
    const waiting = next && next.getTime() > Date.now();
    const status = !m.isAvailable ? ['warning', 'You are paused', 'Alerts are off. Turn availability on in your profile when you can donate.']
      : waiting ? ['warning', 'Resting after your last donation', `You can donate again from ${next.toLocaleDateString([], { dateStyle: 'long' })}.`]
      : ['success', 'You are ready to donate', 'You will be alerted when a compatible patient in your city needs blood.'];
    const myOpen = mine.requests.filter((r) => r.status === 'open');
    const stat = (ic, n, label, to) => (
      <Link className="card stat" to={to}><span className="ico"><Icon name={ic} /></span><div><b>{n}</b><span className="muted small">{label}</span></div></Link>
    );
    return (
      <div className="stack-lg">
        <PageHead title={`Hello, ${m.name.split(' ')[0]}`} sub={`${m.bloodGroup} donor in ${m.city}`}>
          <Link className="btn" to="/new"><Icon name="plus" />Ask for blood</Link>
        </PageHead>
        <div className={'alert ' + status[0]}>
          <Icon name={status[0] === 'success' ? 'check' : 'clock'} />
          <div><b>{status[1]}</b><p className="small">{status[2]}</p></div>
        </div>
        <div className="grid">
          {stat('drop', near.requests.length, 'Open requests you can help', '/feed')}
          {stat('heart', myOpen.length, 'Your open requests', '/mine')}
          {stat('bell', unread, 'Unread alerts', '/alerts')}
        </div>
        <div className="stack">
          <div className="row between"><h2>Needed in {m.city}</h2><Link to="/feed">See all requests</Link></div>
          {near.requests.length
            ? near.requests.slice(0, 3).map((r) => <RequestCard key={r._id} r={r} onChange={load.reload} />)
            : <EmptyState icon="check" title="Nobody nearby needs your blood group" text="We will alert you the moment someone does." />}
        </div>
      </div>
    );
  }}</Loaded>;
}
