import React, { useEffect, useState } from 'react';
import {
  Activity,
  Database,
  FileText,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { CoverageLabel, EmptyState, SkeletonList } from '../components/SharedUI.tsx';
import {
  adminListAuditLogs,
  adminListCompetitions,
  adminListReports,
  adminListUsers,
  adminUpdateReportStatus,
  savePlatformConfig,
} from '../lib/firebase.ts';
import type {
  AdminAuditLogDoc,
  CoverageStatus,
  PlatformConfigDoc,
  PrivateCompetitionDoc,
  ProviderStatusInfo,
  ReportedAccountDoc,
  SyncLogItem,
  UserPublicProfile,
} from '../types/football.ts';

interface ProviderTelemetryPayload {
  providers: ProviderStatusInfo[];
  syncLogs: SyncLogItem[];
  cacheEntries: number;
  coverageMatrix: {
    id: string;
    name: string;
    country: string;
    continent: string;
    provider: string;
    coverageStatus: CoverageStatus;
    season: string;
    coverageNote: string;
    isIndian: boolean;
    isKerala: boolean;
  }[];
  serverUptimeSec: number;
  timestamp: string;
}

export function AdminCommandCentreView({
  authUser,
  isAdmin,
  platformConfig,
}: {
  authUser: User | null;
  isAdmin: boolean;
  platformConfig: PlatformConfigDoc | null;
}) {
  const [tab, setTab] = useState<'providers' | 'platform' | 'users' | 'competitions' | 'audit'>('providers');
  const [telemetry, setTelemetry] = useState<ProviderTelemetryPayload | null>(null);
  const [users, setUsers] = useState<UserPublicProfile[]>([]);
  const [reports, setReports] = useState<ReportedAccountDoc[]>([]);
  const [allComps, setAllComps] = useState<PrivateCompetitionDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [demoToggle, setDemoToggle] = useState(Boolean(platformConfig?.demoModeEnabled));
  const [announcementTitle, setAnnouncementTitle] = useState(platformConfig?.announcementTitle || '');
  const [announcementBody, setAnnouncementBody] = useState(platformConfig?.announcementBody || '');
  const [savingConfig, setSavingConfig] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setDemoToggle(Boolean(platformConfig?.demoModeEnabled));
    setAnnouncementTitle(platformConfig?.announcementTitle || '');
    setAnnouncementBody(platformConfig?.announcementBody || '');
  }, [platformConfig]);

  const loadAdminData = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [provRes, userRows, reportRows, compRows, logRows] = await Promise.all([
        fetch('/api/admin/providers').then((r) => (r.ok ? r.json() : null)),
        adminListUsers(),
        adminListReports(),
        adminListCompetitions(),
        adminListAuditLogs(),
      ]);
      setTelemetry(provRes);
      setUsers(userRows);
      setReports(reportRows);
      setAllComps(compRows);
      setAuditLogs(logRows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadAdminData();
    }
  }, [isAdmin]);

  if (!isAdmin || !authUser) {
    return (
      <div className="py-10">
        <EmptyState
          icon={<ShieldAlert className="w-6 h-6 text-red-400" />}
          title="Restricted Admin Command Centre"
          description="Role-based access control is enforced at both the application and Firestore rule layers. Sign in with a verified Admin Google account to access platform governance tools."
        />
      </div>
    );
  }

  const handleSavePlatformConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setStatusMsg('');
    try {
      await savePlatformConfig(authUser, {
        demoModeEnabled: demoToggle,
        announcementTitle,
        announcementBody,
      });
      setStatusMsg('Platform configuration updated and recorded in immutable audit logs.');
      const logs = await adminListAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleReportAction = async (
    reportId: string,
    status: ReportedAccountDoc['status'],
  ) => {
    await adminUpdateReportStatus(authUser, reportId, status);
    const [updatedReports, updatedLogs] = await Promise.all([
      adminListReports(),
      adminListAuditLogs(),
    ]);
    setReports(updatedReports);
    setAuditLogs(updatedLogs);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#A3E635] font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Verified Admin Session · {authUser.email}
          </div>
          <h1 className="font-display text-4xl uppercase text-white mt-1">
            Admin Command Centre
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Monitor live football data providers, govern isolated Demo Sandbox mode, manage reports, oversee leagues, and inspect immutable audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdminData()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111519] border border-white/10 hover:border-[#A3E635]/40 text-xs font-semibold text-white cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#A3E635] ${loading ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </button>
      </div>

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['providers', 'API Providers & Coverage'],
            ['platform', 'Demo Mode & Announcements'],
            ['users', `Users (${users.length}) & Reports (${reports.filter((r) => r.status === 'open').length})`],
            ['competitions', `Competitions (${allComps.length})`],
            ['audit', `Audit Logs (${auditLogs.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === key
                ? 'bg-[#A3E635] text-[#07090B]'
                : 'bg-[#111519] border border-white/[0.08] text-[#94A3B8] hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <SkeletonList rows={5} />}

      {/* TAB 1: API Providers & 33-Competition Coverage Matrix */}
      {!loading && tab === 'providers' && telemetry && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {telemetry.providers.map((p) => (
              <div key={p.id} className="surface-card p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">{p.name}</span>
                  <span
                    className={`text-xs font-semibold ${
                      p.connected ? 'text-[#A3E635]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {p.connected ? 'Active' : 'Standby'}
                  </span>
                </div>
                <div className="text-xs text-[#94A3B8]">{p.tier}</div>
                <p className="text-xs text-[#64748B] leading-relaxed">{p.rateLimitNote}</p>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06] text-xs font-mono-tabular">
                  <div>
                    <div className="text-[#64748B]">Requests</div>
                    <div className="text-white font-bold">{p.requestsThisSession}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Cache Hits</div>
                    <div className="text-[#A3E635] font-bold">{p.cacheHits}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-[#A3E635]" />
                Competition Coverage Matrix ({telemetry.coverageMatrix.length})
              </h2>
              <span className="font-mono-tabular text-xs text-[#94A3B8]">
                Cache Entries: {telemetry.cacheEntries}
              </span>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#111519]">
                  <tr className="text-[#64748B] border-b border-white/[0.08]">
                    <th className="py-2 text-left">Competition</th>
                    <th className="py-2 text-left">Region</th>
                    <th className="py-2 text-left">Provider</th>
                    <th className="py-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {telemetry.coverageMatrix.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 text-white font-medium">{row.name}</td>
                      <td className="py-2.5 text-[#94A3B8]">
                        {row.country} ({row.continent})
                      </td>
                      <td className="py-2.5 text-[#94A3B8]">{row.provider}</td>
                      <td className="py-2.5">
                        <CoverageLabel status={row.coverageStatus} compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="surface-card p-5 space-y-3">
            <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#A3E635]" />
              Recent Sync Logs ({telemetry.syncLogs.length})
            </h2>
            {telemetry.syncLogs.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No upstream sync events recorded yet this session.</p>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-64 overflow-y-auto text-xs font-mono-tabular">
                {telemetry.syncLogs.slice(0, 20).map((log) => (
                  <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-white truncate">{log.endpoint}</span>
                    <span className={log.status === 'error' ? 'text-red-400' : 'text-[#A3E635]'}>
                      {log.status.toUpperCase()} · {log.itemCount} items · {log.durationMs}ms
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Isolated Demo Mode & Platform Announcements */}
      {!loading && tab === 'platform' && (
        <form onSubmit={handleSavePlatformConfig} className="surface-card p-6 space-y-5 max-w-2xl">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#A3E635]" />
            <h2 className="font-display text-2xl uppercase text-white">
              Platform Controls & Isolated Demo Sandbox
            </h2>
          </div>

          <label className="flex items-start justify-between gap-4 p-4 rounded-xl bg-[#0D1115] border border-amber-400/25 cursor-pointer">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white">
                Enable Isolated Demo Sandbox Mode
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Default OFF. When enabled, managers can preview clearly labeled DEMO SANDBOX fixtures and test Best XI scoring mechanics. Real private competitions and real leaderboards never ingest Demo Sandbox points.
              </p>
            </div>
            <input
              type="checkbox"
              checked={demoToggle}
              onChange={(e) => setDemoToggle(e.target.checked)}
              className="accent-amber-400 w-5 h-5 mt-1 shrink-0"
            />
          </label>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[#94A3B8]">Global Announcement Headline (leave blank to clear)</span>
              <input
                type="text"
                maxLength={120}
                value={announcementTitle}
                onChange={(e) => setAnnouncementTitle(e.target.value)}
                placeholder="e.g. ISL & Premier League Matchday Scoring Live"
                className="w-full px-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-white focus:border-[#A3E635] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#94A3B8]">Announcement Details</span>
              <textarea
                rows={3}
                maxLength={400}
                value={announcementBody}
                onChange={(e) => setAnnouncementBody(e.target.value)}
                placeholder="Optional platform-wide update displayed on the Manager Dashboard..."
                className="w-full p-3 rounded-lg bg-[#0D1115] border border-white/10 text-white focus:border-[#A3E635] focus:outline-none"
              />
            </label>
          </div>

          {statusMsg && <div className="text-xs text-emerald-400">{statusMsg}</div>}

          <button
            type="submit"
            disabled={savingConfig}
            className="px-5 py-2.5 rounded-xl bg-[#A3E635] text-[#07090B] font-semibold text-xs hover:bg-[#bef264] cursor-pointer"
          >
            {savingConfig ? 'Publishing...' : 'Save Platform Settings'}
          </button>
        </form>
      )}

      {/* TAB 3: Users & Moderation Reports */}
      {!loading && tab === 'users' && (
        <div className="space-y-6">
          <div className="surface-card p-5 space-y-3">
            <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#A3E635]" />
              Registered Managers ({users.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[#64748B] border-b border-white/[0.08]">
                    <th className="py-2 text-left">Manager</th>
                    <th className="py-2 text-left">Username</th>
                    <th className="py-2 text-left">Favourite Club</th>
                    <th className="py-2 text-right">Level</th>
                    <th className="py-2 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {users.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-2.5 text-white font-medium">{u.displayName}</td>
                      <td className="py-2.5 font-mono-tabular text-[#A3E635]">@{u.username}</td>
                      <td className="py-2.5 text-[#94A3B8]">{u.favoriteClub || '—'}</td>
                      <td className="py-2.5 text-right font-mono-tabular text-white">{u.level}</td>
                      <td className="py-2.5 text-right font-mono-tabular text-white">{u.totalPoints}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="surface-card p-5 space-y-3">
            <h2 className="font-display text-2xl uppercase text-white">
              Account Reports Queue ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No user moderation reports submitted.</p>
            ) : (
              <div className="space-y-2.5">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-4 rounded-xl bg-[#0D1115] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-white">
                        Reported @{rep.reportedUsername} ·{' '}
                        <span className="uppercase text-[#A3E635]">{rep.status}</span>
                      </div>
                      <p className="text-xs text-[#94A3B8]">{rep.reason}</p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      {(['reviewed', 'dismissed', 'actioned'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleReportAction(rep.id, st)}
                          className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-[#A3E635] hover:text-[#07090B] text-[11px] font-semibold text-white capitalize cursor-pointer"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Competitions Oversight */}
      {!loading && tab === 'competitions' && (
        <div className="surface-card p-5 space-y-3">
          <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#A3E635]" />
            Platform Fantasy Competitions ({allComps.length})
          </h2>
          {allComps.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No private or public Best XI competitions created yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[#64748B] border-b border-white/[0.08]">
                    <th className="py-2 text-left">Name</th>
                    <th className="py-2 text-left">Host</th>
                    <th className="py-2 text-left">Code</th>
                    <th className="py-2 text-left">Status</th>
                    <th className="py-2 text-right">Members</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {allComps.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 text-white font-medium">{c.name}</td>
                      <td className="py-2.5 text-[#94A3B8]">@{c.ownerUsername}</td>
                      <td className="py-2.5 font-mono-tabular text-[#A3E635]">{c.inviteCode}</td>
                      <td className="py-2.5 uppercase text-[#94A3B8]">{c.status}</td>
                      <td className="py-2.5 text-right font-mono-tabular text-white">
                        {c.memberCount}/{c.maxMembers}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Immutable Admin Audit Logs */}
      {!loading && tab === 'audit' && (
        <div className="surface-card p-5 space-y-3">
          <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#A3E635]" />
            Immutable Admin Audit Ledger ({auditLogs.length})
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No admin audit entries recorded yet.</p>
          ) : (
            <div className="divide-y divide-white/[0.06] text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white">
                      {log.action}{' '}
                      <span className="font-mono-tabular text-[#A3E635]">
                        [{log.targetType}{log.targetId ? `:${log.targetId}` : ''}]
                      </span>
                    </div>
                    {log.details && <div className="text-[#94A3B8] mt-0.5">{log.details}</div>}
                  </div>
                  <div className="text-[#64748B] font-mono-tabular shrink-0">{log.actorEmail}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
