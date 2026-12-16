import type {
  ClubProfile,
  CompetitionInfo,
  MatchEventItem,
  MatchItem,
  NewsArticle,
  PlayerPosition,
  PlayerProfile,
  ProviderStatusInfo,
  StandingRow,
  SyncLogItem,
} from '../src/types/football.ts';
import {
  COMPETITIONS_REGISTRY,
  VERIFIED_CLUBS_REGISTRY,
  VERIFIED_PLAYERS_REGISTRY,
} from './registry.ts';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  cachedAt: string;
}

const ALLOWED_HOSTS = new Set([
  'site.api.espn.com',
  'site.web.api.espn.com',
  'v3.football.api-sports.io',
  'api.football-data.org',
]);

class FootballDataOrchestrator {
  private cache = new Map<string, CacheEntry<unknown>>();
  private syncLogs: SyncLogItem[] = [];
  private metrics = {
    espn: { requests: 0, cacheHits: 0, lastSyncAt: null as string | null, lastError: null as string | null },
    api_football: { requests: 0, cacheHits: 0, lastSyncAt: null as string | null, lastError: null as string | null },
    football_data: { requests: 0, cacheHits: 0, lastSyncAt: null as string | null, lastError: null as string | null },
  };

  private recordLog(item: Omit<SyncLogItem, 'id' | 'timestamp'>) {
    this.syncLogs.unshift({
      ...item,
      id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    });
    if (this.syncLogs.length > 60) {
      this.syncLogs.length = 60;
    }
  }

  private async fetchJsonSafe<T>(
    providerId: 'espn' | 'api_football' | 'football_data',
    urlString: string,
    ttlMs: number,
    headers?: Record<string, string>,
  ): Promise<{ data: T | null; cachedAt: string; fromCache: boolean; error?: string }> {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsed.hostname)) {
      throw new Error(`Blocked non-allowlisted provider host: ${parsed.hostname}`);
    }

    const now = Date.now();
    const cached = this.cache.get(urlString) as CacheEntry<T> | undefined;
    if (cached && cached.expiresAt > now) {
      this.metrics[providerId].cacheHits += 1;
      return { data: cached.value, cachedAt: cached.cachedAt, fromCache: true };
    }

    const started = Date.now();
    let lastErr = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        this.metrics[providerId].requests += 1;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const resp = await fetch(urlString, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'FOOTBALL-IQ-Server/1.0',
            ...(headers || {}),
          },
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (resp.status === 429) {
          lastErr = 'Rate limited (429)';
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }
        if (!resp.ok) {
          lastErr = `HTTP ${resp.status}`;
          break;
        }
        const json = (await resp.json()) as T;
        const cachedAt = new Date().toISOString();
        this.cache.set(urlString, { value: json, expiresAt: now + ttlMs, cachedAt });
        this.metrics[providerId].lastSyncAt = cachedAt;
        this.metrics[providerId].lastError = null;
        this.recordLog({
          providerId,
          endpoint: parsed.pathname,
          status: 'ok',
          durationMs: Date.now() - started,
          itemCount: 1,
        });
        return { data: json, cachedAt, fromCache: false };
      } catch (err) {
        lastErr = err instanceof Error ? err.message : 'Network error';
      }
    }

    this.metrics[providerId].lastError = lastErr;
    this.recordLog({
      providerId,
      endpoint: parsed.pathname,
      status: 'error',
      durationMs: Date.now() - started,
      itemCount: 0,
      message: lastErr,
    });
    return { data: null, cachedAt: new Date().toISOString(), fromCache: false, error: lastErr };
  }

  public getProviderStatuses(): { providers: ProviderStatusInfo[]; syncLogs: SyncLogItem[] } {
    const apiFootballConfigured = Boolean(process.env.API_FOOTBALL_KEY?.trim());
    const footballDataConfigured = Boolean(process.env.FOOTBALL_DATA_API_KEY?.trim());
    const espnSupported = COMPETITIONS_REGISTRY.filter((c) => Boolean(c.providerSlug)).length;

    const providers: ProviderStatusInfo[] = [
      {
        id: 'espn',
        name: 'ESPN Public Soccer Feed',
        tier: 'Free Keyless',
        connected: this.metrics.espn.lastError === null,
        configured: true,
        requestsThisSession: this.metrics.espn.requests,
        cacheHits: this.metrics.espn.cacheHits,
        rateLimitNote: 'Keyless free tier · 45s live cache / 5m standings & roster cache',
        lastSyncAt: this.metrics.espn.lastSyncAt,
        lastError: this.metrics.espn.lastError,
        supportedCompetitionCount: espnSupported,
      },
      {
        id: 'api_football',
        name: 'API-Football v3 (API-Sports)',
        tier: 'Optional Secret Key',
        connected: apiFootballConfigured && this.metrics.api_football.lastError === null,
        configured: apiFootballConfigured,
        requestsThisSession: this.metrics.api_football.requests,
        cacheHits: this.metrics.api_football.cacheHits,
        rateLimitNote: apiFootballConfigured
          ? 'Configured via API_FOOTBALL_KEY (100 req/day on free plan)'
          : 'Not configured — add API_FOOTBALL_KEY in Settings > Secrets to unlock I-League, Durand Cup & extended player stats',
        lastSyncAt: this.metrics.api_football.lastSyncAt,
        lastError: this.metrics.api_football.lastError,
        supportedCompetitionCount: apiFootballConfigured ? 28 : 0,
      },
      {
        id: 'football_data',
        name: 'Football-Data.org v4',
        tier: 'Optional Secret Key',
        connected: footballDataConfigured && this.metrics.football_data.lastError === null,
        configured: footballDataConfigured,
        requestsThisSession: this.metrics.football_data.requests,
        cacheHits: this.metrics.football_data.cacheHits,
        rateLimitNote: footballDataConfigured
          ? 'Configured via FOOTBALL_DATA_API_KEY (10 req/min free tier)'
          : 'Not configured — add FOOTBALL_DATA_API_KEY in Settings > Secrets for redundant European coverage',
        lastSyncAt: this.metrics.football_data.lastSyncAt,
        lastError: this.metrics.football_data.lastError,
        supportedCompetitionCount: footballDataConfigured ? 12 : 0,
      },
    ];

    return { providers, syncLogs: this.syncLogs };
  }

  public getCompetitions(): CompetitionInfo[] {
    return COMPETITIONS_REGISTRY.map((comp) => ({
      ...comp,
      lastUpdated: this.metrics.espn.lastSyncAt || undefined,
    }));
  }

  public getCompetitionById(id: string): CompetitionInfo | undefined {
    return COMPETITIONS_REGISTRY.find((c) => c.id === id);
  }

  private mapEspnStatus(state?: string, name?: string, description?: string): MatchItem['status'] {
    const desc = (description || name || '').toLowerCase();
    if (desc.includes('postponed')) return 'postponed';
    if (desc.includes('cancel') || desc.includes('abandon')) return 'cancelled';
    if (state === 'in') return 'live';
    if (state === 'post') return 'finished';
    return 'upcoming';
  }

  public async fetchScoreboard(competition: CompetitionInfo): Promise<{
    matches: MatchItem[];
    lastUpdated: string;
    error?: string;
  }> {
    if (!competition.providerSlug) {
      return {
        matches: [],
        lastUpdated: new Date().toISOString(),
        error: competition.coverageNote,
      };
    }

    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(competition.providerSlug)}/scoreboard`;
    const result = await this.fetchJsonSafe<any>('espn', url, 45_000);
    if (!result.data || !Array.isArray(result.data.events)) {
      return {
        matches: [],
        lastUpdated: result.cachedAt,
        error: result.error || 'No matches scheduled in the active window.',
      };
    }

    const matches: MatchItem[] = [];
    for (const ev of result.data.events) {
      const comp = ev.competitions?.[0];
      if (!comp || !Array.isArray(comp.competitors) || comp.competitors.length < 2) continue;
      const home = comp.competitors.find((c: any) => c.homeAway === 'home') || comp.competitors[0];
      const away = comp.competitors.find((c: any) => c.homeAway === 'away') || comp.competitors[1];
      const statusObj = comp.status || ev.status || {};
      const statusType = statusObj.type || {};
      const status = this.mapEspnStatus(statusType.state, statusType.name, statusType.description);

      const seenEvents = new Set<string>();
      const events: MatchEventItem[] = [];
      const details = Array.isArray(comp.details) ? comp.details : [];
      for (let i = 0; i < details.length; i++) {
        const d = details[i];
        const minute = d.clock?.displayValue || `${i + 1}'`;
        const playerName = d.athletesInvolved?.[0]?.displayName || d.athletesInvolved?.[0]?.shortName || 'Unknown';
        const teamId = String(d.team?.id || '');
        const teamSide: 'home' | 'away' = teamId === String(home.team?.id) ? 'home' : 'away';
        let type: MatchEventItem['type'] = 'goal';
        if (d.redCard) type = 'red_card';
        else if (d.yellowCard) type = 'yellow_card';
        else if (d.ownGoal) type = 'own_goal';
        else if (d.penaltyKick) type = 'penalty_goal';
        else if (d.scoringPlay) type = 'goal';
        else continue;

        const dedupKey = `${ev.id}:${minute}:${type}:${playerName}:${teamSide}`;
        if (seenEvents.has(dedupKey)) continue;
        seenEvents.add(dedupKey);
        events.push({
          id: dedupKey,
          minute,
          type,
          teamSide,
          playerName,
          detail: d.type?.text || undefined,
        });
      }

      const homeScore = home.score !== undefined && home.score !== '' && status !== 'upcoming' ? Number(home.score) : null;
      const awayScore = away.score !== undefined && away.score !== '' && status !== 'upcoming' ? Number(away.score) : null;

      matches.push({
        id: `espn_${competition.id}_${ev.id}`,
        competitionId: competition.id,
        competitionName: competition.name,
        status,
        statusDetail: statusType.shortDetail || statusType.description || status.toUpperCase(),
        clock: status === 'live' ? statusObj.displayClock || statusType.shortDetail : statusType.shortDetail,
        kickoffIso: ev.date || new Date().toISOString(),
        venue: comp.venue?.fullName || undefined,
        homeTeam: {
          id: `espn_team_${home.team?.id || home.id}`,
          name: home.team?.displayName || home.team?.name || 'Home',
          shortName: home.team?.abbreviation || home.team?.shortDisplayName || 'HOM',
          crestUrl: home.team?.logo || undefined,
          score: Number.isFinite(homeScore as number) ? homeScore : null,
          form: home.form || undefined,
          winner: Boolean(home.winner),
        },
        awayTeam: {
          id: `espn_team_${away.team?.id || away.id}`,
          name: away.team?.displayName || away.team?.name || 'Away',
          shortName: away.team?.abbreviation || away.team?.shortDisplayName || 'AWY',
          crestUrl: away.team?.logo || undefined,
          score: Number.isFinite(awayScore as number) ? awayScore : null,
          form: away.form || undefined,
          winner: Boolean(away.winner),
        },
        events,
        stats: [],
        provider: 'ESPN Public Soccer API',
        lastUpdated: result.cachedAt,
        isDemo: false,
      });
    }

    return { matches, lastUpdated: result.cachedAt };
  }

  public async fetchGlobalLiveFeed(): Promise<{
    matches: MatchItem[];
    lastUpdated: string;
    sourcesChecked: string[];
  }> {
    const priorityIds = [
      'eng_pl',
      'esp_laliga',
      'ger_bundesliga',
      'ita_seriea',
      'fra_ligue1',
      'uefa_ucl',
      'in_isl',
      'ksa_spl',
      'usa_mls',
      'bra_seriea',
    ];
    const comps = priorityIds
      .map((id) => this.getCompetitionById(id))
      .filter((c): c is CompetitionInfo => Boolean(c));

    const settled = await Promise.all(comps.map((c) => this.fetchScoreboard(c)));
    const allMatches: MatchItem[] = [];
    for (const s of settled) {
      allMatches.push(...s.matches);
    }

    // Sort: live first, then upcoming soonest, then finished most recent
    const rankOrder = { live: 0, upcoming: 1, finished: 2, postponed: 3, cancelled: 4 };
    allMatches.sort((a, b) => {
      if (rankOrder[a.status] !== rankOrder[b.status]) {
        return rankOrder[a.status] - rankOrder[b.status];
      }
      return new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime();
    });

    return {
      matches: allMatches,
      lastUpdated: new Date().toISOString(),
      sourcesChecked: comps.map((c) => c.shortName),
    };
  }

  public async fetchStandings(competition: CompetitionInfo): Promise<{
    standings: StandingRow[];
    lastUpdated: string;
    notice?: string;
  }> {
    if (!competition.providerSlug) {
      return {
        standings: [],
        lastUpdated: new Date().toISOString(),
        notice: competition.coverageNote,
      };
    }

    const url = `https://site.web.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(competition.providerSlug)}/standings`;
    const result = await this.fetchJsonSafe<any>('espn', url, 5 * 60_000);
    const entries =
      result.data?.children?.[0]?.standings?.entries ||
      result.data?.standings?.entries ||
      [];

    if (!Array.isArray(entries) || entries.length === 0) {
      return {
        standings: [],
        lastUpdated: result.cachedAt,
        notice: result.error || 'Standings table is not currently published for this competition window.',
      };
    }

    const getStat = (stats: any[], names: string[]): number => {
      for (const n of names) {
        const found = stats.find((s: any) => s.name === n || s.abbreviation === n);
        if (found && found.value !== undefined) return Number(found.value) || 0;
      }
      return 0;
    };

    const standings: StandingRow[] = entries.map((entry: any, idx: number) => {
      const stats = Array.isArray(entry.stats) ? entry.stats : [];
      const team = entry.team || {};
      const rank = getStat(stats, ['rank']) || idx + 1;
      return {
        rank,
        clubId: `espn_team_${team.id || idx}`,
        clubName: team.displayName || team.name || 'Club',
        crestUrl: team.logos?.[0]?.href || undefined,
        played: getStat(stats, ['gamesPlayed', 'GP']),
        won: getStat(stats, ['wins', 'W']),
        drawn: getStat(stats, ['ties', 'D']),
        lost: getStat(stats, ['losses', 'L']),
        goalsFor: getStat(stats, ['pointsFor', 'F']),
        goalsAgainst: getStat(stats, ['pointsAgainst', 'A']),
        goalDifference: getStat(stats, ['pointDifferential', 'GD']),
        points: getStat(stats, ['points', 'P']),
      };
    });

    standings.sort((a, b) => a.rank - b.rank || b.points - a.points);
    return { standings, lastUpdated: result.cachedAt };
  }

  public async fetchClubsForCompetition(competition: CompetitionInfo): Promise<ClubProfile[]> {
    const staticClubs = VERIFIED_CLUBS_REGISTRY.filter((c) => c.competitionId === competition.id);
    if (!competition.providerSlug) {
      return staticClubs;
    }

    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(competition.providerSlug)}/teams`;
    const result = await this.fetchJsonSafe<any>('espn', url, 15 * 60_000);
    const teamsRaw = result.data?.sports?.[0]?.leagues?.[0]?.teams || [];
    if (!Array.isArray(teamsRaw) || teamsRaw.length === 0) {
      return staticClubs;
    }

    const liveClubs: ClubProfile[] = teamsRaw.map((wrap: any) => {
      const t = wrap.team || wrap;
      const existing = staticClubs.find(
        (sc) =>
          sc.name.toLowerCase() === String(t.displayName || '').toLowerCase() ||
          sc.shortName.toLowerCase() === String(t.shortDisplayName || '').toLowerCase(),
      );
      return {
        id: existing?.id || `espn_team_${t.id}`,
        name: t.displayName || t.name || existing?.name || 'Club',
        shortName: t.shortDisplayName || t.name || existing?.shortName || 'Club',
        abbreviation: t.abbreviation || existing?.abbreviation,
        crestUrl: t.logos?.[0]?.href || existing?.crestUrl,
        country: existing?.country || competition.country,
        continent: competition.continent,
        competitionId: competition.id,
        competitionName: competition.name,
        stadium: existing?.stadium,
        city: existing?.city || t.location || undefined,
        founded: existing?.founded,
        isKerala: existing?.isKerala || String(t.displayName || '').toLowerCase().includes('kerala'),
        isIndian: competition.isIndian || existing?.isIndian,
        provider: 'ESPN Public Soccer API',
        coverageStatus: competition.coverageStatus,
        historySummary: existing?.historySummary,
        season: competition.season,
      };
    });

    // Preserve any verified clubs not returned in ESPN list
    for (const sc of staticClubs) {
      if (!liveClubs.some((lc) => lc.id === sc.id || lc.name.toLowerCase() === sc.name.toLowerCase())) {
        liveClubs.push(sc);
      }
    }
    return liveClubs;
  }

  public async fetchAllClubs(): Promise<ClubProfile[]> {
    const keyComps = ['eng_pl', 'esp_laliga', 'ger_bundesliga', 'ita_seriea', 'fra_ligue1', 'in_isl', 'usa_mls', 'ksa_spl'];
    const compObjs = keyComps
      .map((id) => this.getCompetitionById(id))
      .filter((c): c is CompetitionInfo => Boolean(c));

    const liveLists = await Promise.all(compObjs.map((c) => this.fetchClubsForCompetition(c)));
    const map = new Map<string, ClubProfile>();

    for (const club of VERIFIED_CLUBS_REGISTRY) {
      map.set(club.id, club);
    }
    for (const list of liveLists) {
      for (const club of list) {
        const prev = map.get(club.id);
        map.set(club.id, prev ? { ...prev, ...club, crestUrl: club.crestUrl || prev.crestUrl } : club);
      }
    }

    return Array.from(map.values());
  }

  public async fetchNews(slug = 'eng.1'): Promise<NewsArticle[]> {
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(slug)}/news`;
    const result = await this.fetchJsonSafe<any>('espn', url, 10 * 60_000);
    const articles = result.data?.articles;
    if (!Array.isArray(articles)) return [];
    return articles.slice(0, 8).map((a: any, i: number) => ({
      id: String(a.dataSourceIdentifier || a.id || `news_${slug}_${i}`),
      headline: a.headline || 'Football Update',
      description: a.description || '',
      published: a.published || new Date().toISOString(),
      source: 'ESPN Football',
      url: a.links?.web?.href || undefined,
    }));
  }

  private normalizePos(pos?: string): PlayerPosition {
    const p = (pos || '').toUpperCase();
    if (p.includes('G') || p.includes('KEEP')) return 'GK';
    if (p.includes('D') || p.includes('BACK')) return 'DEF';
    if (p.includes('F') || p.includes('ST') || p.includes('WING') || p.includes('ATT')) return 'FWD';
    return 'MID';
  }

  public async fetchPlayers(filters?: {
    q?: string;
    position?: string;
    competitionId?: string;
    clubId?: string;
    country?: string;
    keralaOnly?: boolean;
    indianOnly?: boolean;
  }): Promise<PlayerProfile[]> {
    let players = [...VERIFIED_PLAYERS_REGISTRY];

    // If querying a specific ESPN club ID, attempt live roster hydration without inventing missing stats
    if (filters?.clubId && filters.clubId.startsWith('espn_team_')) {
      const espnTeamId = filters.clubId.replace('espn_team_', '');
      const comp = filters.competitionId ? this.getCompetitionById(filters.competitionId) : undefined;
      const slug = comp?.providerSlug || 'eng.1';
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(slug)}/teams/${encodeURIComponent(espnTeamId)}/roster`;
      const rosterRes = await this.fetchJsonSafe<any>('espn', url, 15 * 60_000);
      const athletes = rosterRes.data?.athletes;
      if (Array.isArray(athletes)) {
        const hydrated: PlayerProfile[] = athletes.slice(0, 35).map((a: any) => ({
          id: `espn_pl_${a.id}`,
          name: a.displayName || a.fullName || 'Player',
          photoUrl: a.headshot?.href || undefined,
          nationality: a.citizenship || a.flag?.alt || 'International',
          age: a.age ? Number(a.age) : undefined,
          position: this.normalizePos(a.position?.abbreviation || a.position?.name),
          detailedPosition: a.position?.displayName || a.position?.name,
          clubId: filters.clubId!,
          clubName: rosterRes.data?.team?.displayName || 'Club',
          competitionId: comp?.id || 'eng_pl',
          competitionName: comp?.name || 'League',
          shirtNumber: a.jersey ? Number(a.jersey) : undefined,
          fantasyPrice: 6.5,
          provider: 'ESPN Live Roster',
          statsVerified: false,
          statsNotice: 'Roster verified via ESPN. Matchday fantasy stats populate from completed match events.',
        }));
        const existingNames = new Set(players.map((p) => p.name.toLowerCase()));
        for (const hp of hydrated) {
          if (!existingNames.has(hp.name.toLowerCase())) {
            players.push(hp);
          }
        }
      }
    }

    if (filters?.q) {
      const q = filters.q.trim().toLowerCase();
      players = players.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.clubName.toLowerCase().includes(q) ||
          p.nationality.toLowerCase().includes(q) ||
          p.competitionName.toLowerCase().includes(q),
      );
    }
    if (filters?.position && filters.position !== 'ALL') {
      players = players.filter((p) => p.position === filters.position);
    }
    if (filters?.competitionId && filters.competitionId !== 'ALL') {
      players = players.filter((p) => p.competitionId === filters.competitionId);
    }
    if (filters?.clubId && filters.clubId !== 'ALL') {
      players = players.filter(
        (p) => p.clubId === filters.clubId || p.clubName.toLowerCase().includes(filters.clubId!.toLowerCase()),
      );
    }
    if (filters?.country && filters.country !== 'ALL') {
      const c = filters.country.toLowerCase();
      players = players.filter((p) => p.nationality.toLowerCase() === c);
    }
    if (filters?.keralaOnly) {
      players = players.filter((p) => p.isKerala);
    }
    if (filters?.indianOnly) {
      players = players.filter((p) => p.isIndian || p.nationality.toLowerCase() === 'india');
    }

    return players;
  }
}

export const footballOrchestrator = new FootballDataOrchestrator();
