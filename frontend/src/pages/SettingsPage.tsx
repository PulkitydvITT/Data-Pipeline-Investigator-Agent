import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Cpu,
  Layers,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { fetchIntegrations } from '../services/api';
import type { IntegrationsStatusResponse } from '../types';

export const SettingsPage: React.FC = () => {
  const [data, setData] = useState<IntegrationsStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchIntegrations()
      .then((res) => setData(res))
      .catch((err) => console.error('Failed to load integrations:', err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings & Environment Integrations
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Security parameters, active AI inference provider, and future production adapter readiness.
        </p>
      </div>

      {/* Mode Card */}
      <div className="p-5 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 space-y-3">
        <div className="flex items-center space-x-2 text-amber-800 dark:text-amber-300 font-semibold text-sm">
          <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          <span>Active Prototype Environment: SYNTHETIC DATA MODE</span>
        </div>
        <p className="text-xs text-amber-700/90 dark:text-amber-300/80 leading-relaxed">
          The application is strictly operating using synthetic data fixtures. No connections are made to company
          production servers, internal Airflow databases, or private GitHub repositories. When authorized permissions are
          granted in the future, integration adapters will connect to read-only endpoints.
        </p>
      </div>

      {/* LLM Provider Configuration Status */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <Cpu className="w-5 h-5 text-blue-500" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                AI Investigation Engine Configuration
              </h3>
              <p className="text-xs text-slate-400">
                Credentials are managed solely via server-side .env and never exposed to the browser.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold uppercase px-2.5 py-1 rounded bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
            {data?.llm_provider.active_provider || 'gemini'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Gemini */}
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-700 dark:text-slate-300">Google Gemini</span>
              {data?.llm_provider.gemini_configured ? (
                <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Configured</span>
                </span>
              ) : (
                <span className="text-slate-400 inline-flex items-center space-x-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Not configured</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Default model: <code className="text-blue-500 font-mono">gemini-2.5-flash</code>
            </p>
          </div>

          {/* Claude */}
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-700 dark:text-slate-300">Anthropic Claude</span>
              {data?.llm_provider.claude_configured ? (
                <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Configured</span>
                </span>
              ) : (
                <span className="text-slate-400 inline-flex items-center space-x-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Not configured</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Default model: <code className="text-blue-500 font-mono">claude-3-7-sonnet</code>
            </p>
          </div>
        </div>
      </div>

      {/* Production Adapter Readiness */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center space-x-2.5">
          <Layers className="w-5 h-5 text-purple-500" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Target Integration Readiness Matrix
            </h3>
            <p className="text-xs text-slate-400">
              Prerequisites and permission boundaries required for future production telemetry access.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-6 flex justify-center text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin" />
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            {data?.integrations.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/40 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">
                    {item.name}
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                    {item.status} ({item.mode})
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Required Permissions: </span>
                  {item.required_permissions}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  Future Auth Scheme: {item.future_auth}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
