import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Clock,
  MapPin,
  Radio,
  RefreshCw,
  X,
} from 'lucide-react';
import { ClubCrest, EmptyState, SkeletonList } from '../components/SharedUI.tsx';
import type { CompetitionInfo, MatchItem } from '../types/football.ts';

type MatchStatusTab = 'all' | 'live' | 'upcoming' | 'finished' | 'postponed';

export function LiveMatchCentreView({
  demoModeEnabled,
  initialMatch,
  onClearInitialMatch,
}: {
  demoModeEnabled: boolean;
  initialMatch?: MatchItem | null;
  onClearInitialMatch?: () => void;
}) {
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [competitions, setCompetitions] = useState<CompetitionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [statusTab, setStatusTab] = useState<MatchStatusTab>('all');
  const [compFilter, setCompFilter] = useState('ALL');
  const [viewDemoSandbox, setViewDemoSandbox] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<MatchItem | null>(initialMatch || null);

  useEffect(() => {
    if (initialMatch) {
      setSelectedMatch(initialMatch);
      onClearInitialMatch?.();
    }
  }, [initialMatch, onClearInitialMatch]);

  useEffect(() => {
    if (!demoModeEnabled) setViewDemoSandbox(false);
  }, [demoModeEnabled]);

  useEffect(() => {
    fetch('/api/competitions')
      .then((r) => (r.ok ? r.json() : { competitions: [] }))
      .then((d) => setCompetitions((d.competitions || []).filter((c: CompetitionInfo) => c.coverageStatus === 'live')));
  }, []);

  const loadMatches = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setErrorMsg('');
      try {
        const params = new URLSearchParams();
        if (compFilter !== 'ALL') params.set('competitionId', compFilter);
        if (demoModeEnabled && viewDemoSandbox) params.set('demo', 'true');
        const res = await fetch(`/api/matches?${params.toString()}`);
        if (!res.ok) throw new Error('Unable to reach live match provider.');
        const data = (await res.json()) as {
          matches: MatchItem[];
          lastUpdated: string;
          notice?: string;
        };
        setMatches(data.matches || []);
        setLastUpdated(data.lastUpdated || new Date().toISOString());
        if (data.notice) setErrorMsg(data.notice);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Live score feed unavailable.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [compFilter, demoModeEnabled, viewDemoSandbox],
  );

  useEffect(() => {
    void loadMatches(false);
    const interval = setInterval(() => {
      void loadMatches(true);
    }, 60_000);
    return () => clearInterval(interval);
  }, [loadMatches]);

  const counts = useMemo(
    () => ({
      all: matches.length,
      live: matches.filter((m) => m.status === 'live').length,
      upcoming: matches.filter((m) => m.status === 'upcoming').length,
      finished: matches.filter((m) => m.status === 'finished').length,
      postponed: matches.filter((m) => m.status === 'postponed' || m.status === 'cancelled').length,
    }),
    [matches],
  );

  const visibleMatches = useMemo(() => {
    if (statusTab === 'all') return matches;
    if (statusTab === 'postponed') {
      return matches.filter((m) => m.status === 'postponed' || m.status === 'cancelled');
    }
    return matches.filter((m) => m.status === statusTab);
  }, [matches, statusTab]);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#A3E635] font-semibold flex items-center gap-2">
            <Radio className="w-3.5 h-3.5" />
            Real-Time Match Intelligence
          </div>
          <h1 className="font-display text-4xl uppercase text-white mt-1">
            Live Football Match Centre
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Auto-refreshes every 60 seconds with verified timestamps, match events, and transparent provider status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {demoModeEnabled && (
            <button
              type="button"
              onClick={() => setViewDemoSandbox((v) => !v)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                viewDemoSandbox
                  ? 'bg-amber-400 text-[#07090B] border-amber-300'
                  : 'bg-amber-500/10 text-amber-300 border-amber-400/30'
              }`}
            >
              {viewDemoSandbox ? 'Viewing DEMO SANDBOX' : 'Switch to DEMO SANDBOX'}
            </button>
          )}
          <select
            value={compFilter}
            onChange={(e) => setCompFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
          >
            <option value="ALL">All Live Leagues</option>
            {competitions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadMatches(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111519] border border-white/10 hover:border-[#A3E635]/40 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#A3E635] ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Status Tabs + Timestamp */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `All (${counts.all})`],
              ['live', `Live (${counts.live})`],
              ['upcoming', `Upcoming (${counts.upcoming})`],
              ['finished', `Finished (${counts.finished})`],
              ['postponed', `Postponed / Cancelled (${counts.postponed})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusTab === key
                  ? 'bg-[#A3E635] text-[#07090B]'
                  : 'bg-[#111519] border border-white/[0.08] text-[#94A3B8] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {lastUpdated && (
          <div className="text-xs text-[#64748B] flex items-center gap-1.5 font-mono-tabular">
            <Clock className="w-3.5 h-3.5" />
            Updated {new Date(lastUpdated).toLocaleTimeString()}
          </div>
        )}
      </div>

      {viewDemoSandbox && (
        <div className="p-3.5 rounded-xl bg-amber-500/12 border border-amber-400/35 text-xs text-amber-200">
          <strong>DEMO SANDBOX ACTIVE:</strong> These labeled sandbox fixtures are strictly isolated for testing live displays and scoring mechanics. Real match feeds resume when switched off.
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/25 flex items-center gap-2 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <SkeletonList rows={6} />
      ) : visibleMatches.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-5 h-5" />}
          title="No matches in this filter"
          description="No fixtures match the selected status and league in the current provider window."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleMatches.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMatch(m)}
              className="surface-card p-5 text-left hover:border-[#A3E635]/40 transition-colors cursor-pointer space-y-3"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#94A3B8] font-medium truncate">
                  {m.competitionName}
                  {m.isDemo ? ' · DEMO SANDBOX' : ''}
                </span>
                <span
                  className={`font-mono-tabular font-semibold shrink-0 flex items-center gap-1.5 ${
                    m.status === 'live'
                      ? 'text-[#A3E635]'
                      : m.status === 'finished'
                        ? 'text-white'
                        : 'text-[#94A3B8]'
                  }`}
                >
                  {m.status === 'live' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#A3E635] animate-pulse" />
                  )}
                  {m.status === 'live' ? `LIVE ${m.clock || ''}` : m.statusDetail}
                </span>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ClubCrest name={m.homeTeam.name} crestUrl={m.homeTeam.crestUrl} size="sm" />
                  <span className="text-sm font-semibold text-white truncate">
                    {m.homeTeam.name}
                  </span>
                </div>
                <div className="font-mono-tabular text-2xl font-bold text-[#A3E635] px-2">
                  {m.homeTeam.score ?? '-'} : {m.awayTeam.score ?? '-'}
                </div>
                <div className="flex items-center justify-end gap-2.5 min-w-0">
                  <span className="text-sm font-semibold text-white truncate text-right">
                    {m.awayTeam.name}
                  </span>
                  <ClubCrest name={m.awayTeam.name} crestUrl={m.awayTeam.crestUrl} size="sm" />
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-2 border-t border-white/[0.06]">
                <span className="truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {m.venue || 'Venue TBC'}
                </span>
                <span className="shrink-0">
                  {m.events.length > 0 ? `${m.events.length} key events` : m.provider}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Match Detail Drawer */}
      {selectedMatch && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          onClick={() => setSelectedMatch(null)}
        >
          <div
            className="w-full max-w-lg bg-[#0D1115] border-l border-white/10 h-full overflow-y-auto p-6 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wider text-[#A3E635] font-semibold">
                {selectedMatch.competitionName}
                {selectedMatch.isDemo ? ' · DEMO SANDBOX' : ''}
              </div>
              <button
                type="button"
                onClick={() => setSelectedMatch(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="surface-card p-5 space-y-4 text-center">
              <div className="text-xs font-mono-tabular text-[#A3E635] uppercase">
                {selectedMatch.status === 'live'
                  ? `LIVE · ${selectedMatch.clock || ''}`
                  : selectedMatch.statusDetail}
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div className="flex flex-col items-center gap-2">
                  <ClubCrest
                    name={selectedMatch.homeTeam.name}
                    crestUrl={selectedMatch.homeTeam.crestUrl}
                    size="lg"
                  />
                  <span className="text-sm font-semibold text-white">
                    {selectedMatch.homeTeam.name}
                  </span>
                </div>
                <div className="font-mono-tabular text-4xl font-bold text-white">
                  {selectedMatch.homeTeam.score ?? '-'} : {selectedMatch.awayTeam.score ?? '-'}
                </div>
                <div className="flex flex-col items-center gap-2">
                  <ClubCrest
                    name={selectedMatch.awayTeam.name}
                    crestUrl={selectedMatch.awayTeam.crestUrl}
                    size="lg"
                  />
                  <span className="text-sm font-semibold text-white">
                    {selectedMatch.awayTeam.name}
                  </span>
                </div>
              </div>
              <div className="text-xs text-[#94A3B8]">
                {selectedMatch.venue || 'Venue TBC'} · Kickoff{' '}
                {new Date(selectedMatch.kickoffIso).toLocaleString()}
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs uppercase tracking-wider text-[#94A3B8] font-semibold">
                Match Timeline ({selectedMatch.events.length})
              </h3>
              {selectedMatch.events.length === 0 ? (
                <p className="text-xs text-[#64748B] p-4 rounded-xl bg-[#111519] border border-white/[0.06]">
                  No goal or disciplinary events have been published yet for this fixture.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#111519]">
                  {selectedMatch.events.map((ev) => (
                    <div key={ev.id} className="px-4 py-3 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular font-bold text-[#A3E635] w-9">
                          {ev.minute}
                        </span>
                        <div>
                          <div className="text-white font-medium">{ev.playerName}</div>
                          <div className="text-[#64748B] capitalize">
                            {ev.type.replace('_', ' ')} · {ev.teamSide === 'home' ? selectedMatch.homeTeam.shortName : selectedMatch.awayTeam.shortName}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedMatch.stats.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs uppercase tracking-wider text-[#94A3B8] font-semibold">
                  Match Statistics
                </h3>
                <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#111519] p-4">
                  {selectedMatch.stats.map((st) => (
                    <div key={st.label} className="flex items-center justify-between text-xs">
                      <span className="font-mono-tabular text-white font-semibold">{st.homeValue}</span>
                      <span className="text-[#94A3B8]">{st.label}</span>
                      <span className="font-mono-tabular text-white font-semibold">{st.awayValue}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[11px] text-[#64748B]">
              Source: {selectedMatch.provider} · Last verified{' '}
              {new Date(selectedMatch.lastUpdated).toLocaleTimeString()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
