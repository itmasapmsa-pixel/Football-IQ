import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Flame,
  Globe2,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Radio,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import {
  ClubDetailDrawer,
  CommandSearchModal,
  OfflineIndicator,
  PWAInstallButton,
  PlayerDetailDrawer,
} from './components/SharedUI.tsx';
import {
  auth,
  checkIsAdmin,
  ensureManagerProfile,
  markNotificationRead,
  signInWithGoogle,
  signOutManager,
  subscribeFriendRequests,
  subscribeFriendships,
  subscribeNotifications,
  subscribePlatformConfig,
  subscribeUserCompetitions,
  subscribeUserFantasyTeams,
  updateManagerProfile,
  updatePrivatePreferences,
} from './lib/firebase.ts';
import { AIAnalystView } from './views/AIAnalystView.tsx';
import { AdminCommandCentreView } from './views/AdminCommandCentreView.tsx';
import { BestXIStudioView } from './views/BestXIStudioView.tsx';
import { ClubsPlayersView } from './views/ClubsPlayersView.tsx';
import { DashboardView } from './views/DashboardView.tsx';
import { FriendsCompetitionsView } from './views/FriendsCompetitionsView.tsx';
import { GlobalFootballView } from './views/GlobalFootballView.tsx';
import { IndianFootballView } from './views/IndianFootballView.tsx';
import { KeralaFootballView } from './views/KeralaFootballView.tsx';
import { LiveMatchCentreView } from './views/LiveMatchCentreView.tsx';
import type {
  FantasyTeamDoc,
  FriendRequestDoc,
  FriendshipDoc,
  MatchItem,
  NavView,
  NotificationDoc,
  PlatformConfigDoc,
  PlayerProfile,
  PrivateCompetitionDoc,
  UserPrivateAccount,
  UserPublicProfile,
} from './types/football.ts';

interface NavItemConfig {
  id: NavView;
  label: string;
  group: 'Command' | 'Football' | 'Multiplayer';
  icon: React.ReactNode;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'Command', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'live', label: 'Live Scores', group: 'Football', icon: <Radio className="w-4 h-4" /> },
  { id: 'global', label: 'Global Leagues', group: 'Football', icon: <Globe2 className="w-4 h-4" /> },
  { id: 'indian', label: 'Indian Football', group: 'Football', icon: <Flag className="w-4 h-4" /> },
  { id: 'kerala', label: 'Kerala Football', group: 'Football', icon: <Flame className="w-4 h-4" /> },
  { id: 'clubs', label: 'Clubs', group: 'Football', icon: <Building2 className="w-4 h-4" /> },
  { id: 'players', label: 'Players', group: 'Football', icon: <UserCheck className="w-4 h-4" /> },
  { id: 'best-xi', label: 'Best XI Studio', group: 'Multiplayer', icon: <Shield className="w-4 h-4" /> },
  { id: 'competitions', label: 'Private Leagues', group: 'Multiplayer', icon: <Trophy className="w-4 h-4" /> },
  { id: 'friends', label: 'Friends', group: 'Multiplayer', icon: <Users className="w-4 h-4" /> },
  { id: 'analyst', label: 'AI Analyst', group: 'Multiplayer', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'admin', label: 'Admin Command', group: 'Command', icon: <ShieldCheck className="w-4 h-4" />, adminOnly: true },
];

const MOBILE_TABS: { id: NavView; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Home', icon: <LayoutDashboard className="w-5 h-5" /> },
  { id: 'live', label: 'Live', icon: <Radio className="w-5 h-5" /> },
  { id: 'kerala', label: 'Kerala', icon: <Flame className="w-5 h-5" /> },
  { id: 'best-xi', label: 'Best XI', icon: <Shield className="w-5 h-5" /> },
  { id: 'competitions', label: 'Leagues', icon: <Trophy className="w-5 h-5" /> },
];

function FootballIQApp() {
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Auth & Firestore Live State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [privateAccount, setPrivateAccount] = useState<UserPrivateAccount | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authToast, setAuthToast] = useState('');

  const [teams, setTeams] = useState<FantasyTeamDoc[]>([]);
  const [competitions, setCompetitions] = useState<PrivateCompetitionDoc[]>([]);
  const [incomingReqs, setIncomingReqs] = useState<FriendRequestDoc[]>([]);
  const [outgoingReqs, setOutgoingReqs] = useState<FriendRequestDoc[]>([]);
  const [friends, setFriends] = useState<FriendshipDoc[]>([]);
  const [notifications, setNotifications] = useState<NotificationDoc[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfigDoc | null>(null);

  // Contextual Deep-Links & Drawers
  const [pendingCompId, setPendingCompId] = useState<string | null>(null);
  const [pendingMatch, setPendingMatch] = useState<MatchItem | null>(null);
  const [pendingJoinCode, setPendingJoinCode] = useState<string | null>(null);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerProfile | null>(null);
  const [queuedAnalyst, setQueuedAnalyst] = useState<{ prompt: string; context: string } | null>(null);

  // Detect shareable ?join=CODE link on initial load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const join = params.get('join');
    if (join) {
      setPendingJoinCode(join.toUpperCase());
      setActiveView('competitions');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Keyboard shortcut Cmd+K / Ctrl+K for Universal Command Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Global platform config subscription (Demo Mode + Announcements)
  useEffect(() => {
    return subscribePlatformConfig(setPlatformConfig);
  }, []);

  // Firebase Authentication & Profile Lifecycle
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setProfile(null);
        setPrivateAccount(null);
        setIsAdmin(false);
        setTeams([]);
        setCompetitions([]);
        setIncomingReqs([]);
        setOutgoingReqs([]);
        setFriends([]);
        setNotifications([]);
        return;
      }

      try {
        const [{ publicProfile, privateAccount: priv }, adminFlag] = await Promise.all([
          ensureManagerProfile(user),
          checkIsAdmin(user),
        ]);
        setProfile(publicProfile);
        setPrivateAccount(priv);
        setIsAdmin(adminFlag);
      } catch (err) {
        console.error('Manager bootstrap failed:', err);
        setAuthToast('Signed in, but could not load your manager profile. Please refresh.');
      }
    });
    return () => unsub();
  }, []);

  // Authenticated User Real-Time Firestore Subscriptions
  useEffect(() => {
    if (!authUser) return;
    const unsubTeams = subscribeUserFantasyTeams(authUser.uid, setTeams);
    const unsubComps = subscribeUserCompetitions(authUser.uid, setCompetitions);
    const unsubReqs = subscribeFriendRequests(authUser.uid, (inc, out) => {
      setIncomingReqs(inc);
      setOutgoingReqs(out);
    });
    const unsubFriends = subscribeFriendships(authUser.uid, setFriends);
    const unsubNotifs = subscribeNotifications(authUser.uid, setNotifications);
    return () => {
      unsubTeams();
      unsubComps();
      unsubReqs();
      unsubFriends();
      unsubNotifs();
    };
  }, [authUser?.uid]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthToast('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthToast('Google Sign-In could not complete. Please allow popups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutManager();
    if (activeView === 'admin') setActiveView('dashboard');
  };

  const handleUpdateProfile = async (updates: {
    displayName?: string;
    managerTitle?: string;
    favoriteClub?: string;
    favoriteLeague?: string;
    newUsername?: string;
    notificationsEnabled?: boolean;
  }) => {
    if (!authUser || !profile) return;
    const nextPublic = await updateManagerProfile(authUser, profile, updates);
    setProfile(nextPublic);
    if (updates.notificationsEnabled !== undefined) {
      await updatePrivatePreferences(authUser.uid, {
        notificationsEnabled: updates.notificationsEnabled,
      });
      setPrivateAccount((prev) =>
        prev ? { ...prev, notificationsEnabled: updates.notificationsEnabled! } : prev,
      );
    }
  };

  const handleNavigate = (view: NavView, compId?: string) => {
    if (compId) setPendingCompId(compId);
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAskAnalyst = (prompt: string, context: string) => {
    setQueuedAnalyst({ prompt, context });
    setActiveView('analyst');
    setMobileMenuOpen(false);
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const currentTitle = visibleNavItems.find((i) => i.id === activeView)?.label || 'FOOTBALL IQ';
  const demoModeEnabled = Boolean(platformConfig?.demoModeEnabled);

  return (
    <div className="min-h-screen bg-[#07090B] text-white flex">
      {/* ─── Desktop Collapsible Sidebar ─── */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-white/[0.08] bg-[#0B0F13] sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.08]">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          >
            <img
              src="/src/assets/images/football_iq_emblem_1797406062720.jpg"
              alt="FOOTBALL IQ Emblem"
              className="w-8 h-8 rounded-lg object-cover border border-[#A3E635]/40 shrink-0"
            />
            {!sidebarCollapsed && (
              <div className="text-left leading-none">
                <div className="font-display text-xl uppercase tracking-wider text-white">
                  FOOTBALL <span className="text-[#A3E635]">IQ</span>
                </div>
                <div className="text-[9px] uppercase tracking-[0.18em] text-[#64748B] mt-0.5">
                  Global Best XI
                </div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="p-1.5 rounded-lg hover:bg-white/[0.06] text-[#64748B] hover:text-white cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
          {(['Command', 'Football', 'Multiplayer'] as const).map((group) => {
            const items = visibleNavItems.filter((i) => i.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="space-y-1">
                {!sidebarCollapsed && (
                  <div className="px-3 pb-1 text-[10px] uppercase tracking-[0.18em] text-[#64748B] font-semibold">
                    {group}
                  </div>
                )}
                {items.map((item) => {
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#A3E635]/14 text-[#A3E635]'
                          : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.04]'
                      } ${sidebarCollapsed ? 'justify-center' : ''}`}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      {!sidebarCollapsed && item.id === 'friends' && incomingReqs.length > 0 && (
                        <span className="ml-auto font-mono-tabular text-[10px] text-[#A3E635]">
                          {incomingReqs.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Account Footer */}
        <div className="p-3 border-t border-white/[0.08]">
          {profile ? (
            <div className={`flex items-center gap-2.5 ${sidebarCollapsed ? 'justify-center' : ''}`}>
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#182329] text-[#A3E635] font-display text-sm flex items-center justify-center shrink-0">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              {!sidebarCollapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-white truncate">{profile.displayName}</div>
                    <div className="text-[11px] text-[#64748B] truncate">@{profile.username}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
                    title="Sign out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleSignIn}
              className="w-full py-2 px-3 rounded-xl bg-[#A3E635] text-[#07090B] font-semibold text-xs hover:bg-[#bef264] flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              {!sidebarCollapsed && <span>Google Sign In</span>}
            </button>
          )}
        </div>
      </aside>

      {/* ─── Main Workspace Column ─── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 3-Zone Top Header Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#07090B]/90 backdrop-blur-md border-b border-white/[0.08] px-4 lg:px-7 flex items-center justify-between gap-3">
          {/* Zone 1: Mobile Menu + Page Context */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-[#111519] border border-white/10 text-white cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="lg:hidden font-display text-xl uppercase tracking-wider text-white">
                FOOTBALL <span className="text-[#A3E635]">IQ</span>
              </span>
              <span className="hidden lg:inline text-sm font-semibold text-white truncate">
                {currentTitle}
              </span>
              {demoModeEnabled && (
                <span className="text-[11px] font-mono-tabular font-semibold text-amber-300 hidden sm:inline">
                  · DEMO SANDBOX
                </span>
              )}
            </div>
          </div>

          {/* Zone 2: Universal Search Command Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#111519] border border-white/10 hover:border-[#A3E635]/40 text-xs text-[#94A3B8] w-44 sm:w-72 md:w-80 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-[#A3E635] shrink-0" />
              <span className="truncate">Search players, clubs, Kerala...</span>
            </span>
            <kbd className="hidden sm:inline font-mono-tabular text-[10px] text-[#64748B] px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10">
              ⌘K
            </kbd>
          </button>

          {/* Zone 3: PWA Install + Auth Quick Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {profile ? (
              <button
                type="button"
                onClick={() => handleNavigate('dashboard')}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#111519] border border-white/10 text-xs font-medium text-white cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-[#A3E635]" />
                <span className="hidden sm:inline">@{profile.username}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A3E635] text-[#07090B] text-xs font-semibold hover:bg-[#bef264] cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}
          </div>
        </header>

        {authToast && (
          <div className="mx-4 lg:mx-7 mt-4 p-3 rounded-xl bg-amber-500/12 border border-amber-400/30 text-xs text-amber-200 flex items-center justify-between">
            <span>{authToast}</span>
            <button
              type="button"
              onClick={() => setAuthToast('')}
              className="text-amber-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-7 pt-6 pb-24 lg:pb-10">
          {activeView === 'dashboard' && (
            <DashboardView
              profile={profile}
              privateAccount={privateAccount}
              isAdmin={isAdmin}
              signingIn={signingIn}
              onGoogleSignIn={handleGoogleSignIn}
              onUpdateProfile={handleUpdateProfile}
              teams={teams}
              competitions={competitions}
              notifications={notifications}
              onMarkNotificationRead={(id) => void markNotificationRead(id)}
              platformConfig={platformConfig}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'global' && (
            <GlobalFootballView
              initialCompetitionId={pendingCompId}
              onClearInitial={() => setPendingCompId(null)}
              onSelectClub={(id) => setSelectedClubId(id)}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
            />
          )}

          {activeView === 'indian' && (
            <IndianFootballView
              onOpenCompetition={(compId) => handleNavigate('global', compId)}
              onOpenKeralaCentre={() => handleNavigate('kerala')}
              onSelectClub={(id) => setSelectedClubId(id)}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
            />
          )}

          {activeView === 'kerala' && (
            <KeralaFootballView
              onSelectClub={(id) => setSelectedClubId(id)}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
              onAskAnalyst={handleAskAnalyst}
            />
          )}

          {activeView === 'live' && (
            <LiveMatchCentreView
              demoModeEnabled={demoModeEnabled}
              initialMatch={pendingMatch}
              onClearInitialMatch={() => setPendingMatch(null)}
            />
          )}

          {(activeView === 'clubs' || activeView === 'players') && (
            <ClubsPlayersView
              mode={activeView}
              onSelectClub={(id) => setSelectedClubId(id)}
              onSelectPlayer={(p) => setSelectedPlayer(p)}
            />
          )}

          {activeView === 'best-xi' && (
            <BestXIStudioView
              profile={profile}
              teams={teams}
              competitions={competitions}
              demoModeEnabled={demoModeEnabled}
              onGoogleSignIn={handleGoogleSignIn}
              onAskAnalyst={handleAskAnalyst}
            />
          )}

          {(activeView === 'friends' || activeView === 'competitions') && (
            <FriendsCompetitionsView
              initialTab={activeView}
              profile={profile}
              teams={teams}
              competitions={competitions}
              incomingRequests={incomingReqs}
              outgoingRequests={outgoingReqs}
              friends={friends}
              pendingJoinCode={pendingJoinCode}
              onClearPendingJoinCode={() => setPendingJoinCode(null)}
              onGoogleSignIn={handleGoogleSignIn}
              demoModeEnabled={demoModeEnabled}
            />
          )}

          {activeView === 'analyst' && (
            <AIAnalystView
              queuedRequest={queuedAnalyst}
              onClearQueued={() => setQueuedAnalyst(null)}
            />
          )}

          {activeView === 'admin' && (
            <AdminCommandCentreView
              authUser={authUser}
              isAdmin={isAdmin}
              platformConfig={platformConfig}
            />
          )}
        </main>
      </div>

      {/* ─── Mobile Slide-Out Navigation Drawer ─── */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/75 backdrop-blur-sm flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 bg-[#0B0F13] border-r border-white/10 h-full flex flex-col p-4 space-y-4 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <img
                  src="/src/assets/images/football_iq_emblem_1797406062720.jpg"
                  alt="FOOTBALL IQ"
                  className="w-8 h-8 rounded-lg object-cover border border-[#A3E635]/40"
                />
                <span className="font-display text-xl uppercase text-white">
                  FOOTBALL <span className="text-[#A3E635]">IQ</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1 flex-1">
              {visibleNavItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold ${
                    activeView === item.id
                      ? 'bg-[#A3E635]/15 text-[#A3E635]'
                      : 'text-[#CBD5E1] hover:bg-white/[0.04]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            {profile && (
              <button
                type="button"
                onClick={() => {
                  void handleSignOut();
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2.5 rounded-xl bg-white/[0.05] text-xs font-semibold text-[#94A3B8] flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Sign Out (@{profile.username})
              </button>
            )}
          </div>
        </div>
      )}

      {/* ─── Mobile Bottom Thumb-Zone Navigation Bar ─── */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0B0F13]/95 backdrop-blur-md border-t border-white/[0.08] px-1 py-1.5 grid grid-cols-5">
        {MOBILE_TABS.map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-lg transition-colors ${
                active ? 'text-[#A3E635]' : 'text-[#94A3B8]'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] font-semibold">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ─── Global Overlays: Command Search, Entity Drawers, Offline Banner ─── */}
      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectCompetition={(compId) =>
          compId === 'in_slk' ? handleNavigate('kerala') : handleNavigate('global', compId)
        }
        onSelectClub={(clubId) => setSelectedClubId(clubId)}
        onSelectPlayer={(player) => setSelectedPlayer(player)}
        onOpenLiveMatch={(match) => {
          setPendingMatch(match);
          handleNavigate('live');
        }}
      />

      <PlayerDetailDrawer
        player={selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
        onAskAnalyst={handleAskAnalyst}
      />

      <ClubDetailDrawer
        clubId={selectedClubId}
        onClose={() => setSelectedClubId(null)}
        onSelectPlayer={(p) => {
          setSelectedClubId(null);
          setSelectedPlayer(p);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FootballIQApp />
    </ErrorBoundary>
  );
}
