import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../context.jsx';
import { CardSection, Field, GroupPicker, Icon, PageHead, RadioCards, useGuard } from '../ui.jsx';

export default function NewView() {
  const { me: m, toast } = useApp();
  const navigate = useNavigate();
  const guard = useGuard();
  const submit = guard(async (e, form) => {
    const out = await api('/requests', { method: 'POST', form: new FormData(form) });
    toast(`Request posted. ${out.alerted} compatible donor${out.alerted === 1 ? '' : 's'} alerted.`, 'ok');
    navigate('/mine');
  });
  return (
    <div>
      <PageHead title="Ask for blood" sub="Compatible donors in your city are alerted as soon as you post." />
      <form className="stack-lg" onSubmit={submit}>
        <CardSection title="Who needs blood?" sub="Donors see these details.">
          <GroupPicker name="bloodGroup" legend="Blood group needed" />
          <div className="grid">
            <Field label="Patient name"><input name="patientName" required /></Field>
            <Field label="Units needed"><input name="units" type="number" min={1} max={20} defaultValue={1} required /></Field>
          </div>
        </CardSection>
        <CardSection title="How urgent is it?">
          <RadioCards name="urgency" legend="Urgency" value="urgent" options={[['critical', 'Critical', 'Within hours'], ['urgent', 'Urgent', 'Within a day'], ['planned', 'Planned', 'A few days']]} />
          <Field label="Needed by (optional)"><input name="neededBy" type="datetime-local" /></Field>
        </CardSection>
        <CardSection title="Where should donors go?">
          <div className="grid">
            <Field label="Hospital"><input name="hospital" required /></Field>
            <Field label="City" hint="Only donors in this city are alerted."><input name="city" defaultValue={m.city} required /></Field>
          </div>
          <Field label="Contact phone"><input name="contactPhone" type="tel" defaultValue={m.phone} required /></Field>
          <Field label="Note for donors (optional)"><textarea name="note" rows={3} maxLength={500} /></Field>
          <Field label="Doctor's note or requisition (optional)" hint="JPG, PNG, WebP or PDF, up to 5 MB. Only you, admins and donors who respond can open it.">
            <input name="document" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
          </Field>
        </CardSection>
        <div className="row">
          <button className="btn lg"><Icon name="bell" />Post request and alert donors</button>
          <Link className="btn ghost lg" to="/feed">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
