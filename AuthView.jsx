import { useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../context.jsx';
import { Card, Field, GroupPicker, Icon, useGuard } from '../ui.jsx';

export default function AuthView() {
  const { login } = useApp();
  const guard = useGuard();
  const [mode, setMode] = useState('login');
  const point = (ic, t) => <div><Icon name={ic} /><p>{t}</p></div>;

  const onLogin = guard(async (e, form) => login(await api('/auth/login', { method: 'POST', json: Object.fromEntries(new FormData(form)) })));
  const onRegister = guard(async (e, form) => login(await api('/auth/register', { method: 'POST', form: new FormData(form) })));

  return (
    <div className="auth">
      <div className="auth-brand">
        <a className="brand" href="#/login" style={{ padding: 0 }}><Icon name="drop" />Lifeline</a>
        <div className="stack">
          <h1>Someone near you needs blood tonight.</h1>
          <p className="lead">Register your blood group once. When a compatible patient in your city needs help, you hear first.</p>
        </div>
        <div className="points">
          {point('bell', 'Instant alerts for matching blood groups in your city')}
          {point('shield', 'Admin-verified requests, private medical documents')}
          {point('heart', 'One tap to offer help; the family sees your number')}
        </div>
      </div>
      <div className="auth-form">
        <Card><div className="card-body"><div className="stack">
          <div className="tabs" role="tablist">
            {['login', 'register'].map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}>{m === 'login' ? 'Log in' : 'Create account'}</button>
            ))}
          </div>
          {mode === 'login' ? (
            <form className="stack" onSubmit={onLogin}>
              <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
              <Field label="Password"><input name="password" type="password" required autoComplete="current-password" /></Field>
              <button className="btn block lg">Log in</button>
            </form>
          ) : (
            <form className="stack" onSubmit={onRegister}>
              <Field label="Full name"><input name="name" required autoComplete="name" /></Field>
              <div className="grid">
                <Field label="Email"><input name="email" type="email" required /></Field>
                <Field label="Phone"><input name="phone" type="tel" required /></Field>
              </div>
              <GroupPicker name="bloodGroup" />
              <Field label="City" hint="Alerts go to donors in the same city."><input name="city" required /></Field>
              <Field label="Password" hint="At least 8 characters."><input name="password" type="password" minLength={8} required autoComplete="new-password" /></Field>
              <Field label="Profile photo (optional)"><input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
              <button className="btn block lg">Create account</button>
            </form>
          )}
        </div></div></Card>
      </div>
    </div>
  );
}
