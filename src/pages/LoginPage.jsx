import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Building2,
  Check,
  Clipboard,
  ClipboardList,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Stethoscope,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { Brand } from '../components/Brand.jsx';
import { Button, Field, IconButton, InfoNotice, Modal, useToast } from '../components/UI.jsx';
import { DEMO_ACCOUNTS, useHospital } from '../data/hospitalStore.jsx';
import { navigate } from '../utils/router.js';

const ROLE_ICONS = [Building2, UsersRound, FlaskConical, Stethoscope, ClipboardList, BedDouble];

export function LoginPage() {
  const { db, user, signIn, commit } = useHospital();
  const toast = useToast();

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetId, setResetId] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [selectedDemo, setSelectedDemo] = useState('');

  useEffect(() => {
    setErrorMsg('');
  }, [userId, password]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = signIn(userId, password);
    if (res.ok) {
      toast('Signed in. Your authorized workspace is ready.');
      navigate('/overview');
    } else {
      setErrorMsg(res.error || 'Unable to sign in.');
      toast(res.error || 'Unable to sign in.', 'error');
    }
  };

  const selectDemoRole = (demoUserId) => {
    setUserId(demoUserId);
    setPassword('Medivault@123');
    setSelectedDemo(demoUserId);
    setErrorMsg('');
    toast('Demo credentials filled. Select Sign in to open the workspace.', 'info');
  };

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    if (resetId.trim().length < 3) {
      toast('Enter your individual staff User ID.', 'error');
      return;
    }
    const ok = commit('Requested a password reset', resetId.trim().toLowerCase(), () => {});
    if (ok) {
      setResetSent(true);
      toast('Your password reset request has been recorded for the administrator.');
    } else {
      toast('The reset request could not be saved. Contact your administrator.', 'error');
    }
  };

  const isLocked = (db.loginAttempts[userId.trim().toLowerCase()] || 0) >= 5;

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <button className="brand-button" onClick={() => user && navigate('/overview')} aria-label="MEDIVAULT">
          <Brand />
        </button>
        <span className="auth-environment">
          <span className="system-dot" />
          Hospital operations workspace
        </span>
      </header>

      <main className="auth-main">
        <section className="login-form-section">
          <span className="auth-lock">
            <LockKeyhole size={24} />
          </span>
          <div className="auth-form-heading">
            <h1>Sign in to your workspace</h1>
            <p>Use your individual staff account to access MEDIVAULT.</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <Field label="Staff User ID" required>
              <div className="input-with-icon">
                <UserRound size={17} />
                <input
                  autoComplete="username"
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Enter your staff User ID"
                />
              </div>
            </Field>

            <Field label="Password" required>
              <div className="input-with-icon">
                <KeyRound size={17} />
                <input
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
                <IconButton label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw(!showPw)}>
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </IconButton>
              </div>
            </Field>

            <button
              type="button"
              className="forgot-link"
              onClick={() => {
                setResetId(userId);
                setResetSent(false);
                setForgotOpen(true);
              }}
            >
              Forgot your password?
            </button>

            {errorMsg && (
              <div className="login-error" role="alert">
                <AlertCircle size={17} />
                <p>{errorMsg}</p>
              </div>
            )}

            {isLocked && !errorMsg && (
              <div className="login-error">
                <LockKeyhole size={17} />
                <p>This account is locked. An administrator must reset the sign-in attempts.</p>
              </div>
            )}

            <Button variant="primary" type="submit" className="login-submit">
              Sign in to workspace
              <ArrowRight size={17} />
            </Button>

            {user && (
              <Button variant="ghost" onClick={() => navigate('/overview')}>
                Return to your current workspace
              </Button>
            )}
          </form>

          <div className="auth-security-note">
            <ShieldCheck size={19} />
            <p>
              Individual access. Department-level permissions.
              <br />
              Every patient record change is attributable.
            </p>
          </div>
        </section>

        <section className="demo-section">
          <div className="demo-section-heading">
            <span className="subtle-tag">INTERACTIVE DEMO</span>
            <h2>Choose a demo workspace</h2>
            <p>
              Choose a role to fill the demo credentials. All roles share one connected set of clinical datasets and
              hospital workflows.
            </p>
          </div>

          <div className="demo-accounts">
            {DEMO_ACCOUNTS.map((acc, idx) => {
              const Icon = ROLE_ICONS[idx % ROLE_ICONS.length];
              const isSelected = selectedDemo === acc.userId;
              return (
                <button
                  key={acc.userId}
                  type="button"
                  className={`demo-account ${isSelected ? 'demo-selected' : ''}`}
                  onClick={() => selectDemoRole(acc.userId)}
                >
                  <span className="demo-role-icon">
                    <Icon size={19} />
                  </span>
                  <span>
                    <strong>{acc.role}</strong>
                    <small className="mono">{acc.userId}</small>
                  </span>
                  {isSelected ? <Check size={17} /> : <ArrowUpRight size={16} />}
                </button>
              );
            })}
          </div>

          <div className="demo-password">
            <LockKeyhole size={14} />
            <span>Password for all demo accounts</span>
            <code>Medivault@123</code>
            <IconButton
              label="Copy demo password"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText('Medivault@123');
                  toast('Demo password copied.');
                } catch {
                  toast('Copy is unavailable. Use the displayed demo password.', 'info');
                }
              }}
            >
              <Clipboard size={14} />
            </IconButton>
          </div>

          <div className="demo-disclaimer">
            <ShieldCheck size={16} />
            <p>
              Follow Patient ID MV-1001 across departments, or search all 1,163 patients from the linked CSV datasets.
              All data is synthetic; sensitive identifiers remain excluded.
            </p>
          </div>
        </section>
      </main>

      <footer className="auth-footer">
        <span>
          MEDIVAULT <span className="dot-separator" /> Enter once. Access everywhere, with permission.
        </span>
        <div>
          <button onClick={() => navigate('/privacy')}>Privacy Policy</button>
          <button onClick={() => navigate('/terms')}>Terms &amp; Conditions</button>
        </div>
      </footer>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={resetSent ? 'Reset request recorded' : 'Forgot your password?'}
        description={
          resetSent ? 'Your hospital administrator can help restore access.' : 'Request a reset for your individual staff account.'
        }
      >
        {resetSent ? (
          <>
            <div className="modal-body stack">
              <span className="reset-success-icon">
                <Check size={25} />
              </span>
              <p className="confirm-description">
                A password reset request for <strong>{resetId}</strong> has been added to the staff activity log.
              </p>
              <InfoNotice>
                No email is sent in this frontend workspace. An administrator can review the request, unlock your account,
                and set a new password from Staff management.
              </InfoNotice>
            </div>
            <div className="modal-footer">
              <Button variant="primary" onClick={() => setForgotOpen(false)}>
                Return to sign in
              </Button>
            </div>
          </>
        ) : (
          <form onSubmit={handleForgotSubmit}>
            <div className="modal-body stack">
              <Field label="Staff User ID" required>
                <input
                  required
                  value={resetId}
                  onChange={(e) => setResetId(e.target.value)}
                  placeholder="e.g. reception.001"
                />
              </Field>
              <p className="field-hint">
                For your security, locked accounts are restored only by the hospital administrator. A request does not
                automatically unlock an account.
              </p>
            </div>
            <div className="modal-footer">
              <Button onClick={() => setForgotOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary">
                Request password reset
                <ArrowRight size={14} />
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
