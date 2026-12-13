import React from 'react';
import { Sun, Moon, Database, ShieldAlert, Activity } from 'lucide-react';

interface NavbarProps {
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  backendHealthy: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ darkMode, setDarkMode, backendHealthy }) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-6 py-3 transition-colors">
      <div className="flex items-center justify-between">
        {/* Title & Subtitle */}
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Pipeline Investigator
              </h1>
              {/* Unmistakable DEMO / SYNTHETIC DATA badge */}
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

        {/* Right side controls: Health indicator + Theme Toggle */}
        <div className="flex items-center space-x-4">
          {/* Backend Status indicator */}
          <div className="flex items-center space-x-1.5 px-3 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <Activity
              className={`w-3.5 h-3.5 ${
                backendHealthy ? 'text-emerald-500 animate-pulse' : 'text-rose-500'
              }`}
            />
            <span className="text-slate-600 dark:text-slate-300">
              Backend: {backendHealthy ? 'Online (8000)' : 'Connecting...'}
            </span>
          </div>

          {/* Theme Toggle */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>
      </div>
    </header>
  );
};
