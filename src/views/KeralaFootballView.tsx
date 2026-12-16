import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Flame,
  History,
  Info,
  MapPin,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Users,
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

interface KeralaPayload {
  slkCompetition: CompetitionInfo;
  competitions: CompetitionInfo[];
  slkClubs: ClubProfile[];
  keralaClubs: ClubProfile[];
  players: PlayerProfile[];
  keralaBlastersMatches: MatchItem[];
  islStandings: StandingRow[];
  news: NewsArticle[];
  heritage: { year: string; title: string; summary: string }[];
  lastUpdated: string;
}

export function KeralaFootballView({
  onSelectClub,
  onSelectPlayer,
  onAskAnalyst,
}: {
  onSelectClub: (clubId: string) => void;
  onSelectPlayer: (player: PlayerProfile) => void;
  onAskAnalyst: (prompt: string, context: string) => void;
}) {
  const [data, setData] = useState<KeralaPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'slk' | 'clubs' | 'players' | 'heritage'>('slk');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetch('/api/kerala')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (mounted) setData(json);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const keralaBlastersStanding = useMemo(() => {
    if (!data) return null;
    return (
      data.islStandings.find((row) => row.clubName.toLowerCase().includes('kerala')) || null
    );
  }, [data]);

  const q = search.trim().toLowerCase();
  const filteredClubs = useMemo(() => {
    if (!data) return [];
    return data.keralaClubs.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.city && c.city.toLowerCase().includes(q)) ||
        c.competitionName.toLowerCase().includes(q),
    );
  }, [data, q]);

  const filteredPlayers = useMemo(() => {
    if (!data) return [];
    return data.players.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.clubName.toLowerCase().includes(q) ||
        p.position.toLowerCase().includes(q),
    );
  }, [data, q]);

  if (loading || !data) {
    return (
      <div className="space-y-6 pb-8">
        <div className="h-56 rounded-2xl bg-[#111519] animate-pulse" />
        <SkeletonList rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Atmospheric Kerala Football Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-white/10 min-h-[250px] sm:min-h-[290px] flex items-end">
        <img
          src="/src/assets/images/kerala_football_banner_1797406062204.jpg"
          alt="Kerala Football Centre Stadium at Twilight"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090B] via-[#07090B]/70 to-[#07090B]/25" />
        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs uppercase tracking-[0.22em] text-[#A3E635] font-semibold flex items-center gap-2">
              <Flame className="w-3.5 h-3.5" />
              Dedicated Regional Football Destination
            </div>
            <h1 className="font-display text-4xl sm:text-6xl uppercase tracking-tight leading-[0.92] text-white">
              Kerala Football Centre
            </h1>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Home of Super League Kerala (SLK) and all 6 official franchises, Kerala Blasters FC live ISL matchdays, Gokulam Kerala FC, Kerala Premier League, and seven decades of Santosh Trophy glory.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {keralaBlastersStanding && (
              <div className="px-4 py-3 rounded-xl bg-[#0D1115]/90 border border-white/12 text-xs">
                <div className="text-[#94A3B8]">Kerala Blasters · ISL Live</div>
                <div className="font-mono-tabular text-lg font-bold text-[#A3E635] mt-0.5">
                  #{keralaBlastersStanding.rank} · {keralaBlastersStanding.points} pts
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                onAskAnalyst(
                  'Give a concise overview of Kerala football’s tactical identity across Kerala Blasters in the ISL and the 6 Super League Kerala franchises.',
                  'Super League Kerala franchises: Calicut FC, Forca Kochi FC, Kannur Warriors FC, Malappuram FC, Thiruvananthapuram Kombans FC, Thrissur Magic FC. Top Kerala clubs: Kerala Blasters FC (ISL), Gokulam Kerala FC (I-League), Kerala Police FC.',
                )
              }
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#A3E635] text-[#07090B] font-semibold text-xs hover:bg-[#bef264] transition-colors cursor-pointer self-end"
            >
              <Sparkles className="w-4 h-4" />
              Scout Kerala with AI
            </button>
          </div>
        </div>
      </section>

      {/* Navigation Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['slk', `Super League Kerala (${data.slkClubs.length})`],
              ['clubs', `All Kerala Clubs (${data.keralaClubs.length})`],
              ['players', `Kerala Players (${data.players.length})`],
              ['heritage', 'Football Heritage'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === key
                  ? 'bg-[#A3E635] text-[#07090B]'
                  : 'bg-[#111519] border border-white/[0.08] text-[#94A3B8] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(tab === 'clubs' || tab === 'players') && (
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search Kerala ${tab}...`}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#111519] border border-white/10 text-xs text-white placeholder-[#64748B] focus:border-[#A3E635] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* TAB 1: Super League Kerala (SLK) + Kerala Blasters Live ISL Pulse */}
      {tab === 'slk' && (
        <div className="space-y-6">
          <div className="surface-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs uppercase tracking-wider text-[#A3E635] font-semibold">
                  {data.slkCompetition.governingBody} · Season {data.slkCompetition.season}
                </div>
                <h2 className="font-display text-3xl uppercase text-white mt-0.5">
                  Super League Kerala (SLK) — Official 6 Franchises
                </h2>
              </div>
              <CoverageLabel status={data.slkCompetition.coverageStatus} />
            </div>

            <div className="p-3.5 rounded-xl bg-[#0D1115] border border-white/[0.08] flex items-start gap-2.5 text-xs text-[#CBD5E1]">
              <Info className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
              <span>{data.slkCompetition.coverageNote}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {data.slkClubs.map((club) => (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => onSelectClub(club.id)}
                  className="p-5 rounded-xl bg-[#0D1115] border border-white/[0.08] hover:border-[#A3E635]/45 text-left transition-colors cursor-pointer space-y-3"
                >
                  <div className="flex items-center gap-3.5">
                    <ClubCrest name={club.name} crestUrl={club.crestUrl} size="md" />
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-white truncate">{club.name}</div>
                      <div className="text-xs text-[#A3E635] font-medium">
                        {club.city}, Kerala · Est. {club.founded || 2024}
                      </div>
                    </div>
                  </div>
                  {club.stadium && (
                    <div className="text-xs text-[#94A3B8] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                      <span className="truncate">{club.stadium}</span>
                    </div>
                  )}
                  {club.historySummary && (
                    <p className="text-xs text-[#94A3B8] line-clamp-2 leading-relaxed">
                      {club.historySummary}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Live Kerala Blasters & Kerala Competitions Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="surface-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl uppercase text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#A3E635]" />
                  Kerala Blasters · ISL Matchdays
                </h3>
                <CoverageLabel status="live" compact />
              </div>
              {data.keralaBlastersMatches.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  No Kerala Blasters ISL match in today’s live window. Check the Indian Football Hub for the full ISL table and season schedule.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.keralaBlastersMatches.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-[#0D1115] border border-white/[0.08] space-y-1.5"
                    >
                      <div className="text-[11px] text-[#64748B] flex justify-between">
                        <span>{m.status === 'live' ? `LIVE ${m.clock || ''}` : m.statusDetail}</span>
                        <span>{m.venue || 'Jawaharlal Nehru Stadium, Kochi'}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-white font-semibold">{m.homeTeam.shortName}</span>
                        <span className="font-mono-tabular font-bold text-[#A3E635]">
                          {m.homeTeam.score ?? '-'} : {m.awayTeam.score ?? '-'}
                        </span>
                        <span className="text-white font-semibold">{m.awayTeam.shortName}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="surface-card p-5 space-y-3.5">
              <h3 className="font-display text-2xl uppercase text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#A3E635]" />
                Kerala Competitions Ecosystem
              </h3>
              <div className="space-y-2.5">
                {data.competitions.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-xl bg-[#0D1115] border border-white/[0.08] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{c.name}</span>
                      <CoverageLabel status={c.coverageStatus} compact />
                    </div>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{c.coverageNote}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: All Kerala Clubs */}
      {tab === 'clubs' && (
        filteredClubs.length === 0 ? (
          <EmptyState
            icon={<Shield className="w-5 h-5" />}
            title="No Kerala clubs match your filter"
            description="Try clearing the search query."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredClubs.map((club) => (
              <button
                key={club.id}
                type="button"
                onClick={() => onSelectClub(club.id)}
                className="surface-card p-5 text-left hover:border-[#A3E635]/40 transition-colors cursor-pointer space-y-3"
              >
                <div className="flex items-center gap-3.5">
                  <ClubCrest name={club.name} crestUrl={club.crestUrl} size="md" />
                  <div className="min-w-0">
                    <div className="text-base font-semibold text-white truncate">{club.name}</div>
                    <div className="text-xs text-[#94A3B8] truncate">{club.competitionName}</div>
                  </div>
                </div>
                {club.historySummary && (
                  <p className="text-xs text-[#94A3B8] line-clamp-2 leading-relaxed">
                    {club.historySummary}
                  </p>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs">
                  <span className="text-[#64748B] truncate max-w-[55%]">{club.stadium || club.city}</span>
                  <CoverageLabel status={club.coverageStatus} compact />
                </div>
              </button>
            ))}
          </div>
        )
      )}

      {/* TAB 3: Kerala Players */}
      {tab === 'players' && (
        filteredPlayers.length === 0 ? (
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title="No Kerala players found"
            description="Adjust your search filter to see all verified Kerala & ISL squad players."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredPlayers.map((p) => (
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
                    <div className="text-[11px] text-[#64748B] truncate">{p.nationality}</div>
                  </div>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#A3E635] shrink-0">
                  £{p.fantasyPrice.toFixed(1)}M
                </span>
              </button>
            ))}
          </div>
        )
      )}

      {/* TAB 4: Kerala Football Heritage Timeline */}
      {tab === 'heritage' && (
        <div className="surface-card p-6 space-y-5">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#A3E635]" />
            <h2 className="font-display text-3xl uppercase text-white">
              Kerala Football Heritage & Milestones
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.heritage.map((item) => (
              <div
                key={item.year}
                className="p-4 rounded-xl bg-[#0D1115] border border-white/[0.08] space-y-1.5"
              >
                <div className="font-mono-tabular text-xs font-bold text-[#A3E635]">{item.year}</div>
                <div className="text-sm font-semibold text-white">{item.title}</div>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{item.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
