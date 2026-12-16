import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  Calendar,
  ChevronRight,
  Compass,
  Edit3,
  Flag,
  Flame,
  LogIn,
  Megaphone,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ClubCrest,
  CoverageLabel,
  EmptyState,
  SkeletonList,
} from '../components/SharedUI.tsx';
import type {
  CompetitionInfo,
  FantasyTeamDoc,
  MatchItem,
  NavView,
  NotificationDoc,
  PlatformConfigDoc,
  PrivateCompetitionDoc,
  UserPrivateAccount,
  UserPublicProfile,
} from '../types/football.ts';

interface DashboardViewProps {
  profile: UserPublicProfile | null;
  privateAccount: UserPrivateAccount | null;
  isAdmin: boolean;
  signingIn: boolean;
  onGoogleSignIn: () => void;
  onUpdateProfile: (updates: {
    displayName?: string;
    managerTitle?: string;
    favoriteClub?: string;
    favoriteLeague?: string;
    newUsername?: string;
    notificationsEnabled?: boolean;
  }) => Promise<void>;
  teams: FantasyTeamDoc[];
  competitions: PrivateCompetitionDoc[];
  notifications: NotificationDoc[];
  onMarkNotificationRead: (id: string) => void;
  platformConfig: PlatformConfigDoc | null;
  onNavigate: (view: NavView, compId?: string) => void;
}

export function DashboardView({
  profile,
  privateAccount,
  isAdmin,
  signingIn,
  onGoogleSignIn,
  onUpdateProfile,
  teams,
  competitions,
  notifications,
  onMarkNotificationRead,
  platformConfig,
  onNavigate,
}: DashboardViewProps) {
  const [liveMatches, setLiveMatches] = useState<MatchItem[]>([]);
  const [globalComps, setGlobalComps] = useState<CompetitionInfo[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [displayNameInput, setDisplayNameInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [favClubInput, setFavClubInput] = useState('');
  const [favLeagueInput, setFavLeagueInput] = useState('');
  const [notifEnabled, setNotifEnabled] = useState(true);

  useEffect(() => {
    if (profile) {
      setDisplayNameInput(profile.displayName);
      setUsernameInput(profile.username);
      setTitleInput(profile.managerTitle);
      setFavClubInput(profile.favoriteClub || '');
      setFavLeagueInput(profile.favoriteLeague || '');
    }
    if (privateAccount) {
      setNotifEnabled(privateAccount.notificationsEnabled);
    }
  }, [profile, privateAccount]);

  useEffect(() => {
    let mounted = true;
    setLoadingFeed(true);
    Promise.all([
      fetch('/api/matches').then((r) => (r.ok ? r.json() : { matches: [] })),
      fetch('/api/competitions').then((r) => (r.ok ? r.json() : { competitions: [] })),
    ])
      .then(([mRes, cRes]) => {
        if (!mounted) return;
        setLiveMatches(Array.isArray(mRes.matches) ? mRes.matches : []);
        setGlobalComps(Array.isArray(cRes.competitions) ? cRes.competitions : []);
      })
      .finally(() => {
        if (mounted) setLoadingFeed(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const primaryTeam = teams[0] || null;
  const unreadNotifs = notifications.filter((n) => !n.read);

  // Coverage distribution chart from real registry data (never fabricated stats)
  const continentCounts = ['Europe', 'Asia', 'South America', 'North America', 'Africa', 'Oceania'].map(
    (cont) => ({
      name: cont === 'South America' ? 'S. America' : cont === 'North America' ? 'N. America' : cont,
      competitions: globalComps.filter((c) => c.continent === cont).length,
      live: globalComps.filter((c) => c.continent === cont && c.coverageStatus === 'live').length,
    }),
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      await onUpdateProfile({
        displayName: displayNameInput,
        newUsername: usernameInput,
        managerTitle: titleInput,
        favoriteClub: favClubInput,
        favoriteLeague: favLeagueInput,
        notificationsEnabled: notifEnabled,
      });
      setEditOpen(false);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update manager profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Platform Announcement Banner */}
      {platformConfig?.announcementTitle && (
        <div className="rounded-xl bg-[#A3E635]/10 border border-[#A3E635]/30 px-4 py-3 flex items-start gap-3">
          <Megaphone className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white">{platformConfig.announcementTitle}</div>
            {platformConfig.announcementBody && (
              <p className="text-xs text-[#CBD5E1] mt-0.5">{platformConfig.announcementBody}</p>
            )}
          </div>
        </div>
      )}

      {/* Isolated Demo Mode Sandbox Banner */}
      {platformConfig?.demoModeEnabled && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="text-xs text-amber-200">
            <span className="font-semibold text-amber-300 uppercase tracking-wider mr-2">
              DEMO SANDBOX ENABLED
            </span>
            Admin Demo Mode is active for testing. Demo fixtures and sandbox points remain strictly isolated from real competitions.
          </div>
        </div>
      )}

      {/* Hero Stadium Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-white/10 min-h-[260px] sm:min-h-[300px] flex items-end">
        <img
          src="/src/assets/images/hero_stadium_night_1797406063243.jpg"
          alt="FOOTBALL IQ Floodlit Stadium"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090B] via-[#07090B]/75 to-[#07090B]/30" />
        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A3E635]">
              Global Football Intelligence & Friends Best XI
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase tracking-tight leading-[0.94] text-white">
              Build Your XI. Challenge Your Friends. Rule The League.
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1] max-w-xl leading-relaxed">
              Live global football feeds, complete Indian & Kerala football coverage, tactical Best XI squad building, and real-time private leagues with friends.
            </p>
          </div>

          {/* Manager Identity / Passwordless Google Sign-In CTA */}
          <div className="w-full lg:w-auto lg:min-w-[300px] bg-[#0D1115]/90 backdrop-blur-md border border-white/12 rounded-xl p-4 space-y-3">
            {profile ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border border-[#A3E635]/40 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#182329] border border-[#A3E635]/40 flex items-center justify-center font-display text-lg text-[#A3E635] shrink-0">
                        {profile.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {profile.displayName}
                      </div>
                      <div className="text-xs text-[#94A3B8] truncate">
                        @{profile.username} · {profile.managerTitle}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/10 text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
                    title="Edit Manager Profile"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/[0.08] text-center">
                  <div>
                    <div className="font-mono-tabular text-base font-bold text-[#A3E635]">
                      LV {profile.level}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Rank</div>
                  </div>
                  <div>
                    <div className="font-mono-tabular text-base font-bold text-white">
                      {profile.totalPoints}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Points</div>
                  </div>
                  <div>
                    <div className="font-mono-tabular text-base font-bold text-emerald-400">
                      {profile.trophiesCount}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Trophies</div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                  <span className="truncate">{profile.favoriteClub || 'Set favourite club'}</span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="text-[#A3E635] font-semibold hover:underline cursor-pointer shrink-0"
                    >
                      Admin Command →
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="text-sm font-semibold text-white">Manager Command Access</div>
                  <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                    Sign in with Google—no passwords needed—to save Best XI squads, add friends, and join private leagues.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={onGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A3E635] text-[#07090B] font-semibold text-sm hover:bg-[#bef264] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {signingIn ? 'Connecting Google...' : 'Continue with Google'}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4-Card KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-4">
          <div className="text-xs text-[#94A3B8] font-medium">Tracked Competitions</div>
          <div className="font-mono-tabular text-2xl font-bold text-white mt-1.5">
            {globalComps.length || 33}
          </div>
          <div className="text-xs text-[#A3E635] mt-1">
            {globalComps.filter((c) => c.coverageStatus === 'live').length || 20} live API feeds
          </div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-[#94A3B8] font-medium">Indian & Kerala Ecosystem</div>
          <div className="font-mono-tabular text-2xl font-bold text-white mt-1.5">
            {globalComps.filter((c) => c.isIndian).length || 11}
          </div>
          <div className="text-xs text-emerald-400 mt-1">ISL · I-League · IFL · SLK</div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-[#94A3B8] font-medium">Saved Best XI Squads</div>
          <div className="font-mono-tabular text-2xl font-bold text-white mt-1.5">
            {teams.length}
          </div>
          <div className="text-xs text-[#94A3B8] mt-1">
            {primaryTeam ? `${primaryTeam.formation} · ${primaryTeam.players.length}/11` : 'Build your first XI'}
          </div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-[#94A3B8] font-medium">Private Friend Leagues</div>
          <div className="font-mono-tabular text-2xl font-bold text-white mt-1.5">
            {competitions.length}
          </div>
          <div className="text-xs text-[#94A3B8] mt-1">
            {competitions.filter((c) => c.status === 'open' || c.status === 'live').length} active battles
          </div>
        </div>
      </section>

      {/* Quick Navigation Tiles */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            view: 'best-xi' as NavView,
            title: 'Best XI Pitch Studio',
            desc: 'Pick 11 players, set Captain 2× & score real matchdays.',
            icon: <Shield className="w-5 h-5 text-[#A3E635]" />,
          },
          {
            view: 'kerala' as NavView,
            title: 'Kerala Football Centre',
            desc: 'Super League Kerala 6 franchises, Kerala Blasters & heritage.',
            icon: <Flame className="w-5 h-5 text-emerald-400" />,
          },
          {
            view: 'indian' as NavView,
            title: 'Indian Football Hub',
            desc: 'ISL live tables, separate I-League & IFL, cups & state tiers.',
            icon: <Flag className="w-5 h-5 text-amber-300" />,
          },
          {
            view: 'analyst' as NavView,
            title: 'AI Football Analyst',
            desc: 'Evidence-grounded tactical reviews & captaincy comparisons.',
            icon: <Sparkles className="w-5 h-5 text-sky-400" />,
          },
        ].map((item) => (
          <button
            key={item.view}
            type="button"
            onClick={() => onNavigate(item.view)}
            className="surface-card p-4 text-left hover:border-[#A3E635]/40 transition-colors group cursor-pointer flex items-start justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
                {item.icon}
              </div>
              <div className="text-sm font-semibold text-white group-hover:text-[#A3E635] transition-colors">
                {item.title}
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">{item.desc}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#A3E635] shrink-0 mt-1" />
          </button>
        ))}
      </section>

      {/* Main Bento Grid: Live Fixtures + My Best XI & Competitions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Live & Recent Global Fixtures */}
        <section className="xl:col-span-7 surface-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl uppercase tracking-tight text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#A3E635]" />
                Matchday Pulse
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Live and scheduled fixtures across connected free-tier providers
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('live')}
              className="text-xs font-semibold text-[#A3E635] hover:underline cursor-pointer"
            >
              Open Match Centre →
            </button>
          </div>

          {loadingFeed ? (
            <SkeletonList rows={4} />
          ) : liveMatches.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-5 h-5" />}
              title="No active fixtures in the current live window"
              description="Matches appear automatically as soon as connected leagues kick off or publish fixtures."
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('global')}
                  className="px-4 py-2 rounded-lg bg-white/[0.06] border border-white/10 text-xs font-semibold text-white hover:border-[#A3E635]/40 cursor-pointer"
                >
                  Browse Global Competitions
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {liveMatches.slice(0, 6).map((m) => (
                <div
                  key={m.id}
                  onClick={() => onNavigate('live')}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] px-2 -mx-2 rounded-lg cursor-pointer transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[11px] text-[#64748B] flex items-center gap-2">
                      <span className="truncate">{m.competitionName}</span>
                      <span>·</span>
                      <span
                        className={
                          m.status === 'live'
                            ? 'text-[#A3E635] font-semibold'
                            : 'text-[#94A3B8]'
                        }
                      >
                        {m.status === 'live' ? `LIVE ${m.clock || ''}` : m.statusDetail}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <ClubCrest name={m.homeTeam.name} crestUrl={m.homeTeam.crestUrl} size="xs" />
                        <span className="text-white font-medium truncate">{m.homeTeam.shortName}</span>
                      </div>
                      <span className="font-mono-tabular font-bold text-[#A3E635] px-2 shrink-0">
                        {m.homeTeam.score ?? '-'} : {m.awayTeam.score ?? '-'}
                      </span>
                      <div className="flex items-center gap-2 min-w-0 justify-end">
                        <span className="text-white font-medium truncate text-right">
                          {m.awayTeam.shortName}
                        </span>
                        <ClubCrest name={m.awayTeam.name} crestUrl={m.awayTeam.crestUrl} size="xs" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Best XI Snapshot + Coverage Chart + Notifications */}
        <div className="xl:col-span-5 space-y-6">
          {/* Best XI Preview */}
          <section className="surface-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl uppercase text-white">My Best XI</h2>
              <button
                type="button"
                onClick={() => onNavigate('best-xi')}
                className="text-xs font-semibold text-[#A3E635] hover:underline cursor-pointer"
              >
                {primaryTeam ? 'Open Studio →' : 'Create XI →'}
              </button>
            </div>
            {primaryTeam ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span className="text-white font-semibold text-sm">{primaryTeam.name}</span>
                  <span className="font-mono-tabular">
                    {primaryTeam.formation} · £{(primaryTeam.budgetUsed ?? 0).toFixed(1)}M
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {primaryTeam.players.slice(0, 6).map((p) => (
                    <div
                      key={p.playerId}
                      className="px-2.5 py-2 rounded-lg bg-[#0D1115] border border-white/[0.06] flex items-center justify-between text-xs"
                    >
                      <span className="text-white truncate">{p.playerName}</span>
                      <span className="font-mono-tabular text-[10px] text-[#A3E635] shrink-0 ml-1">
                        {p.playerId === primaryTeam.captainId
                          ? 'C'
                          : p.playerId === primaryTeam.viceCaptainId
                            ? 'VC'
                            : p.position}
                      </span>
                    </div>
                  ))}
                </div>
                {primaryTeam.players.length > 6 && (
                  <div className="text-[11px] text-[#64748B]">
                    +{primaryTeam.players.length - 6} more starting players · Score status:{' '}
                    <span className="text-[#94A3B8] uppercase">{primaryTeam.scoreStatus}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Select 11 real players from global, ISL, or Kerala squads, assign a Captain (2×) and Vice-Captain, and compete against friends.
              </p>
            )}
          </section>

          {/* Global Data Coverage Visualization */}
          <section className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl uppercase text-white">
                  Global Feed Coverage
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Verified competitions & live feeds by region
                </p>
              </div>
              <Compass className="w-4 h-4 text-[#A3E635]" />
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={continentCounts} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0D1115',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                  />
                  <Bar dataKey="competitions" name="Tracked" fill="#233038" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="live" name="Live API" fill="#A3E635" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Notifications & Achievements */}
          <section className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl uppercase text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#A3E635]" />
                Manager Inbox
              </h2>
              {unreadNotifs.length > 0 && (
                <span className="font-mono-tabular text-xs text-[#A3E635]">
                  {unreadNotifs.length} unread
                </span>
              )}
            </div>
            {notifications.length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-[#94A3B8]">
                  No new alerts. Friend requests, private league invites, and scoring updates appear here in real time.
                </p>
                {profile?.achievements && profile.achievements.length > 0 && (
                  <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2 text-xs text-emerald-400">
                    <Award className="w-4 h-4 shrink-0" />
                    <span>Achievements: {profile.achievements.join(' · ')}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {notifications.slice(0, 6).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onMarkNotificationRead(n.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      n.read
                        ? 'bg-[#0D1115] border-white/[0.05] text-[#94A3B8]'
                        : 'bg-[#A3E635]/8 border-[#A3E635]/30 text-white'
                    }`}
                  >
                    <div className="text-xs font-semibold">{n.title}</div>
                    <div className="text-xs text-[#94A3B8] mt-0.5">{n.body}</div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Active Private Competitions Strip */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#A3E635]" />
              Your Private Leagues & Battles
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Create private competitions, share invite codes, and climb live leaderboards
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('competitions')}
            className="text-xs font-semibold text-[#A3E635] hover:underline cursor-pointer"
          >
            Manage Leagues →
          </button>
        </div>
        {competitions.length === 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0D1115] border border-white/[0.06]">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-[#A3E635] shrink-0" />
              <div className="text-xs text-[#94A3B8]">
                {profile
                  ? 'You have not joined a private Best XI competition yet. Create one or enter a friend’s FIQ invite code.'
                  : 'Sign in with Google to create private Best XI leagues and challenge friends.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('competitions')}
              className="px-4 py-2 rounded-lg bg-[#A3E635] text-[#07090B] text-xs font-semibold hover:bg-[#bef264] cursor-pointer shrink-0"
            >
              Start a Friends League
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {competitions.slice(0, 3).map((comp) => (
              <button
                key={comp.id}
                type="button"
                onClick={() => onNavigate('competitions')}
                className="p-4 rounded-xl bg-[#0D1115] border border-white/[0.08] hover:border-[#A3E635]/40 text-left transition-colors cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white truncate">{comp.name}</span>
                  <span className="font-mono-tabular text-[11px] uppercase text-[#A3E635]">
                    {comp.status}
                  </span>
                </div>
                <div className="text-xs text-[#94A3B8]">
                  Code <span className="font-mono-tabular text-white">{comp.inviteCode}</span> ·{' '}
                  {comp.memberCount}/{comp.maxMembers} managers
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Featured Global & Indian Competitions Row */}
      {globalComps.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl uppercase text-white">Featured Competitions</h2>
            <button
              type="button"
              onClick={() => onNavigate('global')}
              className="text-xs font-semibold text-[#A3E635] hover:underline cursor-pointer"
            >
              All {globalComps.length} Competitions →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {globalComps
              .filter((c) => ['in_isl', 'in_slk', 'eng_pl', 'uefa_cl'].includes(c.id))
              .map((comp) => (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() =>
                    comp.id === 'in_slk'
                      ? onNavigate('kerala')
                      : onNavigate('global', comp.id)
                  }
                  className="surface-card p-4 text-left hover:border-[#A3E635]/40 transition-colors cursor-pointer space-y-2"
                >
                  <div className="text-sm font-semibold text-white">{comp.name}</div>
                  <div className="text-xs text-[#94A3B8]">
                    {comp.country} · {comp.season}
                  </div>
                  <CoverageLabel status={comp.coverageStatus} compact />
                </button>
              ))}
          </div>
        </section>
      )}

      {/* Manager Profile Editor Modal */}
      {editOpen && profile && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0D1115] border border-white/15 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl uppercase text-white">Manager Profile</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {profileError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {profileError}
              </div>
            )}

            <div className="space-y-3 text-sm">
              <label className="block space-y-1">
                <span className="text-xs text-[#94A3B8]">Display Name</span>
                <input
                  type="text"
                  required
                  maxLength={64}
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white focus:border-[#A3E635] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#94A3B8]">Unique Username (lowercase letters, numbers, _)</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white font-mono-tabular focus:border-[#A3E635] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#94A3B8]">Manager Identity Title</span>
                <input
                  type="text"
                  required
                  maxLength={48}
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white focus:border-[#A3E635] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-[#94A3B8]">Favourite Club</span>
                  <input
                    type="text"
                    maxLength={64}
                    value={favClubInput}
                    onChange={(e) => setFavClubInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white focus:border-[#A3E635] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#94A3B8]">Favourite League</span>
                  <input
                    type="text"
                    maxLength={64}
                    value={favLeagueInput}
                    onChange={(e) => setFavLeagueInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-white focus:border-[#A3E635] focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#CBD5E1]">Enable in-app match & league notifications</span>
                <input
                  type="checkbox"
                  checked={notifEnabled}
                  onChange={(e) => setNotifEnabled(e.target.checked)}
                  className="accent-[#A3E635] w-4 h-4"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-lg bg-white/[0.06] text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 rounded-lg bg-[#A3E635] text-[#07090B] text-xs font-semibold hover:bg-[#bef264] disabled:opacity-60 cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
