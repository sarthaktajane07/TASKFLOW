import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  LogOut,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import api from '../api';
import { Avatar, Logo, projectColor } from './ui';

export default function Sidebar({ isOpen, onClose, projectsVersion }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    let active = true;
    api
      .get('/projects')
      .then((res) => {
        if (active) setProjects(res.data.projects || []);
      })
      .catch(() => {
        // Handled silently in sidebar; primary page surfaces errors
      });
    return () => {
      active = false;
    };
  }, [projectsVersion, location.pathname]);

  const isDashboard = location.pathname === '/';
  const isIntelligence = location.pathname.startsWith('/intelligence');
  const isFocus = location.pathname.startsWith('/focus');

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <Link to="/" onClick={onClose}>
            <Logo />
          </Link>
          <button
            type="button"
            className="icon-btn sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-scroll">
          <div className="sidebar-section">
            <div className="sidebar-section-label">Workspace</div>
            <Link
              to="/"
              className={`nav-item ${isDashboard ? 'active' : ''}`}
              onClick={onClose}
            >
              <LayoutDashboard size={16} />
              <span className="nav-item-text">Dashboard</span>
            </Link>
            <Link
              to="/intelligence"
              className={`nav-item ${isIntelligence ? 'active' : ''}`}
              onClick={onClose}
            >
              <Sparkles size={16} />
              <span className="nav-item-text">Intelligence</span>
            </Link>
            <Link
              to="/focus"
              className={`nav-item ${isFocus ? 'active' : ''}`}
              onClick={onClose}
            >
              <Timer size={16} />
              <span className="nav-item-text">Focus Mode</span>
            </Link>
            <a
              href="/#projects"
              className="nav-item"
              onClick={(e) => {
                if (isDashboard) {
                  e.preventDefault();
                  document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' });
                }
                onClose();
              }}
            >
              <FolderKanban size={16} />
              <span className="nav-item-text">Projects</span>
            </a>
          </div>

          <div className="sidebar-section">
            <div className="sidebar-section-label">
              <span>Your Projects</span>
              <span>{projects.length}</span>
            </div>
            {projects.length === 0 ? (
              <div className="sidebar-empty">No projects yet</div>
            ) : (
              projects.map((p) => {
                const active = location.pathname === `/projects/${p.id}`;
                return (
                  <Link
                    key={p.id}
                    to={`/projects/${p.id}`}
                    className={`nav-item ${active ? 'active' : ''}`}
                    onClick={onClose}
                    title={p.name}
                  >
                    <span
                      className="project-dot"
                      style={{ background: projectColor(p.id) }}
                    />
                    <span className="nav-item-text">{p.name}</span>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        <div className="sidebar-footer">
          {user && (
            <div className="user-tile">
              <Avatar name={user.name} id={user.id} size={30} />
              <div className="user-tile-info">
                <div className="user-tile-name">{user.name}</div>
                <div className="user-tile-email">{user.email}</div>
              </div>
            </div>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-block"
            onClick={logout}
            style={{ justifyContent: 'flex-start', paddingLeft: '10px' }}
          >
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
