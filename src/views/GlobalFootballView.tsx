import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Globe2,
  Info,
  Newspaper,
  Search,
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

interface CompetitionDetailPayload {
  competition: CompetitionInfo;
  matches: MatchItem[];
  standings: StandingRow[];
  standingsNotice?: string;
  clubs: ClubProfile[];
  players: PlayerProfile[];
  news: NewsArticle[];
  lastUpdated: string;
}

export function GlobalFootballView({
  initialCompetitionId,
  onClearInitial,
  onSelectClub,
  onSelectPlayer,
}: {
  initialCompetitionId?: string | null;
  onClearInitial?: () => void;
  onSelectClub: (clubId: string) => void;
  onSelectPlayer: (player: PlayerProfile) => void;
}) {
  const [competitions, setCompetitions] = useState<CompetitionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [continent, setContinent] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [coverageFilter, setCoverageFilter] = useState('ALL');

  const [selectedId, setSelectedId] = useState<string | null>(initialCompetitionId || null);
  const [detail, setDetail] = useState<CompetitionDetailPayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<'overview' | 'standings' | 'clubs' | 'fixtures' | 'players' | 'news'>('overview');

  useEffect(() => {
    if (initialCompetitionId) {
      setSelectedId(initialCompetitionId);
      onClearInitial?.();
    }
  }, [initialCompetitionId, onClearInitial]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetch('/api/competitions')
      .then((r) => (r.ok ? r.json() : { competitions: [] }))
      .then((data) => {
        if (mounted) setCompetitions(data.competitions || []);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let mounted = true;
    setLoadingDetail(true);
    setDetailTab('overview');
    fetch(`/api/competitions/${encodeURIComponent(selectedId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (mounted) setDetail(json);
      })
      .finally(() => {
        if (mounted) setLoadingDetail(false);
      });
    return () => {
      mounted = false;
    };
  }, [selectedId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return competitions.filter((c) => {
      if (continent !== 'ALL' && c.continent !== continent) return false;
      if (typeFilter !== 'ALL' && c.type !== typeFilter) return false;
      if (coverageFilter !== 'ALL' && c.coverageStatus !== coverageFilter) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.country.toLowerCase().includes(q) &&
        !c.shortName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [competitions, search, continent, typeFilter, coverageFilter]);

  if (selectedId) {
    return (
      <div className="space-y-6 pb-8">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#94A3B8] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Global Competitions Directory
        </button>

        {loadingDetail || !detail ? (
          <SkeletonList rows={6} />
        ) : (
          <>
            <div className="surface-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-[#A3E635] font-semibold">
                    {detail.competition.continent} · {detail.competition.country} · {detail.competition.type}
                  </div>
                  <h1 className="font-display text-4xl uppercase text-white mt-1">
                    {detail.competition.name}
                  </h1>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    {detail.competition.governingBody} · Season {detail.competition.season} · Provider:{' '}
                    {detail.competition.provider}
                  </p>
                </div>
                <CoverageLabel status={detail.competition.coverageStatus} />
              </div>

              <div className="p-3.5 rounded-xl bg-[#0D1115] border border-white/[0.08] flex items-start gap-2.5 text-xs text-[#CBD5E1]">
                <Info className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>{detail.competition.coverageNote}</span>
              </div>

              {/* Tabs */}
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.08]">
                {(
                  [
                    ['overview', 'Overview'],
                    ['standings', `Standings (${detail.standings.length})`],
                    ['clubs', `Clubs (${detail.clubs.length})`],
                    ['fixtures', `Fixtures (${detail.matches.length})`],
                    ['players', `Players (${detail.players.length})`],
                    ['news', `News (${detail.news.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDetailTab(key)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      detailTab === key
                        ? 'bg-[#A3E635] text-[#07090B]'
                        : 'bg-white/[0.04] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {detailTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="surface-card p-5 space-y-3">
                  <h2 className="font-display text-2xl uppercase text-white">Top Standings</h2>
                  {detail.standings.length === 0 ? (
                    <p className="text-xs text-[#94A3B8]">
                      {detail.standingsNotice || 'No live league table is published by the current provider for this competition.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-[#64748B] border-b border-white/[0.08]">
                            <th className="py-2 text-left font-medium">#</th>
                            <th className="py-2 text-left font-medium">Club</th>
                            <th className="py-2 text-right font-medium">P</th>
                            <th className="py-2 text-right font-medium">GD</th>
                            <th className="py-2 text-right font-medium">PTS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {detail.standings.slice(0, 8).map((row) => (
                            <tr key={row.clubId} className="hover:bg-white/[0.02]">
                              <td className="py-2.5 font-mono-tabular text-[#94A3B8]">{row.rank}</td>
                              <td className="py-2.5">
                                <button
                                  type="button"
                                  onClick={() => onSelectClub(row.clubId)}
                                  className="flex items-center gap-2 text-white hover:text-[#A3E635] cursor-pointer"
                                >
                                  <ClubCrest name={row.clubName} crestUrl={row.crestUrl} size="xs" />
                                  <span className="truncate">{row.clubName}</span>
                                </button>
                              </td>
                              <td className="py-2.5 text-right font-mono-tabular text-[#94A3B8]">{row.played}</td>
                              <td className="py-2.5 text-right font-mono-tabular text-[#94A3B8]">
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

                <div className="surface-card p-5 space-y-3">
                  <h2 className="font-display text-2xl uppercase text-white">Fixtures & Results</h2>
                  {detail.matches.length === 0 ? (
                    <p className="text-xs text-[#94A3B8]">
                      No fixtures currently returned in the active matchday window.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {detail.matches.slice(0, 6).map((m) => (
                        <div
                          key={m.id}
                          className="p-3 rounded-xl bg-[#0D1115] border border-white/[0.07] space-y-1.5"
                        >
                          <div className="text-[11px] text-[#64748B] flex justify-between">
                            <span>{m.statusDetail}</span>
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
              </div>
            )}

            {detailTab === 'standings' && (
              <div className="surface-card p-5">
                {detail.standings.length === 0 ? (
                  <EmptyState
                    icon={<Trophy className="w-5 h-5" />}
                    title="Standings unavailable on current feed"
                    description={
                      detail.standingsNotice ||
                      'This competition does not currently expose live standings via free keyless providers.'
                    }
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[#64748B] border-b border-white/[0.08]">
                          <th className="py-2.5 text-left">#</th>
                          <th className="py-2.5 text-left">Club</th>
                          <th className="py-2.5 text-right">P</th>
                          <th className="py-2.5 text-right">W</th>
                          <th className="py-2.5 text-right">D</th>
                          <th className="py-2.5 text-right">L</th>
                          <th className="py-2.5 text-right">GF</th>
                          <th className="py-2.5 text-right">GA</th>
                          <th className="py-2.5 text-right">GD</th>
                          <th className="py-2.5 text-right">PTS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {detail.standings.map((row) => (
                          <tr key={row.clubId} className="hover:bg-white/[0.03]">
                            <td className="py-3 font-mono-tabular text-[#94A3B8]">{row.rank}</td>
                            <td className="py-3">
                              <button
                                type="button"
                                onClick={() => onSelectClub(row.clubId)}
                                className="flex items-center gap-2.5 text-white hover:text-[#A3E635] font-medium cursor-pointer"
                              >
                                <ClubCrest name={row.clubName} crestUrl={row.crestUrl} size="xs" />
                                <span>{row.clubName}</span>
                              </button>
                            </td>
                            <td className="py-3 text-right font-mono-tabular text-[#94A3B8]">{row.played}</td>
                            <td className="py-3 text-right font-mono-tabular text-white">{row.won}</td>
                            <td className="py-3 text-right font-mono-tabular text-[#94A3B8]">{row.drawn}</td>
                            <td className="py-3 text-right font-mono-tabular text-[#94A3B8]">{row.lost}</td>
                            <td className="py-3 text-right font-mono-tabular text-[#94A3B8]">{row.goalsFor}</td>
                            <td className="py-3 text-right font-mono-tabular text-[#94A3B8]">{row.goalsAgainst}</td>
                            <td className="py-3 text-right font-mono-tabular text-white">
                              {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                            </td>
                            <td className="py-3 text-right font-mono-tabular font-bold text-[#A3E635]">
                              {row.points}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {detailTab === 'clubs' && (
              detail.clubs.length === 0 ? (
                <EmptyState
                  icon={<Globe2 className="w-5 h-5" />}
                  title="No participating clubs published on current tier"
                  description={detail.competition.coverageNote}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {detail.clubs.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectClub(c.id)}
                      className="surface-card p-4 flex items-center gap-3.5 hover:border-[#A3E635]/40 text-left transition-colors cursor-pointer"
                    >
                      <ClubCrest name={c.name} crestUrl={c.crestUrl} size="md" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{c.name}</div>
                        <div className="text-xs text-[#94A3B8] truncate">
                          {c.stadium || c.city || c.country}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )
            )}

            {detailTab === 'fixtures' && (
              detail.matches.length === 0 ? (
                <EmptyState
                  icon={<Calendar className="w-5 h-5" />}
                  title="No fixtures in current schedule window"
                  description="Check back on matchdays or explore other live competitions."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {detail.matches.map((m) => (
                    <div key={m.id} className="surface-card p-4 space-y-2">
                      <div className="flex justify-between text-[11px] text-[#64748B]">
                        <span className={m.status === 'live' ? 'text-[#A3E635] font-semibold' : ''}>
                          {m.status === 'live' ? `LIVE ${m.clock || ''}` : m.statusDetail}
                        </span>
                        <span className="truncate max-w-[55%]">{m.venue || ''}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <ClubCrest name={m.homeTeam.name} crestUrl={m.homeTeam.crestUrl} size="xs" />
                          <span className="text-white font-medium truncate">{m.homeTeam.name}</span>
                        </div>
                        <span className="font-mono-tabular font-bold text-[#A3E635] shrink-0">
                          {m.homeTeam.score ?? '-'} : {m.awayTeam.score ?? '-'}
                        </span>
                        <div className="flex items-center gap-2 min-w-0 justify-end">
                          <span className="text-white font-medium truncate text-right">{m.awayTeam.name}</span>
                          <ClubCrest name={m.awayTeam.name} crestUrl={m.awayTeam.crestUrl} size="xs" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {detailTab === 'players' && (
              detail.players.length === 0 ? (
                <EmptyState
                  icon={<Users className="w-5 h-5" />}
                  title="No squad players available for this competition yet"
                  description="Player rosters load automatically where verified club feeds are active."
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {detail.players.slice(0, 60).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPlayer(p)}
                      className="surface-card p-3.5 flex items-center justify-between gap-3 hover:border-[#A3E635]/40 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar name={p.name} photoUrl={p.photoUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{p.name}</div>
                          <div className="text-xs text-[#94A3B8] truncate">
                            {p.clubName} · {p.position}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs text-[#A3E635] shrink-0">
                        £{p.fantasyPrice.toFixed(1)}M
                      </span>
                    </button>
                  ))}
                </div>
              )
            )}

            {detailTab === 'news' && (
              detail.news.length === 0 ? (
                <EmptyState
                  icon={<Newspaper className="w-5 h-5" />}
                  title="No live news headlines returned"
                  description="Headlines appear for leagues supported by the live news endpoint."
                />
              ) : (
                <div className="space-y-3">
                  {detail.news.map((item) => (
                    <div key={item.id} className="surface-card p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-sm font-semibold text-white">{item.headline}</h3>
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#A3E635] shrink-0 hover:text-[#bef264]"
                            aria-label="Read article"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                      <p className="text-xs text-[#94A3B8] leading-relaxed">{item.description}</p>
                      <div className="text-[11px] text-[#64748B]">
                        {item.source} · {item.published ? new Date(item.published).toLocaleDateString() : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#A3E635] font-semibold">
            Worldwide Football Directory
          </div>
          <h1 className="font-display text-4xl uppercase text-white mt-1">
            Global Competitions & Leagues
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Every supported domestic league, continental cup, and international tournament with transparent data coverage status.
          </p>
        </div>
        <div className="font-mono-tabular text-xs text-[#94A3B8]">
          Showing <span className="text-white font-semibold">{filtered.length}</span> of {competitions.length}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="surface-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter competition or country..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white placeholder-[#64748B] focus:border-[#A3E635] focus:outline-none"
          />
        </div>
        <select
          value={continent}
          onChange={(e) => setContinent(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
        >
          <option value="ALL">All Continents</option>
          <option value="Europe">Europe</option>
          <option value="Asia">Asia</option>
          <option value="South America">South America</option>
          <option value="North America">North America</option>
          <option value="Africa">Africa</option>
          <option value="Oceania">Oceania</option>
          <option value="Global">Global</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
        >
          <option value="ALL">All Formats</option>
          <option value="league">Domestic League</option>
          <option value="cup">Cup</option>
          <option value="continental">Continental</option>
          <option value="international">International</option>
          <option value="state">State / Regional</option>
        </select>
        <select
          value={coverageFilter}
          onChange={(e) => setCoverageFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
        >
          <option value="ALL">All Coverage Tiers</option>
          <option value="live">Live data available</option>
          <option value="available">Data available</option>
          <option value="historical">Historical data only</option>
          <option value="limited">Limited coverage</option>
          <option value="unsupported">Not supported by live feed</option>
        </select>
      </div>

      {loading ? (
        <SkeletonList rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No competitions match your filters"
          description="Try clearing your search or switching continent and coverage filters."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((comp) => (
            <button
              key={comp.id}
              type="button"
              onClick={() => setSelectedId(comp.id)}
              className="surface-card p-5 text-left hover:border-[#A3E635]/40 transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B] uppercase tracking-wider">
                  <span>
                    {comp.continent} · {comp.country}
                  </span>
                  <span className="font-mono-tabular">{comp.season}</span>
                </div>
                <h3 className="text-base font-semibold text-white">{comp.name}</h3>
                <p className="text-xs text-[#94A3B8] line-clamp-2 leading-relaxed">
                  {comp.coverageNote}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <CoverageLabel status={comp.coverageStatus} compact />
                <span className="text-xs font-semibold text-[#A3E635]">Inspect →</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
