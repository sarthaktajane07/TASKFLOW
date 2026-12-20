import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import { Logo } from './ui';

export default function AppLayout({ children, isBoard = false, projectsVersion = 0 }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        projectsVersion={projectsVersion}
      />
      <div className="app-main">
        <header className="mobile-topbar">
          <Link to="/">
            <Logo />
          </Link>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>
        </header>
        <main className={`page-container ${isBoard ? 'board-container' : ''}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
