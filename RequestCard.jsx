import { api, ago, fmt, openDoc } from '../api.js';
import { useApp } from '../context.jsx';
import { Badge, Icon, useGuard } from '../ui.jsx';

export default function RequestCard({ r, onChange }) {
  const { me, toast, confirm } = useApp();
  const guard = useGuard();
  const admin = me.role === 'admin', canManage = r.mine || admin, open = r.status === 'open';

  // run an action, then refresh the list
  const run = (label, fn, cls = '', ic) => (
    <button className={'btn sm ' + cls} onClick={guard(async () => { await fn(); onChange(); })}>{ic && <Icon name={ic} cls="sm" />}{label}</button>
  );
  const ask = (title, text, label, fn) => async () => { if (await confirm(title, text, label)) await fn(); };
  const urgencyBadge = {
    critical: <Badge kind="critical" icon="alert">Critical</Badge>,
    urgent: <Badge kind="warning" icon="clock">Urgent</Badge>,
    planned: <Badge kind="info">Planned</Badge>
  }[r.urgency];

  return (
    <article className={`card req ${r.urgency} ${r.status}`}>
      <div className="group" aria-label={'Blood group ' + r.bloodGroup}>{r.bloodGroup}</div>
      <div className="body">
        <div className="row">
          {open && urgencyBadge}
          {r.verified && <Badge kind="success" icon="check">Verified</Badge>}
          {!open && <Badge kind={r.status === 'fulfilled' ? 'success' : ''}>{r.status}</Badge>}
          <span className="hint" style={{ marginLeft: 'auto' }}>{ago(r.createdAt)}</span>
        </div>
        <h3>{`${r.units} unit${r.units > 1 ? 's' : ''} for ${r.patientName}`}</h3>
        <div className="meta">
          <span><Icon name="pin" cls="sm" />{`${r.hospital}, ${r.city}`}</span>
          {r.neededBy && <span><Icon name="clock" cls="sm" />Needed by {fmt(r.neededBy)}</span>}
          <span><Icon name="users" cls="sm" />{`${r.responderCount} donor${r.responderCount === 1 ? '' : 's'} offered`}</span>
        </div>
        {r.note && <p className="small">{r.note}</p>}
        {r.responders && r.responders.length > 0 && (
          <div className="roster"><b>Donors who can help</b>
            {r.responders.map((x, i) => <p key={i}>{x.donor.name} ({x.donor.bloodGroup}) · <a href={'tel:' + x.donor.phone}>{x.donor.phone}</a></p>)}
          </div>
        )}
        <div className="actions">
          {open && !r.mine && (r.responded
            ? <Badge kind="success" icon="check">You offered to donate</Badge>
            : run('I can donate', async () => toast((await api(`/requests/${r._id}/respond`, { method: 'POST' })).message, 'ok'), '', 'heart'))}
          <a className="btn sm ghost" href={'tel:' + r.contactPhone}><Icon name="phone" cls="sm" />{r.contactPhone}</a>
          {r.hasDocument && <button className="btn sm ghost" onClick={guard(() => openDoc(r._id))}><Icon name="file" cls="sm" />Document</button>}
          {open && canManage && run('Mark fulfilled', () => api(`/requests/${r._id}/status`, { method: 'PATCH', json: { status: 'fulfilled' } }), 'success', 'check')}
          {open && canManage && run('Cancel', ask('Cancel this request?', 'Donors who offered help will be told it is cancelled.', 'Cancel request', () => api(`/requests/${r._id}/status`, { method: 'PATCH', json: { status: 'cancelled' } })), 'ghost')}
          {admin && !r.verified && run('Verify', () => api(`/requests/${r._id}/verify`, { method: 'PATCH' }), 'secondary', 'shield')}
          {canManage && run('Delete', ask('Delete this request?', 'This removes it and its document for good.', 'Delete', () => api(`/requests/${r._id}`, { method: 'DELETE' })), 'ghost')}
        </div>
      </div>
    </article>
  );
}
