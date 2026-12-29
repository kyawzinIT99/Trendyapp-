import { useState } from 'react';
import { Activity, BarChart3, Gift, LogOut, PartyPopper, Users } from 'lucide-react';
import CardEvents from './CardEvents.jsx';
import GiveCode from './GiveCode.jsx';
import MemberSearch from './MemberSearch.jsx';
import OwnerReport from './OwnerReport.jsx';
import SalesDashboard from './SalesDashboard.jsx';
import { normalizeAdminSecret } from './paidPacks.js';
import { ownerLink, ownerTab } from './ownerLink.js';
import './owner.css';

const SESSION_KEY = 'trendy_admin_secret_session';
const DEVICE_KEY = 'trendy_admin_secret_device';

function readSecret() {
  try { return normalizeAdminSecret(localStorage.getItem(DEVICE_KEY) || sessionStorage.getItem(SESSION_KEY) || ''); }
  catch { return ''; }
}

function saveSecret(value, remember) {
  try {
    localStorage.removeItem(DEVICE_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (value) (remember ? localStorage : sessionStorage).setItem(remember ? DEVICE_KEY : SESSION_KEY, value);
  } catch {
    // Private browsing may block storage. The password then lasts until the page closes.
  }
}

function SignIn({ failed, onSignIn }) {
  const [value, setValue] = useState('');
  const [remember, setRemember] = useState(false);
  const length = value.length;
  return (
    <form className="own-signin" onSubmit={(e) => { e.preventDefault(); if (length === 64) onSignIn(value, remember); }}>
      <img src="/icon-192.png" alt="" width="72" height="72" />
      <h1>Sign in</h1>
      <p>Your sales and customer details are private.</p>
      <label className="own-field">Admin password
        <input type="password" name="trendy-owner-secret" data-testid="admin-secret-input" value={value} autoComplete="new-password" spellCheck="false"
          placeholder="Paste your admin password" onChange={(e) => setValue(normalizeAdminSecret(e.target.value))} />
      </label>
      {length > 0 && length !== 64 && <p className="own-hint" data-testid="admin-secret-hint">That is {length} characters. The password has 64, so copy all of it.</p>}
      {failed && length === 0 && <p className="own-alert" role="alert">That password was not right. Copy it again and try once more.</p>}
      <label className="own-check"><input type="checkbox" data-testid="admin-remember-checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Remember me on this device</label>
      <button type="submit" className="own-btn is-main" disabled={length !== 64}>Open</button>
      <small>Do not tick this on a shared computer or phone.</small>
    </form>
  );
}

const TABS = [['sales', 'Sales', BarChart3], ['report', 'Report', Activity], ['give', 'Give a code', Gift], ['members', 'Members', Users], ['events', 'Events', PartyPopper]];

export default function AdminIssuer() {
  const [secret, setSecret] = useState(readSecret);
  const [failed, setFailed] = useState(false);
  // Telegram alerts link straight to the code form or to one customer.
  const [tab, setTab] = useState(() => ownerTab(ownerLink(window.location)));
  const signedIn = secret.length === 64;

  function signIn(value, remember) {
    saveSecret(value, remember);
    setFailed(false);
    setSecret(value);
  }
  function signOut(wrong = false) {
    saveSecret('');
    setFailed(wrong);
    setSecret('');
  }

  return (
    <div className="own">
      <header className="own-top">
        <a href="/" className="own-brand"><img src="/icon-192.png" alt="" width="36" height="36" /> Trendy <span>Owner</span></a>
        {signedIn && <nav className="own-tabs" aria-label="Owner page">
          {TABS.map(([id, label, Icon]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} data-testid={'owner-tab-' + id} onClick={() => setTab(id)}>
              <Icon size={18} aria-hidden="true" /> {label}
            </button>))}
        </nav>}
        {signedIn && <button type="button" className="own-btn is-quiet" onClick={() => signOut()}><LogOut size={16} aria-hidden="true" /> Sign out</button>}
      </header>
      {!signedIn ? <main><SignIn failed={failed} onSignIn={signIn} /></main> :
        <main>
          {tab === 'sales' && <SalesDashboard adminSecret={secret} onWrongPassword={() => signOut(true)} />}
          {tab === 'report' && <OwnerReport adminSecret={secret} onWrongPassword={() => signOut(true)} />}
          {tab === 'give' && <GiveCode adminSecret={secret} onWrongPassword={() => signOut(true)} />}
          {tab === 'events' && <CardEvents adminSecret={secret} onWrongPassword={() => signOut(true)} />}
          {tab === 'members' && <MemberSearch adminSecret={secret} onWrongPassword={() => signOut(true)} />}
        </main>}
    </div>
  );
}
