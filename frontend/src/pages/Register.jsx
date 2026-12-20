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
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { errorMessage } from '../api';
import { Logo } from '../components/ui';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await register(name.trim(), email.trim(), password);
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
            Built for teams that move deliberately.
          </h1>
          <p className="auth-showcase-desc">
            Create your account to organize projects, track deadlines, and collaborate with your team in a clean dark workspace.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <Kanban size={15} />
              </span>
              <div>
                <div className="auth-feature-title">Instant Project Boards</div>
                <div className="auth-feature-text">
                  Launch a structured Kanban workflow in seconds.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <Users size={15} />
              </span>
              <div>
                <div className="auth-feature-title">Role-Based Access</div>
                <div className="auth-feature-text">
                  Admins manage members and tasks while everyone stays aligned.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <CheckCircle2 size={15} />
              </span>
              <div>
                <div className="auth-feature-title">Full Audit History</div>
                <div className="auth-feature-text">
                  Every status change, priority shift, and comment is logged automatically.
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

          <h2 className="auth-card-title">Create your account</h2>
          <p className="auth-card-subtitle">
            Get started with TaskFlow in less than a minute.
          </p>

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={onSubmit}>
            <div className="field">
              <label className="field-label" htmlFor="register-name">Full Name</label>
              <div className="input-with-icon">
                <span className="input-icon-left">
                  <User size={15} />
                </span>
                <input
                  id="register-name"
                  className="input"
                  placeholder="Alex Morgan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="register-email">Email</label>
              <div className="input-with-icon">
                <span className="input-icon-left">
                  <Mail size={15} />
                </span>
                <input
                  id="register-email"
                  type="email"
                  className="input"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="register-password">
                Password
              </label>
              <div className="input-with-icon has-right">
                <span className="input-icon-left">
                  <Lock size={15} />
                </span>
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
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
              <span>{busy ? 'Creating account…' : 'Create account'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="auth-switch">
            Already have an account?{' '}
            <Link to="/login">Sign in</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
