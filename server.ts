import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { footballOrchestrator } from './server/providers.ts';
import {
  COMPETITIONS_REGISTRY,
  KERALA_FOOTBALL_HERITAGE,
  VERIFIED_CLUBS_REGISTRY,
  getDemoSandboxMatches,
} from './server/registry.ts';
import { calculateBestXIScores } from './server/scoring.ts';
import type { FantasySquadPlayer, ScoringRules } from './src/types/football.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // ─── Health ───────────────────────────────────────────────────────────────
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // ─── Competitions Directory ───────────────────────────────────────────────
  app.get('/api/competitions', (req, res) => {
    const continent = typeof req.query.continent === 'string' ? req.query.continent : '';
    const country = typeof req.query.country === 'string' ? req.query.country : '';
    const type = typeof req.query.type === 'string' ? req.query.type : '';
    const coverage = typeof req.query.coverage === 'string' ? req.query.coverage : '';
    const scope = typeof req.query.scope === 'string' ? req.query.scope : '';

    let items = footballOrchestrator.getCompetitions();
    if (scope === 'indian') items = items.filter((c) => c.isIndian);
    if (scope === 'kerala') items = items.filter((c) => c.isKerala);
    if (continent && continent !== 'ALL') items = items.filter((c) => c.continent === continent);
    if (country && country !== 'ALL') items = items.filter((c) => c.country.toLowerCase() === country.toLowerCase());
    if (type && type !== 'ALL') items = items.filter((c) => c.type === type);
    if (coverage && coverage !== 'ALL') items = items.filter((c) => c.coverageStatus === coverage);

    res.json({ competitions: items, timestamp: new Date().toISOString() });
  });

  app.get('/api/competitions/:id', async (req, res) => {
    const compId = String(req.params.id || '').trim();
    const comp = footballOrchestrator.getCompetitionById(compId);
    if (!comp) {
      res.status(404).json({ error: 'Competition not found.' });
      return;
    }

    const [scoreboard, standingsRes, clubs, players, news] = await Promise.all([
      footballOrchestrator.fetchScoreboard(comp),
      footballOrchestrator.fetchStandings(comp),
      footballOrchestrator.fetchClubsForCompetition(comp),
      footballOrchestrator.fetchPlayers({ competitionId: comp.id }),
      comp.providerSlug ? footballOrchestrator.fetchNews(comp.providerSlug) : Promise.resolve([]),
    ]);

    res.json({
      competition: comp,
      matches: scoreboard.matches,
      standings: standingsRes.standings,
      standingsNotice: standingsRes.notice,
      clubs,
      players,
      news,
      lastUpdated: scoreboard.lastUpdated,
    });
  });

  // ─── Live Football Match Centre ───────────────────────────────────────────
  app.get('/api/matches', async (req, res) => {
    const competitionId = typeof req.query.competitionId === 'string' ? req.query.competitionId : '';
    const demoRequested = req.query.demo === 'true';

    if (demoRequested) {
      const demoMatches = getDemoSandboxMatches();
      res.json({
        matches: competitionId ? demoMatches.filter((m) => m.competitionId === competitionId) : demoMatches,
        lastUpdated: new Date().toISOString(),
        sourcesChecked: ['DEMO SANDBOX'],
        isDemo: true,
      });
      return;
    }

    if (competitionId && competitionId !== 'ALL') {
      const comp = footballOrchestrator.getCompetitionById(competitionId);
      if (!comp) {
        res.status(404).json({ error: 'Unknown competition.' });
        return;
      }
      const scoreboard = await footballOrchestrator.fetchScoreboard(comp);
      res.json({
        matches: scoreboard.matches,
        lastUpdated: scoreboard.lastUpdated,
        sourcesChecked: [comp.shortName],
        notice: scoreboard.error,
        isDemo: false,
      });
      return;
    }

    const feed = await footballOrchestrator.fetchGlobalLiveFeed();
    res.json({ ...feed, isDemo: false });
  });

  // ─── Clubs & Players Database ─────────────────────────────────────────────
  app.get('/api/clubs', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const continent = typeof req.query.continent === 'string' ? req.query.continent : '';
    const competitionId = typeof req.query.competitionId === 'string' ? req.query.competitionId : '';
    const scope = typeof req.query.scope === 'string' ? req.query.scope : '';

    let clubs = await footballOrchestrator.fetchAllClubs();
    if (scope === 'indian') clubs = clubs.filter((c) => c.isIndian);
    if (scope === 'kerala') clubs = clubs.filter((c) => c.isKerala);
    if (continent && continent !== 'ALL') clubs = clubs.filter((c) => c.continent === continent);
    if (competitionId && competitionId !== 'ALL') clubs = clubs.filter((c) => c.competitionId === competitionId);
    if (q) {
      clubs = clubs.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.country.toLowerCase().includes(q) ||
          c.competitionName.toLowerCase().includes(q) ||
          (c.city && c.city.toLowerCase().includes(q)),
      );
    }

    res.json({ clubs, total: clubs.length, timestamp: new Date().toISOString() });
  });

  app.get('/api/clubs/:id', async (req, res) => {
    const clubId = String(req.params.id || '').trim();
    const clubs = await footballOrchestrator.fetchAllClubs();
    const club = clubs.find((c) => c.id === clubId);
    if (!club) {
      res.status(404).json({ error: 'Club not found.' });
      return;
    }

    const comp = footballOrchestrator.getCompetitionById(club.competitionId);
    const [players, scoreboard, standingsRes] = await Promise.all([
      footballOrchestrator.fetchPlayers({ clubId: club.id, competitionId: club.competitionId }),
      comp ? footballOrchestrator.fetchScoreboard(comp) : Promise.resolve({ matches: [], lastUpdated: new Date().toISOString() }),
      comp ? footballOrchestrator.fetchStandings(comp) : Promise.resolve({ standings: [], lastUpdated: new Date().toISOString() }),
    ]);

    const clubMatches = scoreboard.matches.filter(
      (m) =>
        m.homeTeam.id === club.id ||
        m.awayTeam.id === club.id ||
        m.homeTeam.name.toLowerCase() === club.name.toLowerCase() ||
        m.awayTeam.name.toLowerCase() === club.name.toLowerCase(),
    );

    const standing = standingsRes.standings.find(
      (s) => s.clubId === club.id || s.clubName.toLowerCase() === club.name.toLowerCase(),
    );

    res.json({
      club: standing
        ? {
            ...club,
            leaguePosition: standing.rank,
            played: standing.played,
            won: standing.won,
            drawn: standing.drawn,
            lost: standing.lost,
            goalsFor: standing.goalsFor,
            goalsAgainst: standing.goalsAgainst,
            goalDifference: standing.goalDifference,
            points: standing.points,
          }
        : club,
      competition: comp || null,
      players,
      matches: clubMatches,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/players', async (req, res) => {
    const players = await footballOrchestrator.fetchPlayers({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      position: typeof req.query.position === 'string' ? req.query.position : undefined,
      competitionId: typeof req.query.competitionId === 'string' ? req.query.competitionId : undefined,
      clubId: typeof req.query.clubId === 'string' ? req.query.clubId : undefined,
      country: typeof req.query.country === 'string' ? req.query.country : undefined,
      keralaOnly: req.query.scope === 'kerala',
      indianOnly: req.query.scope === 'indian',
    });

    res.json({ players, total: players.length, timestamp: new Date().toISOString() });
  });

  // ─── Dedicated Kerala Football Centre ─────────────────────────────────────
  app.get('/api/kerala', async (_req, res) => {
    const slkComp = footballOrchestrator.getCompetitionById('in_slk')!;
    const islComp = footballOrchestrator.getCompetitionById('in_isl')!;
    const keralaComps = COMPETITIONS_REGISTRY.filter((c) => c.isKerala);
    const slkClubs = VERIFIED_CLUBS_REGISTRY.filter((c) => c.competitionId === 'in_slk');
    const otherKeralaClubs = VERIFIED_CLUBS_REGISTRY.filter((c) => c.isKerala && c.competitionId !== 'in_slk');

    const [keralaPlayers, islScoreboard, islStandings, islNews] = await Promise.all([
      footballOrchestrator.fetchPlayers({ keralaOnly: true }),
      footballOrchestrator.fetchScoreboard(islComp),
      footballOrchestrator.fetchStandings(islComp),
      footballOrchestrator.fetchNews('ind.1'),
    ]);

    const keralaBlastersMatches = islScoreboard.matches.filter(
      (m) =>
        m.homeTeam.name.toLowerCase().includes('kerala') ||
        m.awayTeam.name.toLowerCase().includes('kerala'),
    );

    res.json({
      slkCompetition: slkComp,
      competitions: keralaComps,
      slkClubs,
      keralaClubs: [...slkClubs, ...otherKeralaClubs],
      players: keralaPlayers,
      keralaBlastersMatches,
      islStandings: islStandings.standings,
      news: islNews,
      heritage: KERALA_FOOTBALL_HERITAGE,
      lastUpdated: islScoreboard.lastUpdated,
    });
  });

  // ─── Universal Command Centre Search ──────────────────────────────────────
  app.get('/api/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 1 || q.length > 80) {
      res.json({ players: [], clubs: [], competitions: [], countries: [], matches: [] });
      return;
    }

    const lower = q.toLowerCase();
    const [players, allClubs, liveFeed] = await Promise.all([
      footballOrchestrator.fetchPlayers({ q }),
      footballOrchestrator.fetchAllClubs(),
      footballOrchestrator.fetchGlobalLiveFeed(),
    ]);

    const clubs = allClubs
      .filter(
        (c) =>
          c.name.toLowerCase().includes(lower) ||
          c.country.toLowerCase().includes(lower) ||
          c.competitionName.toLowerCase().includes(lower) ||
          (c.city && c.city.toLowerCase().includes(lower)),
      )
      .slice(0, 12);

    const competitions = COMPETITIONS_REGISTRY.filter(
      (c) =>
        c.name.toLowerCase().includes(lower) ||
        c.shortName.toLowerCase().includes(lower) ||
        c.country.toLowerCase().includes(lower) ||
        c.continent.toLowerCase().includes(lower),
    ).slice(0, 12);

    const countrySet = new Set<string>();
    for (const c of COMPETITIONS_REGISTRY) {
      if (c.country.toLowerCase().includes(lower)) countrySet.add(c.country);
    }
    for (const p of players) {
      if (p.nationality.toLowerCase().includes(lower)) countrySet.add(p.nationality);
    }

    const matches = liveFeed.matches
      .filter(
        (m) =>
          m.homeTeam.name.toLowerCase().includes(lower) ||
          m.awayTeam.name.toLowerCase().includes(lower) ||
          m.competitionName.toLowerCase().includes(lower),
      )
      .slice(0, 8);

    res.json({
      query: q,
      players: players.slice(0, 15),
      clubs,
      competitions,
      countries: Array.from(countrySet).slice(0, 10),
      matches,
      timestamp: new Date().toISOString(),
    });
  });

  // ─── Reproducible Server-Side Fantasy Scoring Engine ──────────────────────
  app.post('/api/scoring/calculate', async (req, res) => {
    const body = req.body as {
      players?: FantasySquadPlayer[];
      captainId?: string;
      viceCaptainId?: string;
      rules?: Partial<ScoringRules>;
      isDemo?: boolean;
    };

    if (!Array.isArray(body?.players) || body.players.length === 0 || body.players.length > 15) {
      res.status(400).json({ error: 'Provide between 1 and 15 valid Best XI players to score.' });
      return;
    }

    const isDemo = Boolean(body.isDemo);
    const matches = isDemo
      ? getDemoSandboxMatches()
      : (await footballOrchestrator.fetchGlobalLiveFeed()).matches;

    const result = calculateBestXIScores({
      players: body.players,
      captainId: typeof body.captainId === 'string' ? body.captainId : undefined,
      viceCaptainId: typeof body.viceCaptainId === 'string' ? body.viceCaptainId : undefined,
      matches,
      rules: body.rules,
      isDemo,
    });

    res.json(result);
  });

  // ─── Secure Server-Side Gemini AI Football Analyst ────────────────────────
  app.post('/api/ai/analyze', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI Football Analyst is waiting for GEMINI_API_KEY in server secrets.',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const mode = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'general';
    const context = typeof req.body?.context === 'string' ? req.body.context.slice(0, 4000) : '';

    if (!prompt || prompt.length > 1200) {
      res.status(400).json({ error: 'Please provide a football analysis question (1–1200 characters).' });
      return;
    }

    try {
      // Pull concise live snapshot to ground analysis strictly in real database/provider facts
      const feed = await footballOrchestrator.fetchGlobalLiveFeed();
      const liveSummary = feed.matches
        .slice(0, 12)
        .map(
          (m) =>
            `[${m.competitionName}] ${m.homeTeam.name} ${m.homeTeam.score ?? '-'} vs ${m.awayTeam.score ?? '-'} ${m.awayTeam.name} (${m.statusDetail})`,
        )
        .join('\n');

      const systemInstruction = `You are the FOOTBALL IQ Tactical Analyst—an elite, concise, evidence-grounded football analyst.
Rules:
1. Ground your analysis strictly in the verified database & live feed context supplied below plus well-established football tactical principles.
2. NEVER present predictions, projections, or tactical opinions as confirmed match results or facts.
3. Never invent fake scores, fake season statistics, or fabricated transfer news. If current live stats are not in the supplied context, state that transparently.
4. Respect Indian football competition identities: I-League and Indian Football League (IFL) are distinct entities, and Super League Kerala (SLK) has 6 official franchises (Calicut FC, Forca Kochi FC, Kannur Warriors FC, Malappuram FC, Thiruvananthapuram Kombans FC, Thrissur Magic FC).
5. Structure responses cleanly with short headings and crisp bullet points (180–350 words). End with a brief 1-line analytical disclaimer noting projections are not guaranteed outcomes.`;

      const fullInput = [
        `Analysis Mode: ${mode}`,
        liveSummary ? `Current Verified Match Feed Snapshot:\n${liveSummary}` : 'Current Verified Match Feed Snapshot: No active matches in window.',
        context ? `Additional Selected Entity Context:\n${context}` : '',
        `Manager Question:\n${prompt}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: fullInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'AI Analyst returned an empty response. Please try again.' });
        return;
      }

      res.json({
        analysis: answer,
        model: 'gemini-4-hydrogen',
        groundedMatchCount: Math.min(feed.matches.length, 12),
        generatedAt: new Date().toISOString(),
        disclaimer: 'AI tactical analysis is for informational and fantasy insights only—not confirmed results.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI request failed';
      res.status(500).json({ error: `AI Football Analyst error: ${msg}` });
    }
  });

  // ─── Admin Provider Telemetry & Coverage Matrix ───────────────────────────
  app.get('/api/admin/providers', (_req, res) => {
    const status = footballOrchestrator.getProviderStatuses();
    const coverageMatrix = COMPETITIONS_REGISTRY.map((c) => ({
      id: c.id,
      name: c.name,
      country: c.country,
      continent: c.continent,
      provider: c.provider,
      coverageStatus: c.coverageStatus,
      season: c.season,
      coverageNote: c.coverageNote,
      isIndian: Boolean(c.isIndian),
      isKerala: Boolean(c.isKerala),
    }));
    res.json({
      ...status,
      coverageMatrix,
      serverUptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // ─── Vite Dev Middleware or Production Static Bundle ──────────────────────
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FOOTBALL IQ server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FOOTBALL IQ server:', err);
  process.exit(1);
});
