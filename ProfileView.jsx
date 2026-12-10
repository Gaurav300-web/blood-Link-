import { api } from '../api.js';
import { useApp } from '../context.jsx';
import { Avatar, Badge, Card, CardSection, Field, GroupPicker, PageHead, Switch, useGuard } from '../ui.jsx';

export default function ProfileView() {
  const { me: u, setMe, toast } = useApp();
  const guard = useGuard();
  const save = guard(async (e, form) => {
    const fd = new FormData(form); fd.set('isAvailable', form.isAvailable.checked);
    setMe((await api('/auth/me', { method: 'PUT', form: fd })).user);
    toast('Profile saved.', 'ok');
  });
  return (
    <div>
      <PageHead title="Profile" />
      <form className="stack-lg" onSubmit={save}>
        <Card><div className="card-body row">
          <Avatar user={u} cls="lg" />
          <div>
            <h3>{u.name}</h3><p className="muted">{u.email}</p>
            <div className="row" style={{ marginTop: '.4rem' }}>
              <Badge kind="critical" icon="drop">{u.bloodGroup}</Badge>
              {u.role === 'admin' && <Badge kind="info" icon="shield">Admin</Badge>}
            </div>
          </div>
        </div></Card>
        <CardSection title="Donor status" sub="Controls whether you receive emergency alerts.">
          <Switch name="isAvailable" label="I am available to donate and want emergency alerts" checked={u.isAvailable} />
          <Field label="Last donation date" hint="You are skipped for alerts for 90 days after a donation.">
            <input name="lastDonation" type="date" defaultValue={u.lastDonation ? u.lastDonation.slice(0, 10) : ''} />
          </Field>
        </CardSection>
        <CardSection title="Personal details">
          <GroupPicker name="bloodGroup" value={u.bloodGroup} />
          <div className="grid">
            <Field label="Name"><input name="name" defaultValue={u.name} required /></Field>
            <Field label="Phone"><input name="phone" defaultValue={u.phone} required /></Field>
            <Field label="City"><input name="city" defaultValue={u.city} required /></Field>
          </div>
          <Field label="New profile photo"><input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
        </CardSection>
        <div><button className="btn lg">Save changes</button></div>
      </form>
    </div>
  );
}
