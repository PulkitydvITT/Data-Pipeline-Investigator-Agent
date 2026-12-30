import React from 'react';
import {
  LayoutDashboard,
  GitBranch,
  Search,
  FileText,
  History,
  Settings,
} from 'lucide-react';

import type { UserPublic } from '../types';

export type ScreenId =
  | 'dashboard'
  | 'runs'
  | 'workspace'
  | 'report'
  | 'history'
  | 'settings';

interface SidebarProps {
  currentScreen: ScreenId;
  setCurrentScreen: (screen: ScreenId) => void;
  unresolvedCount: number;
  currentUser?: UserPublic | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentScreen,
  setCurrentScreen,
  unresolvedCount,
  currentUser,
}) => {
  const navItems = [
    {
      id: 'dashboard' as ScreenId,
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'runs' as ScreenId,
      label: 'Pipeline Runs',
      icon: GitBranch,
      badge: null,
    },
    {
      id: 'workspace' as ScreenId,
      label: 'Investigation Workspace',
      icon: Search,
      badge: unresolvedCount > 0 ? `${unresolvedCount} failed` : null,
      badgeColor: 'bg-rose-500 text-white',
    },
    {
      id: 'report' as ScreenId,
      label: 'Investigation Report',
      icon: FileText,
      badge: null,
    },
    {
      id: 'history' as ScreenId,
      label: 'Incident History',
      icon: History,
      badge: null,
    },
    {
      id: 'settings' as ScreenId,
      label: 'Settings & Integrations',
      icon: Settings,
      badge: 'Synthetic',
      badgeColor: 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300',
    },
  ];

  return (
    <aside className="w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4 flex flex-col justify-between shrink-0">
      <div className="space-y-1">
        <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
          Investigation Console
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentScreen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentScreen(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    item.badgeColor || 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
        {currentUser && (
          <div className="pb-1.5 border-b border-slate-200 dark:border-slate-700/60">
            <div className="font-semibold text-slate-700 dark:text-slate-200">
              Role: {currentUser.role}
            </div>
            <div className="text-[11px] text-slate-400">
              {currentUser.role === 'ADMIN'
                ? 'Full Access • User Mgmt • Config'
                : currentUser.role === 'LEAD'
                ? 'Approve Fixes • Save Runbooks'
                : 'Investigate & Comment Only'}
            </div>
          </div>
        )}
        <div className="font-semibold text-slate-700 dark:text-slate-300">Target Airflow DAGs</div>
        <div>6 Synthetic Failure Cases Ready</div>
        <div className="text-[10px] text-slate-400 dark:text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-700/60">
          Dual Provider: Gemini & Claude Ready
        </div>
      </div>
    </aside>
  );
};
