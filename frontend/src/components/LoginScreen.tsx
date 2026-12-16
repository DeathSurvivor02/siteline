import { useState } from 'react';
import { useApp } from '../state';
import { USERS } from '../logic';
import { OsTitleBar, ThemeButton } from './ui';

export function LoginScreen() {
  const { signIn, open } = useApp();
  const [username, setUsername] = useState('pm');
  const [password, setPassword] = useState('pm123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const attempt = (u = username, p = password) => {
    const user = USERS.find((x) => x.username.toLowerCase() === u.trim().toLowerCase() || `${x.username}@siteline.example` === u.trim().toLowerCase());
    if (!u.trim() || !p) { setError('Please enter both username and password.'); return; }
    if (!user || user.password !== p) { setError('Invalid username or password.'); return; }
    setError('');
    setBusy(true);
    window.setTimeout(() => signIn(user), 450);
  };
  const preset = (u: string, p: string) => { setUsername(u); setPassword(p); setError(''); };

  return (
    <>
      <OsTitleBar title="SiteLine Store Rollout & Telecom Manager — Sign In" />
      <div className="appbar" style={{ padding: '0 16px', minHeight: 40 }}>
        <span style={{ height: 18, padding: '0 4px', background: '#fff', color: '#0F6CBD', borderRadius: 2, font: '700 9.5px var(--sans)', display: 'grid', placeItems: 'center' }}>SiteLine</span>
        <span className="title" style={{ fontSize: 12.5 }}>SiteLine Store Rollout &amp; Telecom Manager</span>
        <span className="grow" />
        <ThemeButton />
        <span style={{ fontSize: 11, color: '#DCEBFA', marginLeft: 4 }}>v2.6.0 Enterprise</span>
      </div>

      <div className="login">
        <div className="login-left">
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', marginBottom: 6 }}>ENTERPRISE DEPLOYMENT SUITE</div>
          <div style={{ fontSize: 17, fontWeight: 600, lineHeight: '23px' }}>North American Store Infrastructure &amp; IT Rollout</div>
          <div className="sec" style={{ fontSize: 11.5, lineHeight: '17px', marginTop: 8 }}>
            Track store openings, low-voltage cabling, Wiremold 25DTP-4 power poles, dual-WAN telecom circuits, and NRF 4-5-4 fiscal calendar schedules.
          </div>
          <hr style={{ border: 0, borderTop: '1px solid var(--border-light)', margin: '14px 0', width: '100%' }} />
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-2)', marginBottom: 8 }}>SYSTEM MODULES</div>
          <div className="module"><div className="t">1. Store Directory &amp; Specifications</div><div className="d">Site surveys, power poles, Cat6 drops, and WAN circuits</div></div>
          <div className="module"><div className="t">2. NRF 4-5-4 Fiscal Calendar</div><div className="d">Daily TTU, circuit install, and multi-week progression</div></div>
          <div className="module"><div className="t">3. Landlord Compliance Registry</div><div className="d">COI rules, after-hours mandates, and property contacts</div></div>
          <span className="grow" />
          <div className="ok-banner row" style={{ marginTop: 14, gap: 10 }}>
            <span style={{ width: 8, height: 8, borderRadius: 4, background: '#16A34A', flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--green)' }}>Sandbox Database Active</div>
              <div className="sec" style={{ fontSize: 10.5, marginTop: 2 }}>Web demo — sample data runs in your browser.</div>
            </div>
          </div>
        </div>

        <div className="login-right">
          <form className="signin" onSubmit={(e) => { e.preventDefault(); attempt(); }}>
            <h1>Sign in</h1>
            <div className="sec" style={{ fontSize: 12, margin: '4px 0 20px' }}>Enter your corporate credentials to open the deployment workspace.</div>

            <div className="field" style={{ marginBottom: 14 }}>
              <label className="sb" style={{ color: 'var(--text)' }}>Username</label>
              <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" style={{ fontSize: 13 }} />
            </div>
            <div className="row" style={{ marginBottom: 4 }}>
              <label className="sb" style={{ fontSize: 12 }}>Password</label>
              <span className="grow" />
              <button type="button" className="btn link" onClick={() => open({ kind: 'reset' })}>Forgot or Reset Password?</button>
            </div>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" style={{ fontSize: 13, marginBottom: 14 }} />

            {error && <div className="err-banner">{error}</div>}

            <button type="submit" className="btn primary" style={{ width: '100%', height: 34, fontSize: 13 }} disabled={busy}>
              {busy ? 'Signing in…' : 'Sign In'}
            </button>
            <button type="button" className="btn" style={{ width: '100%', height: 30, fontSize: 11.5, marginTop: 8 }} onClick={() => open({ kind: 'reset' })}
              title="Reset your password using cryptographic Salt and Pepper">
              🔑 Reset Password with Salt &amp; Pepper...
            </button>

            <div style={{ borderTop: '1px solid var(--border-light)', marginTop: 22, paddingTop: 14 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-2)', marginBottom: 8 }}>QUICK ROLE PRESETS</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <button type="button" className="btn" style={{ fontSize: 11.5 }} onClick={() => preset('pm', 'pm123')}>PM (Admin)</button>
                <button type="button" className="btn" style={{ fontSize: 11.5 }} onClick={() => preset('pa', 'pa123')}>PA (Analyst)</button>
                <button type="button" className="btn" style={{ fontSize: 11.5 }} onClick={() => preset('ps1', 'ps123')}>PS1 (Field Tech)</button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <div className="statusbar blue">
        <span>Ready — Enterprise Fleet Environment (North American Deployment Division)</span>
        <span className="grow" />
        <span style={{ color: '#EBF3FC' }}>NRF 4-5-4 Fiscal Calendar Enabled</span>
      </div>
    </>
  );
}
