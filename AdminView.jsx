import { api } from '../api.js';
import { useApp } from '../context.jsx';
import { Badge, Card, CardSection, Field, Icon, Loaded, PageHead, useGuard, useLoad } from '../ui.jsx';

const Stat = ({ ic, n, l }) => <div className="card stat"><span className="ico"><Icon name={ic} /></span><div><b>{n}</b><span className="muted small">{l}</span></div></div>;

export default function AdminView() {
  const { me, toast, confirm } = useApp();
  const guard = useGuard();
  const load = useLoad(() => Promise.all([api('/admin/stats'), api('/admin/users')]), []);

  const broadcast = guard(async (e, form) => {
    toast((await api('/admin/broadcast', { method: 'POST', json: Object.fromEntries(new FormData(form)) })).message, 'ok');
    form.reset();
  });
  const remove = (x) => guard(async () => {
    if (await confirm('Remove ' + x.name + '?', 'Their account and alerts will be deleted.', 'Remove')) {
      await api('/admin/users/' + x._id, { method: 'DELETE' }); load.reload();
    }
  });

  return <Loaded load={load}>{([stats, { users }]) => (
    <div className="stack-lg">
      <PageHead title="Admin" sub="Platform overview and moderation." />
      <div className="grid">
        <Stat ic="users" n={stats.users} l="Users" /><Stat ic="heart" n={stats.donors} l="Available donors" />
        <Stat ic="drop" n={stats.open} l="Open requests" /><Stat ic="shield" n={stats.unverified} l="Awaiting verification" />
        <Stat ic="check" n={stats.fulfilled} l="Fulfilled" />
      </div>
      <form onSubmit={broadcast}>
        <CardSection title="Broadcast to everyone" sub="Appears in every user's alerts.">
          <Field label="Title"><input name="title" required /></Field>
          <Field label="Message"><textarea name="message" rows={2} required /></Field>
          <div><button className="btn secondary">Send to everyone</button></div>
        </CardSection>
      </form>
      <Card>
        <div className="card-head"><h3>Users</h3></div>
        <div className="scroll"><table>
          <thead><tr>{['Name', 'Email', 'Group', 'City', 'Role', ''].map((t, i) => <th key={i}>{t}</th>)}</tr></thead>
          <tbody>{users.map((x) => (
            <tr key={x._id}>
              <td>{x.name}</td><td>{x.email}</td><td><Badge>{x.bloodGroup}</Badge></td><td>{x.city}</td>
              <td><Badge kind={x.role === 'admin' ? 'info' : ''}>{x.role}</Badge></td>
              <td>{x._id !== me._id && <button className="btn sm ghost" onClick={remove(x)}>Remove</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </Card>
    </div>
  )}</Loaded>;
}
