import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ago } from '../api.js';
import { useApp } from '../context.jsx';
import { EmptyState, Icon, Loaded, PageHead, useGuard, useLoad } from '../ui.jsx';

const ICONS = { emergency: 'drop', response: 'heart', status: 'clock', system: 'bell' };

export default function AlertsView() {
  const { setUnread, tick } = useApp();
  const guard = useGuard();
  const load = useLoad(() => api('/notifications'), [tick]);
  const [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'denied');
  useEffect(() => { if (load.data) setUnread(load.data.unread); }, [load.data, setUnread]);

  return <Loaded load={load}>{({ notifications, unread }) => (
    <div className="stack-lg">
      <PageHead title="Alerts" sub={unread ? `${unread} unread` : 'You are all caught up.'}>
        {perm === 'default' && <button className="btn ghost" onClick={() => Notification.requestPermission().then(setPerm)}>Enable device alerts</button>}
        {unread > 0 && <button className="btn secondary" onClick={guard(async () => { await api('/notifications/read-all', { method: 'PATCH' }); load.reload(); })}><Icon name="check" />Mark all as read</button>}
      </PageHead>
      {notifications.length ? (
        <div className="stack">
          {notifications.map((n) => (
            <div key={n._id} className={`card item ${n.type} ${n.read ? '' : 'unread'}`}>
              <span className="ico"><Icon name={ICONS[n.type] || 'bell'} /></span>
              <div style={{ flex: 1, minWidth: 0 }}><b>{n.title}</b><p className="small">{n.message}</p><p className="hint">{ago(n.createdAt)}</p></div>
              <div className="stack">
                {n.type === 'emergency' && <Link className="btn sm" to="/feed">View</Link>}
                {!n.read && <button className="btn sm ghost" onClick={guard(async () => { await api(`/notifications/${n._id}/read`, { method: 'PATCH' }); load.reload(); })}>Mark read</button>}
              </div>
            </div>
          ))}
        </div>
      ) : <EmptyState icon="bell" title="No alerts yet" text="You will be notified when a compatible patient in your city needs blood." />}
    </div>
  )}</Loaded>;
}
