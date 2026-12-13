import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import type { ScreenId } from './components/Sidebar';
import { DashboardPage } from './pages/DashboardPage';
import { PipelineRunsPage } from './pages/PipelineRunsPage';
import { InvestigationWorkspacePage } from './pages/InvestigationWorkspacePage';
import { InvestigationReportPage } from './pages/InvestigationReportPage';
import { IncidentHistoryPage } from './pages/IncidentHistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import type { DashboardStats, PipelineRun, InvestigationReport } from './types';
import { fetchHealth, fetchDashboard, fetchRuns, fetchInvestigation } from './services/api';

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark' ||
      (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });
  const [currentScreen, setCurrentScreen] = useState<ScreenId>('dashboard');
  const [backendHealthy, setBackendHealthy] = useState<boolean>(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [runs, setRuns] = useState<PipelineRun[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRun, setSelectedRun] = useState<PipelineRun | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | undefined>();
  const [currentReport, setCurrentReport] = useState<InvestigationReport | null>(null);

  // Sync theme with <html> class & localStorage
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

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
    loadAllData();
  }, []);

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
    // Refresh stats to include the newly persisted investigation
    loadAllData();
    setCurrentScreen('report');
  };

  const handleOpenReportFromHistory = async (invId: string) => {
    try {
      const fullReport = await fetchInvestigation(invId);
      setCurrentReport(fullReport);
    } catch {
      // If full not found, fallback to null
    }
    setCurrentScreen('report');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      {/* Top Header Navbar */}
      <Navbar
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        backendHealthy={backendHealthy}
      />

      {/* Main Body with Sidebar + Content */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          currentScreen={currentScreen}
          setCurrentScreen={setCurrentScreen}
          unresolvedCount={stats?.unresolved_incidents || 0}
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
              selectedRun={selectedRun}
              report={currentReport}
              onBack={() => setCurrentScreen('workspace')}
            />
          )}

          {currentScreen === 'history' && (
            <IncidentHistoryPage
              investigations={stats?.recent_investigations || []}
              onOpenReport={handleOpenReportFromHistory}
            />
          )}

          {currentScreen === 'settings' && <SettingsPage />}
        </main>
      </div>
    </div>
  );
}

export default App;
