import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Building2, Search, Sparkles, Users, X } from 'lucide-react';
import {
  ClubCrest,
  CoverageLabel,
  EmptyState,
  PlayerAvatar,
  SkeletonList,
} from '../components/SharedUI.tsx';
import type { ClubProfile, PlayerPosition, PlayerProfile } from '../types/football.ts';

export function ClubsPlayersView({
  mode,
  onSelectClub,
  onSelectPlayer,
}: {
  mode: 'clubs' | 'players';
  onSelectClub: (clubId: string) => void;
  onSelectPlayer: (player: PlayerProfile) => void;
}) {
  const [clubs, setClubs] = useState<ClubProfile[]>([]);
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [continent, setContinent] = useState('ALL');
  const [position, setPosition] = useState<'ALL' | PlayerPosition>('ALL');
  const [scope, setScope] = useState<'ALL' | 'indian' | 'kerala'>('ALL');
  const [page, setPage] = useState(1);
  const [compareA, setCompareA] = useState<PlayerProfile | null>(null);
  const [compareB, setCompareB] = useState<PlayerProfile | null>(null);

  const PAGE_SIZE = 24;

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setPage(1);
    if (mode === 'clubs') {
      fetch('/api/clubs')
        .then((r) => (r.ok ? r.json() : { clubs: [] }))
        .then((d) => {
          if (mounted) setClubs(d.clubs || []);
        })
        .finally(() => {
          if (mounted) setLoading(false);
        });
    } else {
      fetch('/api/players')
        .then((r) => (r.ok ? r.json() : { players: [] }))
        .then((d) => {
          if (mounted) setPlayers(d.players || []);
        })
        .finally(() => {
          if (mounted) setLoading(false);
        });
    }
    return () => {
      mounted = false;
    };
  }, [mode]);

  const filteredClubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clubs.filter((c) => {
      if (scope === 'indian' && !c.isIndian) return false;
      if (scope === 'kerala' && !c.isKerala) return false;
      if (continent !== 'ALL' && c.continent !== continent) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.country.toLowerCase().includes(q) &&
        !c.competitionName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [clubs, search, continent, scope]);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (scope === 'indian' && !p.isIndian) return false;
      if (scope === 'kerala' && !p.isKerala) return false;
      if (position !== 'ALL' && p.position !== position) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.clubName.toLowerCase().includes(q) &&
        !p.nationality.toLowerCase().includes(q) &&
        !p.competitionName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [players, search, position, scope]);

  const totalItems = mode === 'clubs' ? filteredClubs.length : filteredPlayers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const handleToggleCompare = (p: PlayerProfile) => {
    if (compareA?.id === p.id) {
      setCompareA(null);
      return;
    }
    if (compareB?.id === p.id) {
      setCompareB(null);
      return;
    }
    if (!compareA) setCompareA(p);
    else setCompareB(p);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#A3E635] font-semibold">
            Global Football Database
          </div>
          <h1 className="font-display text-4xl uppercase text-white mt-1">
            {mode === 'clubs' ? 'Worldwide Clubs Directory' : 'Worldwide Players & Scouting'}
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            {mode === 'clubs'
              ? 'Explore verified clubs across Europe, Asia, India, Kerala, and the Americas with stadium, league, and squad details.'
              : 'Search global icons, live league rosters, Indian internationals, and Kerala squads—and compare any two players side by side.'}
          </p>
        </div>
        <div className="font-mono-tabular text-xs text-[#94A3B8]">
          <span className="text-white font-semibold">{totalItems}</span> verified records
        </div>
      </div>

      {/* Filters */}
      <div className="surface-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={
              mode === 'clubs'
                ? 'Search club, city, league, or country...'
                : 'Search Messi, Ronaldo, Mbappé, Haaland, Yamal, Chhetri, Kerala...'
            }
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white placeholder-[#64748B] focus:border-[#A3E635] focus:outline-none"
          />
        </div>

        <select
          value={scope}
          onChange={(e) => {
            setScope(e.target.value as 'ALL' | 'indian' | 'kerala');
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
        >
          <option value="ALL">Worldwide Scope</option>
          <option value="indian">Indian Football Only</option>
          <option value="kerala">Kerala Football Only</option>
        </select>

        {mode === 'clubs' ? (
          <select
            value={continent}
            onChange={(e) => {
              setContinent(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
          >
            <option value="ALL">All Continents</option>
            <option value="Europe">Europe</option>
            <option value="Asia">Asia</option>
            <option value="South America">South America</option>
            <option value="North America">North America</option>
            <option value="Africa">Africa</option>
            <option value="Oceania">Oceania</option>
          </select>
        ) : (
          <select
            value={position}
            onChange={(e) => {
              setPosition(e.target.value as 'ALL' | PlayerPosition);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
          >
            <option value="ALL">All Positions</option>
            <option value="GK">Goalkeepers (GK)</option>
            <option value="DEF">Defenders (DEF)</option>
            <option value="MID">Midfielders (MID)</option>
            <option value="FWD">Forwards (FWD)</option>
          </select>
        )}
      </div>

      {/* Active Comparison Bar */}
      {mode === 'players' && (compareA || compareB) && (
        <div className="surface-card p-4 border-[#A3E635]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <ArrowLeftRight className="w-4 h-4 text-[#A3E635] shrink-0" />
            <span className="text-white font-semibold">{compareA?.name || 'Pick Player A'}</span>
            <span className="text-[#64748B]">vs</span>
            <span className="text-white font-semibold">{compareB?.name || 'Pick Player B'}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCompareA(null);
                setCompareB(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Panel when both players chosen */}
      {mode === 'players' && compareA && compareB && (
        <div className="surface-card p-5 border-[#A3E635]/40 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A3E635]" />
              Head-to-Head Player Comparison
            </h2>
            <button
              type="button"
              onClick={() => {
                setCompareA(null);
                setCompareB(null);
              }}
              className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[compareA, compareB].map((p) => (
              <div key={p.id} className="p-4 rounded-xl bg-[#0D1115] border border-white/[0.08] space-y-3">
                <div className="flex items-center gap-3">
                  <PlayerAvatar name={p.name} photoUrl={p.photoUrl} position={p.position} size="md" />
                  <div>
                    <div className="text-base font-semibold text-white">{p.name}</div>
                    <div className="text-xs text-[#94A3B8]">
                      {p.clubName} · {p.nationality}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#111519]">
                    <div className="text-[#64748B]">Position</div>
                    <div className="font-semibold text-white mt-0.5">{p.position}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#111519]">
                    <div className="text-[#64748B]">Price</div>
                    <div className="font-mono-tabular font-bold text-[#A3E635] mt-0.5">
                      £{p.fantasyPrice.toFixed(1)}M
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#111519]">
                    <div className="text-[#64748B]">Age</div>
                    <div className="font-mono-tabular font-semibold text-white mt-0.5">
                      {p.age ?? '—'}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-[#94A3B8]">
                  Competition: <span className="text-white">{p.competitionName}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <SkeletonList rows={6} />
      ) : mode === 'clubs' ? (
        filteredClubs.length === 0 ? (
          <EmptyState
            icon={<Building2 className="w-5 h-5" />}
            title="No clubs found"
            description="Adjust your search query or scope filter."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredClubs
              .slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectClub(c.id)}
                  className="surface-card p-4 text-left hover:border-[#A3E635]/40 transition-colors cursor-pointer space-y-3"
                >
                  <div className="flex items-center gap-3.5">
                    <ClubCrest name={c.name} crestUrl={c.crestUrl} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{c.name}</div>
                      <div className="text-xs text-[#94A3B8] truncate">
                        {c.competitionName} · {c.country}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs">
                    <span className="text-[#64748B] truncate max-w-[55%]">
                      {c.stadium || c.city || c.continent}
                    </span>
                    <CoverageLabel status={c.coverageStatus} compact />
                  </div>
                </button>
              ))}
          </div>
        )
      ) : filteredPlayers.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No players match your search"
          description="Try searching by player name, club, or nationality."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredPlayers
            .slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
            .map((p) => {
              const inCompare = compareA?.id === p.id || compareB?.id === p.id;
              return (
                <div
                  key={p.id}
                  className={`surface-card p-4 flex items-center justify-between gap-3 transition-colors ${
                    inCompare ? 'border-[#A3E635]/50' : 'hover:border-white/15'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(p)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <PlayerAvatar name={p.name} photoUrl={p.photoUrl} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{p.name}</div>
                      <div className="text-xs text-[#94A3B8] truncate">
                        {p.clubName} · {p.position}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate">
                        {p.nationality} · {p.competitionName}
                      </div>
                    </div>
                  </button>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="font-mono-tabular text-xs font-bold text-[#A3E635]">
                      £{p.fantasyPrice.toFixed(1)}M
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleCompare(p)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                        inCompare
                          ? 'bg-[#A3E635] text-[#07090B]'
                          : 'bg-white/[0.05] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {inCompare ? 'Selected' : 'Compare'}
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3.5 py-2 rounded-lg bg-[#111519] border border-white/10 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <span className="font-mono-tabular text-xs text-[#94A3B8]">
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3.5 py-2 rounded-lg bg-[#111519] border border-white/10 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
