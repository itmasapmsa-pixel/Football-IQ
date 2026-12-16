import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Calendar,
  Download,
  Globe2,
  MapPin,
  Search,
  Shield,
  Trophy,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import type {
  ClubProfile,
  CompetitionInfo,
  CoverageStatus,
  MatchItem,
  PlayerProfile,
} from '../types/football.ts';

// ─── Coverage Status (Zero-Pill Clean Text + Semantic Dot) ────────────────────
const COVERAGE_META: Record<
  CoverageStatus,
  { label: string; colorClass: string; dotClass: string }
> = {
  live: { label: 'Live data available', colorClass: 'text-[#A3E635]', dotClass: 'bg-[#A3E635]' },
  available: { label: 'Data available', colorClass: 'text-emerald-400', dotClass: 'bg-emerald-400' },
  historical: { label: 'Historical data only', colorClass: 'text-amber-300', dotClass: 'bg-amber-400' },
  limited: { label: 'Limited coverage', colorClass: 'text-slate-300', dotClass: 'bg-slate-400' },
  unsupported: { label: 'Not supported by current live feed', colorClass: 'text-slate-400', dotClass: 'bg-slate-500' },
};

export function CoverageLabel({
  status,
  compact = false,
}: {
  status: CoverageStatus;
  compact?: boolean;
}) {
  const meta = COVERAGE_META[status] || COVERAGE_META.limited;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.colorClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`} />
      <span>{compact && status === 'unsupported' ? 'Not supported' : meta.label}</span>
    </span>
  );
}

// ─── Club Crest with Authentic Shield Fallback ────────────────────────────────
export function ClubCrest({
  name,
  crestUrl,
  size = 'md',
}: {
  name: string;
  crestUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const sizeClass =
    size === 'xs'
      ? 'w-5 h-5 text-[9px]'
      : size === 'sm'
        ? 'w-8 h-8 text-[10px]'
        : size === 'lg'
          ? 'w-14 h-14 text-base'
          : 'w-10 h-10 text-xs';

  const initials = name
    .split(/\s+/)
    .filter((w) => !['fc', 'sc', 'cf', 'ac', 'the'].includes(w.toLowerCase()))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || name.slice(0, 2).toUpperCase();

  if (crestUrl && !failed) {
    return (
      <img
        src={crestUrl}
        alt={`${name} crest`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} object-contain shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-lg bg-[#182026] border border-white/10 flex items-center justify-center font-display font-bold tracking-wider text-[#A3E635] shrink-0`}
      aria-label={name}
    >
      {initials}
    </div>
  );
}

// ─── Player Avatar with Monogram Fallback ─────────────────────────────────────
export function PlayerAvatar({
  name,
  photoUrl,
  position,
  size = 'md',
}: {
  name: string;
  photoUrl?: string;
  position?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9 text-xs'
      : size === 'lg'
        ? 'w-16 h-16 text-lg'
        : 'w-11 h-11 text-sm';

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-white/15 bg-[#182026] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-[#182329] to-[#0D1115] border border-white/15 flex flex-col items-center justify-center font-display font-bold text-white shrink-0`}
    >
      <span>{initials}</span>
      {position && size === 'lg' && (
        <span className="text-[10px] font-mono-tabular text-[#A3E635] leading-none">{position}</span>
      )}
    </div>
  );
}

// ─── Loading Skeletons & Empty States ─────────────────────────────────────────
export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-16 rounded-xl bg-[#111519] border border-white/5 animate-pulse"
        />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="surface-card p-8 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-[#94A3B8]">
        {icon || <Shield className="w-5 h-5" />}
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <p className="text-sm text-[#94A3B8] leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

// ─── PWA Install Button & Offline Banner ──────────────────────────────────────
export function PWAInstallButton() {
  const { canInstall, promptInstall } = usePWAInstall();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A3E635]/12 border border-[#A3E635]/35 text-[#A3E635] hover:bg-[#A3E635]/20 text-xs font-semibold transition-colors cursor-pointer"
      title="Install FOOTBALL IQ as an app"
    >
      <Download className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">Install App</span>
    </button>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-amber-500/95 text-[#07090B] text-xs font-semibold flex items-center gap-2 shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — showing cached football data</span>
    </div>
  );
}

// ─── Universal Command Centre Search Modal (Cmd+K / Ctrl+K) ───────────────────
interface SearchResults {
  players: PlayerProfile[];
  clubs: ClubProfile[];
  competitions: CompetitionInfo[];
  countries: string[];
  matches: MatchItem[];
}

export function CommandSearchModal({
  open,
  onClose,
  onSelectCompetition,
  onSelectClub,
  onSelectPlayer,
  onOpenLiveMatch,
}: {
  open: boolean;
  onClose: () => void;
  onSelectCompetition: (compId: string) => void;
  onSelectClub: (clubId: string) => void;
  onSelectPlayer: (player: PlayerProfile) => void;
  onOpenLiveMatch: (match: MatchItem) => void;
}) {
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('fiq_recent_searches');
      return saved ? (JSON.parse(saved) as string[]) : ['Messi', 'Kerala Blasters', 'Super League Kerala', 'ISL'];
    } catch {
      return ['Messi', 'Kerala Blasters', 'Super League Kerala', 'ISL'];
    }
  });
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = queryText.trim();
    if (!trimmed) {
      setResults(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as SearchResults;
          setResults(data);
        }
      } catch {
        // Ignore aborts
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [queryText, open]);

  const recordRecent = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...recent.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem('fiq_recent_searches', JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 pt-[10vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#0D1115] border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-5 h-5 text-[#A3E635] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search players, clubs, leagues, Kerala teams, or live matches..."
            className="w-full bg-transparent text-white placeholder-[#64748B] text-sm focus:outline-none"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-[#94A3B8] cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {!queryText.trim() && (
            <div className="space-y-3">
              <div className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold">
                Quick & Recent Searches
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setQueryText(item)}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 hover:border-[#A3E635]/40 text-xs text-white transition-colors cursor-pointer"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && <SkeletonList rows={3} />}

          {results && !loading && (
            <>
              {results.players.length === 0 &&
                results.clubs.length === 0 &&
                results.competitions.length === 0 &&
                results.matches.length === 0 && (
                  <p className="text-sm text-[#94A3B8] text-center py-8">
                    No matching players, clubs, leagues, or fixtures found for &ldquo;{queryText}&rdquo;.
                  </p>
                )}

              {results.players.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold flex items-center gap-1.5">
                    <UserIcon className="w-3.5 h-3.5" /> Players ({results.players.length})
                  </div>
                  <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#111519]">
                    {results.players.slice(0, 6).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          recordRecent(p.name);
                          onSelectPlayer(p);
                          onClose();
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/[0.04] text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar name={p.name} photoUrl={p.photoUrl} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate">{p.name}</div>
                            <div className="text-xs text-[#94A3B8] truncate">
                              {p.clubName} · {p.position} · {p.nationality}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs text-[#A3E635] shrink-0">
                          £{p.fantasyPrice.toFixed(1)}M
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.clubs.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" /> Clubs ({results.clubs.length})
                  </div>
                  <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#111519]">
                    {results.clubs.slice(0, 6).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          recordRecent(c.name);
                          onSelectClub(c.id);
                          onClose();
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/[0.04] text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ClubCrest name={c.name} crestUrl={c.crestUrl} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate">{c.name}</div>
                            <div className="text-xs text-[#94A3B8] truncate">
                              {c.competitionName} · {c.country}
                            </div>
                          </div>
                        </div>
                        <CoverageLabel status={c.coverageStatus} compact />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.competitions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" /> Competitions ({results.competitions.length})
                  </div>
                  <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#111519]">
                    {results.competitions.slice(0, 6).map((comp) => (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => {
                          recordRecent(comp.name);
                          onSelectCompetition(comp.id);
                          onClose();
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/[0.04] text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{comp.name}</div>
                          <div className="text-xs text-[#94A3B8] truncate">
                            {comp.country} · {comp.continent} · {comp.season}
                          </div>
                        </div>
                        <CoverageLabel status={comp.coverageStatus} compact />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.matches.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Matches ({results.matches.length})
                  </div>
                  <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#111519]">
                    {results.matches.slice(0, 4).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onOpenLiveMatch(m);
                          onClose();
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/[0.04] text-left transition-colors cursor-pointer"
                      >
                        <div className="text-sm text-white">
                          {m.homeTeam.shortName}{' '}
                          <span className="font-mono-tabular text-[#A3E635] mx-1">
                            {m.homeTeam.score ?? '-'} : {m.awayTeam.score ?? '-'}
                          </span>{' '}
                          {m.awayTeam.shortName}
                        </div>
                        <span className="text-xs text-[#94A3B8]">{m.competitionName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Player Profile Drawer ────────────────────────────────────────────────────
export function PlayerDetailDrawer({
  player,
  onClose,
  onCompare,
  onAskAnalyst,
}: {
  player: PlayerProfile | null;
  onClose: () => void;
  onCompare?: (player: PlayerProfile) => void;
  onAskAnalyst?: (prompt: string, context: string) => void;
}) {
  if (!player) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#0D1115] border-l border-white/10 h-full overflow-y-auto p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <PlayerAvatar
              name={player.name}
              photoUrl={player.photoUrl}
              position={player.position}
              size="lg"
            />
            <div>
              <h2 className="font-display text-3xl uppercase leading-none text-white">
                {player.name}
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1">
                {player.clubName} · {player.detailedPosition || player.position}
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">
                {player.nationality}
                {player.shirtNumber ? ` · #${player.shirtNumber}` : ''}
                {player.age ? ` · Age ${player.age}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[#111519] border border-white/[0.08]">
            <div className="text-[11px] uppercase tracking-wider text-[#64748B]">Fantasy Price</div>
            <div className="font-mono-tabular text-xl font-bold text-[#A3E635] mt-1">
              £{player.fantasyPrice.toFixed(1)}M
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#111519] border border-white/[0.08]">
            <div className="text-[11px] uppercase tracking-wider text-[#64748B]">Position</div>
            <div className="font-display text-2xl text-white mt-0.5">{player.position}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#111519] border border-white/[0.08]">
            <div className="text-[11px] uppercase tracking-wider text-[#64748B]">Competition</div>
            <div className="text-xs font-medium text-white mt-1.5 line-clamp-2">
              {player.competitionName}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs uppercase tracking-wider text-[#94A3B8] font-semibold">
            Season & Performance Status
          </h3>
          {player.statsVerified &&
          (player.appearances !== undefined ||
            player.goals !== undefined ||
            player.assists !== undefined) ? (
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[#111519] border border-white/[0.08]">
                <div className="text-xs text-[#64748B]">Apps</div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {player.appearances ?? '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#111519] border border-white/[0.08]">
                <div className="text-xs text-[#64748B]">Goals</div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {player.goals ?? '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#111519] border border-white/[0.08]">
                <div className="text-xs text-[#64748B]">Assists</div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {player.assists ?? '—'}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-[#111519] border border-white/[0.08] text-xs text-[#94A3B8] leading-relaxed">
              {player.statsNotice ||
                'Verified squad profile. Granular season totals are displayed only when returned by the active live data provider—never fabricated.'}
            </div>
          )}
        </div>

        {player.careerHistory && player.careerHistory.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs uppercase tracking-wider text-[#94A3B8] font-semibold">
              Career Pathway
            </h3>
            <div className="text-sm text-white/90 leading-relaxed">
              {player.careerHistory.join('  →  ')}
            </div>
          </div>
        )}

        <div className="text-xs text-[#64748B]">
          Data source: <span className="text-[#94A3B8]">{player.provider}</span>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2">
          {onCompare && (
            <button
              type="button"
              onClick={() => onCompare(player)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 hover:border-[#A3E635]/40 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4 text-[#A3E635]" />
              Compare Player
            </button>
          )}
          {onAskAnalyst && (
            <button
              type="button"
              onClick={() => {
                onAskAnalyst(
                  `Provide a concise tactical and Best XI fantasy scouting report on ${player.name} (${player.clubName}, ${player.position}).`,
                  `Player: ${player.name}, Club: ${player.clubName}, Position: ${player.position}, Nationality: ${player.nationality}, Competition: ${player.competitionName}, Price: £${player.fantasyPrice}M`,
                );
                onClose();
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A3E635] text-[#07090B] hover:bg-[#bef264] text-sm font-semibold transition-colors cursor-pointer"
            >
              Ask AI Analyst
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Club Profile Drawer ──────────────────────────────────────────────────────
export function ClubDetailDrawer({
  clubId,
  onClose,
  onSelectPlayer,
}: {
  clubId: string | null;
  onClose: () => void;
  onSelectPlayer: (p: PlayerProfile) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{
    club: ClubProfile;
    players: PlayerProfile[];
    matches: MatchItem[];
  } | null>(null);

  useEffect(() => {
    if (!clubId) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/clubs/${encodeURIComponent(clubId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.club) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [clubId]);

  if (!clubId) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#0D1115] border-l border-white/10 h-full overflow-y-auto p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-[#64748B] font-semibold">
            Club Dossier
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading && <SkeletonList rows={5} />}

        {!loading && data && (
          <>
            <div className="flex items-center gap-4">
              <ClubCrest name={data.club.name} crestUrl={data.club.crestUrl} size="lg" />
              <div className="min-w-0">
                <h2 className="font-display text-3xl uppercase text-white leading-none">
                  {data.club.name}
                </h2>
                <p className="text-sm text-[#94A3B8] mt-1">
                  {data.club.competitionName} · {data.club.country}
                </p>
                <div className="mt-1.5">
                  <CoverageLabel status={data.club.coverageStatus} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {data.club.stadium && (
                <div className="p-3 rounded-xl bg-[#111519] border border-white/[0.08]">
                  <div className="text-[#64748B] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> Stadium
                  </div>
                  <div className="text-white font-medium mt-1">{data.club.stadium}</div>
                </div>
              )}
              {data.club.founded && (
                <div className="p-3 rounded-xl bg-[#111519] border border-white/[0.08]">
                  <div className="text-[#64748B] flex items-center gap-1">
                    <Globe2 className="w-3.5 h-3.5" /> Founded
                  </div>
                  <div className="font-mono-tabular text-white font-medium mt-1">
                    {data.club.founded}
                  </div>
                </div>
              )}
              {data.club.leaguePosition !== undefined && (
                <div className="p-3 rounded-xl bg-[#111519] border border-white/[0.08]">
                  <div className="text-[#64748B]">League Standing</div>
                  <div className="font-mono-tabular text-lg font-bold text-[#A3E635] mt-0.5">
                    #{data.club.leaguePosition} · {data.club.points ?? 0} pts
                  </div>
                </div>
              )}
              {data.club.played !== undefined && (
                <div className="p-3 rounded-xl bg-[#111519] border border-white/[0.08]">
                  <div className="text-[#64748B]">Record (W-D-L)</div>
                  <div className="font-mono-tabular text-base font-bold text-white mt-0.5">
                    {data.club.won ?? 0}-{data.club.drawn ?? 0}-{data.club.lost ?? 0}
                  </div>
                </div>
              )}
            </div>

            {data.club.historySummary && (
              <p className="text-sm text-[#94A3B8] leading-relaxed">{data.club.historySummary}</p>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs uppercase tracking-wider text-[#94A3B8] font-semibold">
                  Available Squad ({data.players.length})
                </h3>
              </div>
              {data.players.length === 0 ? (
                <p className="text-xs text-[#64748B] p-4 rounded-xl bg-[#111519] border border-white/[0.06]">
                  Live roster feed not yet published for this club on the current provider tier.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#111519]">
                  {data.players.slice(0, 25).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPlayer(p)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-white/[0.04] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar name={p.name} photoUrl={p.photoUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{p.name}</div>
                          <div className="text-xs text-[#94A3B8]">
                            {p.position} · {p.nationality}
                            {p.shirtNumber ? ` · #${p.shirtNumber}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs text-[#A3E635]">
                        £{p.fantasyPrice.toFixed(1)}M
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {data.matches.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-wider text-[#94A3B8] font-semibold">
                  Recent & Upcoming Fixtures
                </h3>
                <div className="space-y-2">
                  {data.matches.slice(0, 6).map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-[#111519] border border-white/[0.08] flex items-center justify-between text-xs"
                    >
                      <span className="text-white font-medium truncate max-w-[38%]">
                        {m.homeTeam.shortName}
                      </span>
                      <span className="font-mono-tabular text-[#A3E635] font-bold">
                        {m.homeTeam.score ?? '-'} : {m.awayTeam.score ?? '-'}
                      </span>
                      <span className="text-white font-medium truncate max-w-[38%] text-right">
                        {m.awayTeam.shortName}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
