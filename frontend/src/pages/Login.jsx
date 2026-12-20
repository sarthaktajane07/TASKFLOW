import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Kanban,
  Lock,
  Mail,
  Users,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { errorMessage } from '../api';
import { Logo } from '../components/ui';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate('/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-showcase">
        <Logo />

        <div className="auth-showcase-inner">
          <h1 className="auth-showcase-heading">
            Plan, track, and ship work with clarity.
          </h1>
          <p className="auth-showcase-desc">
            TaskFlow brings projects, Kanban boards, deadlines, and team discussions into one calm, focused workspace.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <Kanban size={15} />
              </span>
              <div>
                <div className="auth-feature-title">Visual Kanban Boards</div>
                <div className="auth-feature-text">
                  Move tasks seamlessly from To Do to Done with priorities and due dates.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <Users size={15} />
              </span>
              <div>
                <div className="auth-feature-title">Team Collaboration</div>
                <div className="auth-feature-text">
                  Invite members, assign owners, and discuss details right inside each task.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <CheckCircle2 size={15} />
              </span>
              <div>
                <div className="auth-feature-title">Clear Progress Tracking</div>
                <div className="auth-feature-text">
                  Monitor completion rates, active work, and upcoming deadlines at a glance.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-showcase-footer">
          TASKFLOW Workspace
        </div>
      </aside>

      <main className="auth-form-side">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <Logo />
          </div>

          <h2 className="auth-card-title">Welcome back</h2>
          <p className="auth-card-subtitle">
            Sign in to continue to your workspace.
          </p>

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={onSubmit}>
            <div className="field">
              <label className="field-label" htmlFor="login-email">Email</label>
              <div className="input-with-icon">
                <span className="input-icon-left">
                  <Mail size={15} />
                </span>
                <input
                  id="login-email"
                  type="email"
                  className="input"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="login-password">Password</label>
              <div className="input-with-icon has-right">
                <span className="input-icon-left">
                  <Lock size={15} />
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="input-icon-right"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              style={{ marginTop: '6px' }}
              disabled={busy}
            >
              <span>{busy ? 'Signing in…' : 'Sign in'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="auth-switch">
            Don&apos;t have an account?{' '}
            <Link to="/register">Create one</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
