import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import type { ScreenId } from './components/Sidebar';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PipelineRunsPage } from './pages/PipelineRunsPage';
import { InvestigationWorkspacePage } from './pages/InvestigationWorkspacePage';
import { InvestigationReportPage } from './pages/InvestigationReportPage';
import { IncidentHistoryPage } from './pages/IncidentHistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import type { DashboardStats, PipelineRun, InvestigationReport, UserPublic } from './types';
import {
  clearAuthToken,
  fetchCurrentUser,
  fetchDashboard,
  fetchHealth,
  fetchInvestigation,
  fetchRuns,
  getAuthToken,
  setOnUnauthorized,
} from './services/api';

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return (
      localStorage.getItem('theme') === 'dark' ||
      (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)
    );
  });
  const [currentUser, setCurrentUser] = useState<UserPublic | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [currentScreen, setCurrentScreen] = useState<ScreenId>('dashboard');
  const [backendHealthy, setBackendHealthy] = useState<boolean>(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [runs, setRuns] = useState<PipelineRun[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedRun, setSelectedRun] = useState<PipelineRun | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | undefined>();
  const [currentReport, setCurrentReport] = useState<InvestigationReport | null>(null);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  const handleLogout = () => {
    clearAuthToken();
    setCurrentUser(null);
    setStats(null);
    setRuns([]);
    setCurrentReport(null);
    setCurrentScreen('dashboard');
  };

  useEffect(() => {
    setOnUnauthorized(() => {
      setCurrentUser(null);
      setStats(null);
      setRuns([]);
    });
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      await fetchHealth();
      setBackendHealthy(true);
      const [statsData, runsData] = await Promise.all([
        fetchDashboard(),
        fetchRuns(),
      ]);
      setStats(statsData);
      setRuns(runsData.runs);
    } catch (err) {
      console.warn('Backend connection check:', err);
      setBackendHealthy(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initSession = async () => {
      const token = getAuthToken();
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const user = await fetchCurrentUser();
        setCurrentUser(user);
        await loadAllData();
      } catch {
        clearAuthToken();
        setCurrentUser(null);
      } finally {
        setAuthChecking(false);
      }
    };
    initSession();
  }, []);

  const handleLoginSuccess = (user: UserPublic) => {
    setCurrentUser(user);
    setCurrentScreen('dashboard');
    loadAllData();
  };

  const handleSelectRun = (runId: string, taskId?: string) => {
    const run = runs.find((r) => r.run_id === runId) || null;
    setSelectedRun(run);
    setSelectedTaskId(taskId);
    setCurrentScreen('workspace');
  };

  const handleNavigateReport = (report?: InvestigationReport) => {
    if (report) {
      setCurrentReport(report);
    }
    loadAllData();
    setCurrentScreen('report');
  };

  const handleOpenReportFromHistory = async (invId: string) => {
    try {
      const fullReport = await fetchInvestigation(invId);
      setCurrentReport(fullReport);
    } catch {
    }
    setCurrentScreen('report');
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-xs text-slate-500">
        Verifying session...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginPage
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      <Navbar
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        backendHealthy={backendHealthy}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          currentScreen={currentScreen}
          setCurrentScreen={setCurrentScreen}
          unresolvedCount={stats?.failed_tasks || 0}
          currentUser={currentUser}
        />

        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {currentScreen === 'dashboard' && (
            <DashboardPage
              stats={stats}
              loading={loading}
              onRefresh={loadAllData}
              onSelectRun={handleSelectRun}
              onNavigateRuns={() => setCurrentScreen('runs')}
            />
          )}

          {currentScreen === 'runs' && (
            <PipelineRunsPage
              runs={runs}
              loading={loading}
              onRefresh={loadAllData}
              onSelectRun={handleSelectRun}
            />
          )}

          {currentScreen === 'workspace' && (
            <InvestigationWorkspacePage
              selectedRun={selectedRun}
              selectedTaskId={selectedTaskId}
              onBack={() => setCurrentScreen('runs')}
              onNavigateReport={handleNavigateReport}
            />
          )}

          {currentScreen === 'report' && (
            <InvestigationReportPage
              key={currentReport?.investigation_id || 'empty'}
              selectedRun={selectedRun}
              report={currentReport}
              currentUser={currentUser}
              onBack={() => setCurrentScreen('workspace')}
            />
          )}

          {currentScreen === 'history' && (
            <IncidentHistoryPage
              currentUser={currentUser}
              onOpenReport={handleOpenReportFromHistory}
            />
          )}

          {currentScreen === 'settings' && <SettingsPage currentUser={currentUser} />}
        </main>
      </div>
    </div>
  );
}

export default App;
