import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Flag,
  KeyRound,
  Link2,
  Lock,
  LogIn,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/SharedUI.tsx';
import {
  createPrivateCompetition,
  fetchTeamById,
  findManagerByUsername,
  joinCompetitionByCode,
  linkTeamToCompetition,
  removeFriendship,
  respondToFriendRequest,
  sendFriendRequest,
  submitAccountReport,
  subscribeCompetitionMembers,
  updateCompetitionMemberPoints,
  updateCompetitionStatus,
} from '../lib/firebase.ts';
import {
  DEFAULT_SCORING_RULES,
  type CompetitionMemberDoc,
  type FantasyTeamDoc,
  type FriendRequestDoc,
  type FriendshipDoc,
  type PrivateCompetitionDoc,
  type ScoringCalculationResult,
  type UserPublicProfile,
} from '../types/football.ts';

interface FriendsCompetitionsViewProps {
  initialTab: 'friends' | 'competitions';
  profile: UserPublicProfile | null;
  teams: FantasyTeamDoc[];
  competitions: PrivateCompetitionDoc[];
  incomingRequests: FriendRequestDoc[];
  outgoingRequests: FriendRequestDoc[];
  friends: FriendshipDoc[];
  pendingJoinCode?: string | null;
  onClearPendingJoinCode?: () => void;
  onGoogleSignIn: () => void;
  demoModeEnabled: boolean;
}

export function FriendsCompetitionsView({
  initialTab,
  profile,
  teams,
  competitions,
  incomingRequests,
  outgoingRequests,
  friends,
  pendingJoinCode,
  onClearPendingJoinCode,
  onGoogleSignIn,
  demoModeEnabled,
}: FriendsCompetitionsViewProps) {
  const [tab, setTab] = useState<'friends' | 'competitions'>(initialTab);

  // Friends state
  const [handleSearch, setHandleSearch] = useState('');
  const [searchingHandle, setSearchingHandle] = useState(false);
  const [foundManager, setFoundManager] = useState<UserPublicProfile | null>(null);
  const [friendMsg, setFriendMsg] = useState('');
  const [friendErr, setFriendErr] = useState('');
  const [reportTarget, setReportTarget] = useState<{ uid: string; username: string } | null>(null);
  const [reportReason, setReportReason] = useState('');

  // Competitions state
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [compMsg, setCompMsg] = useState('');
  const [compErr, setCompErr] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [members, setMembers] = useState<CompetitionMemberDoc[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [inspectedTeam, setInspectedTeam] = useState<FantasyTeamDoc | null>(null);
  const [recalculating, setRecalculating] = useState(false);

  // Create Competition Form
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextMonthIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<PrivateCompetitionDoc['type']>('friends_league');
  const [newMaxMembers, setNewMaxMembers] = useState(16);
  const [newStart, setNewStart] = useState(todayIso);
  const [newEnd, setNewEnd] = useState(nextMonthIso);
  const [newDeadline, setNewDeadline] = useState(todayIso);
  const [newIsPrivate, setNewIsPrivate] = useState(true);
  const [selectedAllowedComps, setSelectedAllowedComps] = useState<string[]>([
    'eng_pl',
    'esp_laliga',
    'uefa_cl',
    'in_isl',
    'in_slk',
  ]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (pendingJoinCode) {
      setTab('competitions');
      setJoinCodeInput(pendingJoinCode);
      onClearPendingJoinCode?.();
    }
  }, [pendingJoinCode, onClearPendingJoinCode]);

  useEffect(() => {
    if (!selectedCompId && competitions.length > 0) {
      setSelectedCompId(competitions[0].id);
    }
  }, [competitions, selectedCompId]);

  const activeComp = competitions.find((c) => c.id === selectedCompId) || null;

  useEffect(() => {
    if (!activeComp) {
      setMembers([]);
      return;
    }
    const unsub = subscribeCompetitionMembers(activeComp.id, setMembers);
    return () => unsub();
  }, [activeComp?.id]);

  if (!profile) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<Users className="w-6 h-6 text-[#A3E635]" />}
          title="Sign in to Unlock Friends & Private Best XI Leagues"
          description="Use passwordless Google Sign-In to claim your unique @username, add friends, create private Best XI competitions, and compete on real-time leaderboards."
          action={
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#A3E635] text-[#07090B] font-semibold text-sm hover:bg-[#bef264] cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Continue with Google
            </button>
          }
        />
      </div>
    );
  }

  const handleSearchManager = async (e: React.FormEvent) => {
    e.preventDefault();
    setFriendErr('');
    setFriendMsg('');
    setFoundManager(null);
    if (!handleSearch.trim()) return;
    setSearchingHandle(true);
    try {
      const result = await findManagerByUsername(handleSearch);
      if (!result) setFriendErr(`No manager found with username @${handleSearch.replace(/^@/, '')}.`);
      else setFoundManager(result);
    } catch (err) {
      setFriendErr(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearchingHandle(false);
    }
  };

  const handleSendFriendRequest = async (target: UserPublicProfile) => {
    setFriendErr('');
    setFriendMsg('');
    try {
      await sendFriendRequest(profile, target);
      setFriendMsg(`Friend request sent to @${target.username}.`);
      setFoundManager(null);
      setHandleSearch('');
    } catch (err) {
      setFriendErr(err instanceof Error ? err.message : 'Could not send friend request.');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || reportReason.trim().length < 5) return;
    try {
      await submitAccountReport(profile.uid, reportTarget.uid, reportTarget.username, reportReason);
      setFriendMsg(`Report submitted for @${reportTarget.username}.`);
      setReportTarget(null);
      setReportReason('');
    } catch (err) {
      setFriendErr(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  const handleCreateCompetition = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompErr('');
    setCompMsg('');
    if (newName.trim().length < 3) {
      setCompErr('Competition name must be at least 3 characters.');
      return;
    }
    setCreating(true);
    try {
      const primaryTeam = teams[0];
      const { competitionId, inviteCode } = await createPrivateCompetition(profile, {
        name: newName,
        description: newDesc,
        type: newType,
        allowedCompetitionIds: selectedAllowedComps,
        scoringRules: DEFAULT_SCORING_RULES,
        startDate: newStart,
        endDate: newEnd,
        entryDeadline: newDeadline,
        maxMembers: newMaxMembers,
        isPrivate: newIsPrivate,
        teamId: primaryTeam?.id,
        teamName: primaryTeam?.name,
      });
      setSelectedCompId(competitionId);
      setCompMsg(`Private competition created! Share invite code ${inviteCode} with friends.`);
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
    } catch (err) {
      setCompErr(err instanceof Error ? err.message : 'Could not create competition.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompErr('');
    setCompMsg('');
    setJoining(true);
    try {
      const primaryTeam = teams[0];
      const res = await joinCompetitionByCode(
        profile,
        joinCodeInput,
        primaryTeam ? { id: primaryTeam.id, name: primaryTeam.name } : undefined,
      );
      setSelectedCompId(res.competitionId);
      setCompMsg(`Joined "${res.competitionName}"! Link your Best XI below to enter the leaderboard.`);
      setJoinCodeInput('');
    } catch (err) {
      setCompErr(err instanceof Error ? err.message : 'Could not join competition.');
    } finally {
      setJoining(false);
    }
  };

  const handleCopyInvite = (code: string, asLink: boolean) => {
    const text = asLink ? `${window.location.origin}/?join=${code}` : code;
    void navigator.clipboard?.writeText(text);
    setCopiedCode(asLink ? `link_${code}` : code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleInspectTeam = async (teamId?: string) => {
    if (!teamId) return;
    const docData = await fetchTeamById(teamId);
    setInspectedTeam(docData);
  };

  const handleRecalculateStandings = async () => {
    if (!activeComp || activeComp.ownerUid !== profile.uid) return;
    setRecalculating(true);
    setCompErr('');
    try {
      let updated = 0;
      for (const m of members) {
        if (!m.teamId) continue;
        const team = await fetchTeamById(m.teamId);
        if (!team || !team.players?.length) continue;
        const res = await fetch('/api/scoring/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            players: team.players,
            captainId: team.captainId,
            viceCaptainId: team.viceCaptainId,
            rules: activeComp.scoringRules,
            isDemo: false, // Never mix demo scores into real private competitions
          }),
        });
        if (res.ok) {
          const calc = (await res.json()) as ScoringCalculationResult;
          await updateCompetitionMemberPoints(activeComp.id, m.uid, calc.totalPoints);
          updated += 1;
        }
      }
      setCompMsg(
        updated > 0
          ? `Recalculated live scores for ${updated} linked Best XI squad(s).`
          : 'No members have linked a Best XI squad yet.',
      );
    } catch (err) {
      setCompErr(err instanceof Error ? err.message : 'Score sync failed.');
    } finally {
      setRecalculating(false);
    }
  };

  const toggleAllowedComp = (id: string) => {
    setSelectedAllowedComps((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id],
    );
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#A3E635] font-semibold">
            Multiplayer Best XI Arena
          </div>
          <h1 className="font-display text-4xl uppercase text-white mt-1">
            Friends & Private Competitions
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Your unique handle is{' '}
            <span className="font-mono-tabular text-[#A3E635] font-semibold">@{profile.username}</span>.
            Share it with friends or launch a private Best XI league.
          </p>
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab('competitions')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'competitions'
                ? 'bg-[#A3E635] text-[#07090B]'
                : 'bg-[#111519] border border-white/[0.08] text-[#94A3B8] hover:text-white'
            }`}
          >
            Private Leagues ({competitions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'friends'
                ? 'bg-[#A3E635] text-[#07090B]'
                : 'bg-[#111519] border border-white/[0.08] text-[#94A3B8] hover:text-white'
            }`}
          >
            Friends ({friends.length})
            {incomingRequests.length > 0 && ` · ${incomingRequests.length} new`}
          </button>
        </div>
      </div>

      {/* ─── PRIVATE COMPETITIONS & LEADERBOARDS TAB ─── */}
      {tab === 'competitions' && (
        <div className="space-y-6">
          {/* Join by Invite Code + Create Button */}
          <div className="surface-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <form onSubmit={handleJoinByCode} className="flex flex-1 gap-2 max-w-md">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter Invite Code (e.g. FIQ-7K9M2P)"
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs font-mono-tabular text-white placeholder-[#64748B] focus:border-[#A3E635] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={joining || !joinCodeInput.trim()}
                className="px-4 py-2 rounded-lg bg-white/[0.07] border border-white/15 hover:border-[#A3E635]/40 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer shrink-0"
              >
                {joining ? 'Joining...' : 'Join League'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A3E635] text-[#07090B] hover:bg-[#bef264] text-xs font-semibold cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Create Private Competition
            </button>
          </div>

          {compMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-400/30 text-xs text-emerald-300">
              {compMsg}
            </div>
          )}
          {compErr && (
            <div className="p-3 rounded-xl bg-red-500/12 border border-red-400/30 text-xs text-red-300">
              {compErr}
            </div>
          )}

          {competitions.length === 0 ? (
            <EmptyState
              icon={<Trophy className="w-5 h-5" />}
              title="No private competitions yet"
              description="Create a Friends League, Weekly Battle, or Head-to-Head competition and share your unique invite link."
              action={
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[#A3E635] text-[#07090B] text-xs font-semibold cursor-pointer"
                >
                  Create Your First League
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left Sidebar: My Competitions */}
              <div className="xl:col-span-4 space-y-2.5">
                {competitions.map((comp) => (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => setSelectedCompId(comp.id)}
                    className={`w-full p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                      activeComp?.id === comp.id
                        ? 'bg-[#111519] border-[#A3E635]/50'
                        : 'bg-[#111519]/70 border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white truncate">{comp.name}</span>
                      <span className="font-mono-tabular text-[10px] uppercase text-[#A3E635]">
                        {comp.status}
                      </span>
                    </div>
                    <div className="text-xs text-[#94A3B8] flex items-center justify-between">
                      <span>{comp.type.replace(/_/g, ' ')}</span>
                      <span className="font-mono-tabular">
                        {comp.memberCount}/{comp.maxMembers} managers
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Right: Active Competition Room & Live Leaderboard */}
              {activeComp && (
                <div className="xl:col-span-8 surface-card p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="text-xs uppercase tracking-wider text-[#A3E635] font-semibold">
                        {activeComp.type.replace(/_/g, ' ')} · Host @{activeComp.ownerUsername}
                      </div>
                      <h2 className="font-display text-3xl uppercase text-white mt-0.5">
                        {activeComp.name}
                      </h2>
                      {activeComp.description && (
                        <p className="text-xs text-[#94A3B8] mt-1">{activeComp.description}</p>
                      )}
                      <div className="text-[11px] text-[#64748B] mt-2 font-mono-tabular">
                        {activeComp.startDate} → {activeComp.endDate} · Entry Deadline {activeComp.entryDeadline}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyInvite(activeComp.inviteCode, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D1115] border border-white/10 text-xs font-mono-tabular text-white hover:border-[#A3E635]/40 cursor-pointer"
                      >
                        {copiedCode === activeComp.inviteCode ? (
                          <Check className="w-3.5 h-3.5 text-[#A3E635]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#A3E635]" />
                        )}
                        {activeComp.inviteCode}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyInvite(activeComp.inviteCode, true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A3E635]/12 border border-[#A3E635]/35 text-xs font-semibold text-[#A3E635] hover:bg-[#A3E635]/20 cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        {copiedCode === `link_${activeComp.inviteCode}` ? 'Link Copied' : 'Copy Invite Link'}
                      </button>
                    </div>
                  </div>

                  {/* Link My Best XI Squad */}
                  {teams.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[#0D1115] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-xs text-[#CBD5E1]">
                        Assign your Best XI squad to this leaderboard:
                      </span>
                      <select
                        value={members.find((m) => m.uid === profile.uid)?.teamId || ''}
                        onChange={(e) => {
                          const chosen = teams.find((t) => t.id === e.target.value);
                          if (chosen) {
                            void linkTeamToCompetition(activeComp.id, profile.uid, chosen.id, chosen.name);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#111519] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
                      >
                        <option value="">Select saved Best XI...</option>
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.formation})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Owner Controls */}
                  {activeComp.ownerUid === profile.uid && (
                    <div className="p-3.5 rounded-xl bg-[#0D1115] border border-[#A3E635]/25 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#94A3B8] flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5 text-[#A3E635]" />
                        League Owner Controls
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={recalculating}
                          onClick={handleRecalculateStandings}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A3E635]/15 text-[#A3E635] text-xs font-semibold hover:bg-[#A3E635]/25 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
                          Sync Live Scores
                        </button>
                        {activeComp.status !== 'completed' && (
                          <select
                            value={activeComp.status}
                            onChange={(e) =>
                              void updateCompetitionStatus(
                                activeComp.id,
                                e.target.value as PrivateCompetitionDoc['status'],
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#111519] border border-white/10 text-xs text-white"
                          >
                            <option value="open">Status: Open</option>
                            <option value="locked">Status: Locked</option>
                            <option value="live">Status: Live</option>
                            <option value="completed">Status: Completed</option>
                          </select>
                        )}
                      </div>
                    </div>
                  )}

                  {demoModeEnabled && (
                    <div className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      Real competition standings strictly use real live match data—isolated from Demo Sandbox.
                    </div>
                  )}

                  {/* Real-Time Leaderboard Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[#64748B] border-b border-white/[0.08]">
                          <th className="py-2.5 text-left">Rank</th>
                          <th className="py-2.5 text-left">Manager</th>
                          <th className="py-2.5 text-left">Best XI Squad</th>
                          <th className="py-2.5 text-right">Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {members.map((m, idx) => (
                          <tr key={m.uid} className="hover:bg-white/[0.02]">
                            <td className="py-3 font-mono-tabular font-bold text-[#A3E635]">
                              #{idx + 1}
                            </td>
                            <td className="py-3">
                              <div className="font-semibold text-white">
                                {m.displayName}{' '}
                                {m.role === 'owner' && (
                                  <span className="text-[10px] text-[#A3E635] uppercase ml-1">Host</span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#64748B]">@{m.username}</div>
                            </td>
                            <td className="py-3">
                              {m.teamId ? (
                                <button
                                  type="button"
                                  onClick={() => void handleInspectTeam(m.teamId)}
                                  className="text-emerald-400 hover:underline font-medium cursor-pointer"
                                >
                                  {m.teamName || 'Inspect Squad'} →
                                </button>
                              ) : (
                                <span className="text-[#64748B]">Not linked yet</span>
                              )}
                            </td>
                            <td className="py-3 text-right font-mono-tabular text-base font-bold text-white">
                              {m.totalPoints}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── FRIENDS NETWORK TAB ─── */}
      {tab === 'friends' && (
        <div className="space-y-6">
          {/* Search by Unique Username */}
          <form onSubmit={handleSearchManager} className="surface-card p-5 space-y-3">
            <h2 className="font-display text-2xl uppercase text-white">Find Friends by Username</h2>
            <div className="flex gap-2 max-w-lg">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={handleSearch}
                  onChange={(e) => setHandleSearch(e.target.value)}
                  placeholder="Enter exact @username..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white placeholder-[#64748B] focus:border-[#A3E635] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searchingHandle}
                className="px-4 py-2 rounded-lg bg-[#A3E635] text-[#07090B] text-xs font-semibold hover:bg-[#bef264] cursor-pointer"
              >
                {searchingHandle ? 'Searching...' : 'Search'}
              </button>
            </div>

            {friendMsg && <p className="text-xs text-emerald-400">{friendMsg}</p>}
            {friendErr && <p className="text-xs text-red-400">{friendErr}</p>}

            {foundManager && (
              <div className="p-4 rounded-xl bg-[#0D1115] border border-[#A3E635]/35 flex items-center justify-between gap-3 max-w-lg">
                <div>
                  <div className="text-sm font-semibold text-white">{foundManager.displayName}</div>
                  <div className="text-xs text-[#94A3B8]">
                    @{foundManager.username} · {foundManager.managerTitle} · LV {foundManager.level}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSendFriendRequest(foundManager)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A3E635] text-[#07090B] text-xs font-semibold cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Friend
                </button>
              </div>
            )}
          </form>

          {/* Incoming Requests */}
          {incomingRequests.length > 0 && (
            <div className="surface-card p-5 space-y-3">
              <h2 className="font-display text-2xl uppercase text-white">
                Incoming Friend Requests ({incomingRequests.length})
              </h2>
              <div className="space-y-2.5">
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-xl bg-[#0D1115] border border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{req.fromDisplayName}</div>
                      <div className="text-xs text-[#94A3B8]">@{req.fromUsername}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void respondToFriendRequest(req, profile, true)}
                        className="px-3 py-1.5 rounded-lg bg-[#A3E635] text-[#07090B] text-xs font-semibold cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondToFriendRequest(req, profile, false)}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Friends List */}
          <div className="surface-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl uppercase text-white">
                Your Football Network ({friends.length})
              </h2>
              {outgoingRequests.length > 0 && (
                <span className="text-xs text-[#94A3B8]">
                  {outgoingRequests.length} pending outgoing
                </span>
              )}
            </div>

            {friends.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No friends connected yet. Search a friend’s @username above to invite them into your Best XI battles.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {friends.map((f) => {
                  const isA = f.userA === profile.uid;
                  const otherUid = isA ? f.userB : f.userA;
                  const otherName = isA ? f.userBName : f.userAName;
                  const otherUsername = isA ? f.userBUsername : f.userAUsername;
                  return (
                    <div
                      key={f.id}
                      className="p-4 rounded-xl bg-[#0D1115] border border-white/[0.08] flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">{otherName}</div>
                        <div className="text-xs text-[#94A3B8]">@{otherUsername}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReportTarget({ uid: otherUid, username: otherUsername })}
                          className="p-1.5 rounded-lg hover:bg-white/10 text-[#64748B] hover:text-amber-300 cursor-pointer"
                          title="Report account"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeFriendship(f.pairId)}
                          className="p-1.5 rounded-lg hover:bg-red-500/15 text-[#64748B] hover:text-red-400 cursor-pointer"
                          title="Remove friend"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Private Competition Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateCompetition}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0D1115] border border-white/15 rounded-2xl p-6 space-y-4 max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl uppercase text-white">
                Create Private Best XI Competition
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-[#94A3B8]">Competition Name</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={80}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Kochi Derby Friends Cup"
                  className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white focus:border-[#A3E635] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[#94A3B8]">Description (Optional)</span>
                <input
                  type="text"
                  maxLength={240}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Weekly bragging rights for ISL + Premier League matchdays"
                  className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white focus:border-[#A3E635] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[#94A3B8]">Format</span>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as PrivateCompetitionDoc['type'])}
                    className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white"
                  >
                    <option value="friends_league">Friends League</option>
                    <option value="weekly_battle">Weekly Battle</option>
                    <option value="monthly_championship">Monthly Championship</option>
                    <option value="season_championship">Season Championship</option>
                    <option value="head_to_head">Head-to-Head</option>
                    <option value="custom">Custom</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[#94A3B8]">Max Managers (2–50)</span>
                  <input
                    type="number"
                    min={2}
                    max={50}
                    value={newMaxMembers}
                    onChange={(e) => setNewMaxMembers(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white font-mono-tabular"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="block space-y-1">
                  <span className="text-[#94A3B8]">Start Date</span>
                  <input
                    type="date"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#111519] border border-white/10 text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#94A3B8]">End Date</span>
                  <input
                    type="date"
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#111519] border border-white/10 text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#94A3B8]">Entry Deadline</span>
                  <input
                    type="date"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#111519] border border-white/10 text-white"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-[#94A3B8] block">Allowed Real Competitions</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ['eng_pl', 'Premier League'],
                    ['esp_laliga', 'La Liga'],
                    ['uefa_cl', 'Champions League'],
                    ['in_isl', 'ISL'],
                    ['in_slk', 'Super League Kerala'],
                    ['usa_mls', 'MLS'],
                    ['sau_spl', 'Saudi Pro League'],
                  ].map(([id, label]) => {
                    const active = selectedAllowedComps.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleAllowedComp(id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                          active
                            ? 'bg-[#A3E635]/15 border-[#A3E635]/50 text-[#A3E635]'
                            : 'bg-[#111519] border-white/10 text-[#94A3B8]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center justify-between pt-1">
                <span className="text-[#CBD5E1]">Private invite-only league</span>
                <input
                  type="checkbox"
                  checked={newIsPrivate}
                  onChange={(e) => setNewIsPrivate(e.target.checked)}
                  className="accent-[#A3E635] w-4 h-4"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-lg bg-white/[0.06] text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-lg bg-[#A3E635] text-[#07090B] text-xs font-semibold hover:bg-[#bef264] cursor-pointer"
              >
                {creating ? 'Creating...' : 'Create Competition'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inspect Member Squad Modal */}
      {inspectedTeam && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectedTeam(null)}
        >
          <div
            className="w-full max-w-md bg-[#0D1115] border border-white/15 rounded-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl uppercase text-white">{inspectedTeam.name}</h3>
                <p className="text-xs text-[#94A3B8]">
                  @{inspectedTeam.ownerUsername} · {inspectedTeam.formation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedTeam(null)}
                className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {inspectedTeam.players.map((p) => (
                <div
                  key={p.playerId}
                  className="px-3 py-2 rounded-lg bg-[#111519] border border-white/[0.06] flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono-tabular text-[#64748B] mr-2">{p.slotLabel}</span>
                    <span className="text-white font-medium">{p.playerName}</span>
                    <span className="text-[#64748B] ml-1.5">({p.clubName})</span>
                  </div>
                  <span className="font-mono-tabular text-[#A3E635] font-bold">
                    {p.playerId === inspectedTeam.captainId
                      ? 'C (2×)'
                      : p.playerId === inspectedTeam.viceCaptainId
                        ? 'VC'
                        : p.position}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Report Account Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReportTarget(null)}
        >
          <form
            onSubmit={handleSubmitReport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0D1115] border border-white/15 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl uppercase text-white flex items-center gap-2">
                <Shield className="w-5 h-5 text-amber-400" />
                Report @{reportTarget.username}
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              required
              minLength={5}
              maxLength={300}
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the issue for Admin moderation review..."
              className="w-full p-3 rounded-lg bg-[#111519] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 rounded-lg bg-white/[0.06] text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-amber-400 text-[#07090B] text-xs font-semibold cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
