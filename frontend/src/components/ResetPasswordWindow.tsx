import { useState } from 'react';
import { useApp } from '../state';
import { USERS } from '../logic';
import { Field, Win } from './ui';

/** Mirrors ResetPasswordWindow + PasswordSecurityService rules. Demo only: nothing is stored or sent anywhere. */
export function ResetPasswordWindow() {
  const { close } = useApp();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = () => {
    const user = USERS.find((u) => u.username === id.trim().toLowerCase() || `${u.username}@siteline.example` === id.trim().toLowerCase());
    if (!user) return setMsg({ ok: false, text: 'No operator found with that username or email.' });
    if (!pw.trim()) return setMsg({ ok: false, text: 'Password cannot be empty or contain only whitespace.' });
    if (pw.length < 6) return setMsg({ ok: false, text: 'Password must be at least 6 characters in length.' });
    if (pw !== pw2) return setMsg({ ok: false, text: 'Passwords do not match.' });
    setMsg({ ok: true, text: `Password for ${user.fullName} would be re-hashed with a fresh salt + pepper (PBKDF2). In this web demo nothing is stored — sign in with the preset passwords.` });
  };

  return (
    <Win title="Reset Password — SiteLine" appTitle="🔑 Reset Password with Salt & Pepper" width={480} height={470}>
      <div style={{ padding: '16px 20px' }}>
        <div className="sec" style={{ fontSize: 11.5, marginBottom: 14 }}>Passwords are hashed with a per-user random salt and an application-wide pepper before they are stored.</div>
        <Field label="Username or Email:"><input className="input" value={id} onChange={(e) => setId(e.target.value)} placeholder="pm" /></Field>
        <Field label="New Password:"><input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <Field label="Confirm New Password:"><input className="input" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
        {msg && <div className={msg.ok ? 'ok-banner' : 'err-banner'} style={{ fontSize: 11.5, color: msg.ok ? 'var(--green)' : undefined, marginBottom: 12 }}>{msg.text}</div>}
        <div className="row" style={{ gap: 8 }}>
          <span className="grow" />
          <button className="btn tall" onClick={close}>Cancel</button>
          <button className="btn primary tall" onClick={submit}>Reset Password</button>
        </div>
      </div>
    </Win>
  );
}
