import React, { useState } from 'react';
import { Database, Lock, Mail, User, ShieldAlert, Sun, Moon, ArrowRight, CheckCircle2 } from 'lucide-react';
import type { UserPublic } from '../types';
import { loginUser, registerUser } from '../services/api';

interface LoginPageProps {
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  onLoginSuccess: (user: UserPublic) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  darkMode,
  setDarkMode,
  onLoginSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('engineer@company.com');
  const [password, setPassword] = useState('Engineer@123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        await registerUser(username, email, password);
        setInfo('Account created with default ENGINEER role! Signing you in...');
      }
      const auth = await loginUser(email, password);
      onLoginSuccess(auth.user);
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPassword: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    setLoading(true);
    try {
      const auth = await loginUser(demoEmail, demoPassword);
      onLoginSuccess(auth.user);
    } catch (err: any) {
      setError(err?.message || 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-6 transition-colors">
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center space-x-3">
          <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-md">
            <Database className="w-5 h-5" />
          </div>
          <span className="font-bold text-lg tracking-tight">Pipeline Investigator</span>
          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60">
            <ShieldAlert className="w-3 h-3" />
            <span>DEMO / SYNTHETIC DATA</span>
          </span>
        </div>

        <button
          onClick={() => setDarkMode(!darkMode)}
          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="max-w-md w-full mx-auto my-6 space-y-6">
        <div className="p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-5">
          <div className="space-y-1 text-center">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === 'login' ? 'Sign in to Incident Console' : 'Create Account'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              JWT authentication with role-based permissions (Engineer, Lead, Admin)
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-md transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setUsername('');
                setEmail('');
                setPassword('');
                setError(null);
              }}
              className={`py-2 rounded-md transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {info && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Username</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="e.g. pulkit_yadav"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <p className="text-[11px] text-slate-400 pt-0.5">
                  New accounts start with the default <strong>ENGINEER</strong> role. Admins can upgrade roles in Settings.
                </p>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  placeholder="engineer@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center space-x-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <span>{loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account & Sign In'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-center">
              One-Click Demo Login (Test Different Roles)
            </p>
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('engineer@company.com', 'Engineer@123')}
                className="w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-700 dark:text-blue-300">Sign in as Data Engineer</span>
                  <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400">ENGINEER</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Run AI investigations & add notes (Cannot approve fixes or open Admin panel)
                </div>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('lead@company.com', 'Lead@123')}
                className="w-full px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Sign in as Lead Engineer</span>
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">LEAD</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Approve/Reject fixes, Mark Resolved, Save Runbooks & View full Audit Logs
                </div>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('admin@company.com', 'Admin@123')}
                className="w-full px-3 py-2 rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/30 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-purple-700 dark:text-purple-300">Sign in as Administrator</span>
                  <span className="text-[10px] font-mono text-purple-600 dark:text-purple-400">ADMIN</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Full access + Manage Users/Roles & Switch AI Engine provider in Settings
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-slate-400">
        Pipeline Investigator • OOPS + LangGraph + MCP • Synthetic Safe Prototype
      </div>
    </div>
  );
};
