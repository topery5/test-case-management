import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import useAuthStore from './store/auth';
import useThemeStore from './store/theme';
import api from './api/client';
import AppLayout from './components/AppLayout';
import EmbedLayout from './components/EmbedLayout';
import LoginPage from './features/auth/LoginPage';
import DashboardPage from './features/dashboard/DashboardPage';
import ProjectsPage from './features/projects/ProjectsPage';
import TestCasesPage from './features/test-cases/TestCasesPage';
import TestCaseDetailPage from './features/test-cases/TestCaseDetailPage';
import TestPlansPage from './features/test-plans/TestPlansPage';
import ExecutionsPage from './features/executions/ExecutionsPage';
import ExecutionRunnerPage from './features/executions/ExecutionRunnerPage';
import SettingsPage from './features/settings/SettingsPage';
import AdminPage from './features/admin/AdminPage';

function PrivateRoute({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function App() {
  const { accessToken, login, logout } = useAuthStore();
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (accessToken) {
      api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
      api.get('/auth/me').catch(() => logout());
    }
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<PrivateRoute><AppLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="/projects" replace />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:projectId/dashboard" element={<DashboardPage />} />
          <Route path="projects/:projectId/cases" element={<TestCasesPage />} />
          <Route path="projects/:projectId/cases/:caseId" element={<TestCaseDetailPage />} />
          <Route path="projects/:projectId/plans" element={<TestPlansPage />} />
          <Route path="projects/:projectId/executions" element={<ExecutionsPage />} />
          <Route path="projects/:projectId/executions/:execId/run" element={<ExecutionRunnerPage />} />
          <Route path="projects/:projectId/settings" element={<SettingsPage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
        {/* Embed routes for Jira integration (no sidebar, token auth via URL) */}
        <Route path="/embed" element={<EmbedLayout />}>
          <Route path=":projectId/cases" element={<TestCasesPage />} />
          <Route path=":projectId/cases/:caseId" element={<TestCaseDetailPage />} />
          <Route path=":projectId/plans" element={<TestPlansPage />} />
          <Route path=":projectId/executions" element={<ExecutionsPage />} />
          <Route path=":projectId/executions/:execId/run" element={<ExecutionRunnerPage />} />
          <Route path=":projectId/dashboard" element={<DashboardPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
