import React from 'react';
import { Sun, Moon, Database, ShieldAlert, Activity, LogOut, UserCheck } from 'lucide-react';
import type { UserPublic } from '../types';

interface NavbarProps {
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  backendHealthy: boolean;
  currentUser: UserPublic | null;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  darkMode,
  setDarkMode,
  backendHealthy,
  currentUser,
  onLogout,
}) => {
  const roleBadgeClass =
    currentUser?.role === 'ADMIN'
      ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300 border-purple-300 dark:border-purple-700'
      : currentUser?.role === 'LEAD'
      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
      : 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-300 dark:border-blue-700';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-6 py-3 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Pipeline Investigator
              </h1>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 shadow-xs">
                <ShieldAlert className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>DEMO / SYNTHETIC DATA</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AI-Powered Data Pipeline Failure Analysis
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <Activity
              className={`w-3.5 h-3.5 ${
                backendHealthy ? 'text-emerald-500 animate-pulse' : 'text-rose-500'
              }`}
            />
            <span className="text-slate-600 dark:text-slate-300">
              Backend: {backendHealthy ? 'Online (8000)' : 'Connecting...'}
            </span>
          </div>

          {currentUser && (
            <div className="flex items-center space-x-2 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <UserCheck className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {currentUser.username}
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${roleBadgeClass}`}>
                {currentUser.role}
              </span>
            </div>
          )}

          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700 cursor-pointer"
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          {currentUser && (
            <button
              onClick={onLogout}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 transition-colors cursor-pointer"
              title="Log out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Logout</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
