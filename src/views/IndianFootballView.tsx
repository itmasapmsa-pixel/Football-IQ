import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  ExternalLink,
  Flag,
  Flame,
  Info,
  Newspaper,
  Search,
  Trophy,
} from 'lucide-react';
import {
  ClubCrest,
  CoverageLabel,
  EmptyState,
  PlayerAvatar,
  SkeletonList,
} from '../components/SharedUI.tsx';
import type {
  ClubProfile,
  CompetitionInfo,
  MatchItem,
  NewsArticle,
  PlayerProfile,
  StandingRow,
} from '../types/football.ts';

interface IslPayload {
  competition: CompetitionInfo;
  matches: MatchItem[];
  standings: StandingRow[];
  standingsNotice?: string;
  clubs: ClubProfile[];
  players: PlayerProfile[];
  news: NewsArticle[];
}

export function IndianFootballView({
  onOpenCompetition,
  onOpenKeralaCentre,
  onSelectClub,
  onSelectPlayer,
}: {
  onOpenCompetition: (compId: string) => void;
  onOpenKeralaCentre: () => void;
  onSelectClub: (clubId: string) => void;
  onSelectPlayer: (player: PlayerProfile) => void;
}) {
  const [indianComps, setIndianComps] = useState<CompetitionInfo[]>([]);
  const [islData, setIslData] = useState<IslPayload | null>(null);
  const [indianClubs, setIndianClubs] = useState<ClubProfile[]>([]);
  const [indianPlayers, setIndianPlayers] = useState<PlayerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'competitions' | 'isl-live' | 'clubs' | 'players'>('competitions');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      fetch('/api/competitions?scope=indian').then((r) => (r.ok ? r.json() : { competitions: [] })),
      fetch('/api/competitions/in_isl').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/clubs?scope=indian').then((r) => (r.ok ? r.json() : { clubs: [] })),
      fetch('/api/players?scope=indian').then((r) => (r.ok ? r.json() : { players: [] })),
    ])
      .then(([compRes, islRes, clubsRes, playersRes]) => {
        if (!mounted) return;
        setIndianComps(compRes.competitions || []);
        setIslData(islRes);
        setIndianClubs(clubsRes.clubs || []);
        setIndianPlayers(playersRes.players || []);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const iLeague = indianComps.find((c) => c.id === 'in_ileague');
  const ifl = indianComps.find((c) => c.id === 'in_ifl');

  const q = search.trim().toLowerCase();
  const visibleClubs = indianClubs.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.competitionName.toLowerCase().includes(q) ||
      (c.city && c.city.toLowerCase().includes(q)),
  );
  const visiblePlayers = indianPlayers.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.clubName.toLowerCase().includes(q) ||
      p.position.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <div className="surface-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-5 relative overflow-hidden">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs uppercase tracking-[0.22em] text-[#A3E635] font-semibold flex items-center gap-2">
            <Flag className="w-3.5 h-3.5" />
            Complete Indian Football Ecosystem
          </div>
          <h1 className="font-display text-4xl sm:text-5xl uppercase text-white leading-none">
            Indian Football Hub
          </h1>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Dedicated coverage across all 11 official Indian competitions—including live Indian Super League tables and fixtures, strictly separated I-League and Indian Football League (IFL) identities, national cups, and regional pyramids.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenKeralaCentre}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold transition-colors cursor-pointer shrink-0 self-start lg:self-end"
        >
          <Flame className="w-4 h-4" />
          Open Dedicated Kerala Football Centre →
        </button>
      </div>

      {/* Explicit Competition Integrity Notice: I-League vs IFL */}
      {iLeague && ifl && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[iLeague, ifl].map((comp) => (
            <div
              key={comp.id}
              className="surface-card p-5 space-y-2.5 border-white/10"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wider text-[#A3E635] font-semibold">
                  Distinct Competition Identity · {comp.shortName}
                </span>
                <CoverageLabel status={comp.coverageStatus} compact />
              </div>
              <h2 className="font-display text-2xl uppercase text-white">{comp.name}</h2>
              <p className="text-xs text-[#94A3B8] leading-relaxed">{comp.coverageNote}</p>
              <div className="flex items-center justify-between pt-1 text-xs text-[#64748B]">
                <span>{comp.governingBody} · Season {comp.season}</span>
                <button
                  type="button"
                  onClick={() => onOpenCompetition(comp.id)}
                  className="text-[#A3E635] font-semibold hover:underline cursor-pointer"
                >
                  View Details →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['competitions', `All Competitions (${indianComps.length})`],
              ['isl-live', 'ISL Live Table & Fixtures'],
              ['clubs', `Indian Clubs (${indianClubs.length})`],
              ['players', `Indian Players (${indianPlayers.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === key
                  ? 'bg-[#A3E635] text-[#07090B]'
                  : 'bg-[#111519] border border-white/[0.08] text-[#94A3B8] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(activeTab === 'clubs' || activeTab === 'players') && (
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search Indian ${activeTab}...`}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#111519] border border-white/10 text-xs text-white placeholder-[#64748B] focus:border-[#A3E635] focus:outline-none"
            />
          </div>
        )}
      </div>

      {loading ? (
        <SkeletonList rows={6} />
      ) : activeTab === 'competitions' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {indianComps.map((comp) => (
            <button
              key={comp.id}
              type="button"
              onClick={() =>
                comp.id === 'in_slk' ? onOpenKeralaCentre() : onOpenCompetition(comp.id)
              }
              className="surface-card p-5 text-left hover:border-[#A3E635]/40 transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#64748B] uppercase tracking-wider">
                  <span>{comp.type} · {comp.governingBody}</span>
                  <span className="font-mono-tabular">{comp.season}</span>
                </div>
                <h3 className="text-base font-semibold text-white">{comp.name}</h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{comp.coverageNote}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <CoverageLabel status={comp.coverageStatus} compact />
                <span className="text-xs font-semibold text-[#A3E635]">
                  {comp.id === 'in_slk' ? 'Kerala Hub →' : 'Open →'}
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : activeTab === 'isl-live' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 surface-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#A3E635]" />
                  Indian Super League Standings
                </h2>
                <p className="text-xs text-[#94A3B8]">Live table synced from ESPN Indian Super League feed</p>
              </div>
              <CoverageLabel status="live" />
            </div>

            {!islData || islData.standings.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#0D1115] border border-white/[0.08] text-xs text-[#94A3B8] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  {islData?.standingsNotice ||
                    'ISL standings are temporarily unavailable from the upstream feed.'}
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[#64748B] border-b border-white/[0.08]">
                      <th className="py-2 text-left">#</th>
                      <th className="py-2 text-left">Club</th>
                      <th className="py-2 text-right">P</th>
                      <th className="py-2 text-right">W</th>
                      <th className="py-2 text-right">D</th>
                      <th className="py-2 text-right">L</th>
                      <th className="py-2 text-right">GD</th>
                      <th className="py-2 text-right">PTS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {islData.standings.map((row) => (
                      <tr key={row.clubId} className="hover:bg-white/[0.03]">
                        <td className="py-2.5 font-mono-tabular text-[#94A3B8]">{row.rank}</td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            onClick={() => onSelectClub(row.clubId)}
                            className="flex items-center gap-2 text-white hover:text-[#A3E635] font-medium cursor-pointer"
                          >
                            <ClubCrest name={row.clubName} crestUrl={row.crestUrl} size="xs" />
                            <span>{row.clubName}</span>
                          </button>
                        </td>
                        <td className="py-2.5 text-right font-mono-tabular text-[#94A3B8]">{row.played}</td>
                        <td className="py-2.5 text-right font-mono-tabular text-white">{row.won}</td>
                        <td className="py-2.5 text-right font-mono-tabular text-[#94A3B8]">{row.drawn}</td>
                        <td className="py-2.5 text-right font-mono-tabular text-[#94A3B8]">{row.lost}</td>
                        <td className="py-2.5 text-right font-mono-tabular text-white">
                          {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                        </td>
                        <td className="py-2.5 text-right font-mono-tabular font-bold text-[#A3E635]">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="xl:col-span-5 space-y-6">
            <div className="surface-card p-5 space-y-3">
              <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#A3E635]" />
                ISL Matchday Fixtures
              </h2>
              {!islData || islData.matches.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  No active ISL fixtures returned in the current matchday window.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {islData.matches.slice(0, 8).map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-[#0D1115] border border-white/[0.07] space-y-1"
                    >
                      <div className="text-[11px] text-[#64748B] flex justify-between">
                        <span>{m.status === 'live' ? `LIVE ${m.clock || ''}` : m.statusDetail}</span>
                        <span>{m.venue || ''}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-white font-medium truncate max-w-[40%]">
                          {m.homeTeam.shortName}
                        </span>
                        <span className="font-mono-tabular font-bold text-[#A3E635]">
                          {m.homeTeam.score ?? '-'} : {m.awayTeam.score ?? '-'}
                        </span>
                        <span className="text-white font-medium truncate max-w-[40%] text-right">
                          {m.awayTeam.shortName}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {islData && islData.news.length > 0 && (
              <div className="surface-card p-5 space-y-3">
                <h2 className="font-display text-xl uppercase text-white flex items-center gap-2">
                  <Newspaper className="w-4 h-4 text-[#A3E635]" />
                  Indian Football Headlines
                </h2>
                <div className="space-y-2.5">
                  {islData.news.slice(0, 4).map((n) => (
                    <div key={n.id} className="p-3 rounded-xl bg-[#0D1115] border border-white/[0.06] space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold text-white">{n.headline}</div>
                        {n.url && (
                          <a
                            href={n.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#A3E635] shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <p className="text-[11px] text-[#94A3B8] line-clamp-2">{n.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'clubs' ? (
        visibleClubs.length === 0 ? (
          <EmptyState title="No Indian clubs match your search" description="Try clearing the search input." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleClubs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectClub(c.id)}
                className="surface-card p-4 text-left hover:border-[#A3E635]/40 transition-colors cursor-pointer space-y-2.5"
              >
                <div className="flex items-center gap-3">
                  <ClubCrest name={c.name} crestUrl={c.crestUrl} size="md" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{c.name}</div>
                    <div className="text-xs text-[#94A3B8] truncate">{c.competitionName}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-white/[0.06]">
                  <span className="text-[#64748B] truncate max-w-[55%]">{c.stadium || c.city || 'India'}</span>
                  <CoverageLabel status={c.coverageStatus} compact />
                </div>
              </button>
            ))}
          </div>
        )
      ) : visiblePlayers.length === 0 ? (
        <EmptyState title="No Indian players match your search" description="Try clearing the search input." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visiblePlayers.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPlayer(p)}
              className="surface-card p-4 flex items-center justify-between gap-3 hover:border-[#A3E635]/40 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar name={p.name} photoUrl={p.photoUrl} size="md" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{p.name}</div>
                  <div className="text-xs text-[#94A3B8] truncate">
                    {p.clubName} · {p.position}
                  </div>
                  <div className="text-[11px] text-[#64748B] truncate">{p.competitionName}</div>
                </div>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#A3E635] shrink-0">
                £{p.fantasyPrice.toFixed(1)}M
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Transparency Footer */}
      <div className="p-4 rounded-xl bg-[#111519] border border-white/[0.07] flex items-start gap-2.5 text-xs text-[#94A3B8]">
        <Info className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
        <span>
          Data integrity guarantee: Indian Super League pulls live tables, rosters, and matchdays from the connected free feed. Competitions without public free-tier match feeds (such as I-League, Indian Football League, Super League Kerala, Santosh Trophy, Durand Cup, and Kerala Premier League) display verified institutional records and honest coverage indicators without fabricated scores.
        </span>
      </div>
    </div>
  );
}
