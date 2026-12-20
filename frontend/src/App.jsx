import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext';
import AppLayout from './components/AppLayout';
import { Logo } from './components/ui';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Board from './pages/Board';
import Intelligence from './pages/Intelligence';
import FocusMode from './pages/FocusMode';

function Protected({ children, isBoard = false, projectsVersion = 0 }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="app-loading-screen">
        <Logo />
        <p style={{ fontSize: '0.86rem' }}>Loading workspace…</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return (
    <AppLayout isBoard={isBoard} projectsVersion={projectsVersion}>
      {children}
    </AppLayout>
  );
}

export default function App() {
  const [projectsVersion, setProjectsVersion] = useState(0);

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/"
        element={
          <Protected projectsVersion={projectsVersion}>
            <Dashboard onProjectsChanged={() => setProjectsVersion((v) => v + 1)} />
          </Protected>
        }
      />
      <Route
        path="/intelligence"
        element={
          <Protected projectsVersion={projectsVersion}>
            <Intelligence />
          </Protected>
        }
      />
      <Route
        path="/focus"
        element={
          <Protected projectsVersion={projectsVersion}>
            <FocusMode />
          </Protected>
        }
      />
      <Route
        path="/focus/:taskId"
        element={
          <Protected projectsVersion={projectsVersion}>
            <FocusMode />
          </Protected>
        }
      />
      <Route
        path="/projects/:id"
        element={
          <Protected isBoard projectsVersion={projectsVersion}>
            <Board />
          </Protected>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
