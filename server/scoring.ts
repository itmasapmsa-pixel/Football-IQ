import crypto from 'crypto';
import type {
  FantasySquadPlayer,
  MatchItem,
  PlayerScoreBreakdown,
  ScoringCalculationResult,
  ScoringRules,
} from '../src/types/football.ts';
import { DEFAULT_SCORING_RULES } from '../src/types/football.ts';

function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
}

function namesMatch(playerName: string, eventPlayerName: string): boolean {
  const a = normalizeName(playerName);
  const b = normalizeName(eventPlayerName);
  if (!a || !b) return false;
  if (a === b) return true;
  const aParts = a.split(' ').filter(Boolean);
  const bParts = b.split(' ').filter(Boolean);
  const aLast = aParts[aParts.length - 1];
  const bLast = bParts[bParts.length - 1];
  return aLast.length >= 4 && aLast === bLast && aParts[0]?.[0] === bParts[0]?.[0];
}

export function calculateBestXIScores(params: {
  players: FantasySquadPlayer[];
  captainId?: string;
  viceCaptainId?: string;
  matches: MatchItem[];
  rules?: Partial<ScoringRules>;
  isDemo?: boolean;
}): ScoringCalculationResult {
  const rules: ScoringRules = { ...DEFAULT_SCORING_RULES, ...(params.rules || {}) };
  const isDemo = Boolean(params.isDemo);

  // Guard: never mix demo matches into real scoring or vice versa
  const eligibleMatches = params.matches.filter((m) => Boolean(m.isDemo) === isDemo);

  // Deduplicate events globally by event ID
  const dedupedEvents: Array<{ match: MatchItem; eventId: string; type: string; playerName: string; secondaryPlayerName?: string; minute: string }> = [];
  const seenEventIds = new Set<string>();

  for (const match of eligibleMatches) {
    if (match.status !== 'live' && match.status !== 'finished') continue;
    for (const ev of match.events) {
      if (seenEventIds.has(ev.id)) continue;
      seenEventIds.add(ev.id);
      dedupedEvents.push({
        match,
        eventId: ev.id,
        type: ev.type,
        playerName: ev.playerName,
        secondaryPlayerName: ev.secondaryPlayerName,
        minute: ev.minute,
      });
    }
  }

  // First pass: calculate base points and determine who appeared in a verified match
  const rawResults = params.players.map((p) => {
    const reasons: string[] = [];
    let basePoints = 0;

    // Find match involving player's club
    const clubMatch = eligibleMatches.find(
      (m) =>
        (m.status === 'live' || m.status === 'finished') &&
        (normalizeName(m.homeTeam.name) === normalizeName(p.clubName) ||
          normalizeName(m.awayTeam.name) === normalizeName(p.clubName) ||
          m.homeTeam.id === p.clubId ||
          m.awayTeam.id === p.clubId),
    );

    const playerEvents = dedupedEvents.filter(
      (ev) => namesMatch(p.playerName, ev.playerName) || (ev.secondaryPlayerName && namesMatch(p.playerName, ev.secondaryPlayerName)),
    );

    const appeared = Boolean(clubMatch) || playerEvents.length > 0;
    let status: 'pending' | 'provisional' | 'final' = 'pending';

    if (clubMatch) {
      status = clubMatch.status === 'finished' ? 'final' : 'provisional';
      basePoints += rules.appearance;
      reasons.push(`Appearance (+${rules.appearance})`);

      // Clean sheet check for GK / DEF / MID when finished
      const isHome =
        normalizeName(clubMatch.homeTeam.name) === normalizeName(p.clubName) || clubMatch.homeTeam.id === p.clubId;
      const conceded = isHome ? clubMatch.awayTeam.score : clubMatch.homeTeam.score;
      if (clubMatch.status === 'finished' && conceded === 0) {
        if (p.position === 'GK' || p.position === 'DEF') {
          basePoints += rules.cleanSheetDefGk;
          reasons.push(`Clean sheet (+${rules.cleanSheetDefGk})`);
        } else if (p.position === 'MID') {
          basePoints += rules.cleanSheetMid;
          reasons.push(`Midfield clean sheet (+${rules.cleanSheetMid})`);
        }
      }
    } else if (playerEvents.length > 0) {
      status = playerEvents.some((e) => e.match.status === 'live') ? 'provisional' : 'final';
      basePoints += rules.appearance;
      reasons.push(`Appearance (+${rules.appearance})`);
    } else {
      reasons.push('Pending verified match fixture');
    }

    for (const ev of playerEvents) {
      if (namesMatch(p.playerName, ev.playerName)) {
        if (ev.type === 'goal' || ev.type === 'penalty_goal') {
          const pts = p.position === 'FWD' ? rules.goalFwd : p.position === 'MID' ? rules.goalMid : rules.goalDefGk;
          basePoints += pts;
          reasons.push(`Goal ${ev.minute} (+${pts})`);
        } else if (ev.type === 'yellow_card') {
          basePoints += rules.yellowCard;
          reasons.push(`Yellow card ${ev.minute} (${rules.yellowCard})`);
        } else if (ev.type === 'red_card') {
          basePoints += rules.redCard;
          reasons.push(`Red card ${ev.minute} (${rules.redCard})`);
        }
      }
      if (ev.secondaryPlayerName && namesMatch(p.playerName, ev.secondaryPlayerName)) {
        basePoints += rules.assist;
        reasons.push(`Assist ${ev.minute} (+${rules.assist})`);
      }
    }

    return {
      player: p,
      appeared,
      basePoints,
      status,
      reasons,
    };
  });

  // Captain & Vice-Captain backup rule
  const captainEntry = rawResults.find((r) => r.player.playerId === params.captainId);
  const viceEntry = rawResults.find((r) => r.player.playerId === params.viceCaptainId);
  let captainAppliedId: string | null = null;
  let viceCaptainActivated = false;

  if (captainEntry && captainEntry.appeared) {
    captainAppliedId = captainEntry.player.playerId;
  } else if (viceEntry && viceEntry.appeared) {
    captainAppliedId = viceEntry.player.playerId;
    viceCaptainActivated = true;
  }

  const breakdown: PlayerScoreBreakdown[] = rawResults.map((r) => {
    const isCaptain = r.player.playerId === params.captainId;
    const isViceCaptain = r.player.playerId === params.viceCaptainId;
    const multiplierApplied = captainAppliedId === r.player.playerId ? rules.captainMultiplier : 1;
    const totalPoints = r.basePoints * multiplierApplied;
    const reasons = [...r.reasons];
    if (multiplierApplied > 1) {
      reasons.push(
        viceCaptainActivated
          ? `Vice-Captain backup active (${multiplierApplied}×)`
          : `Captain multiplier (${multiplierApplied}×)`,
      );
    }

    return {
      playerId: r.player.playerId,
      playerName: r.player.playerName,
      position: r.player.position,
      clubName: r.player.clubName,
      isCaptain,
      isViceCaptain,
      multiplierApplied,
      basePoints: r.basePoints,
      totalPoints,
      status: r.status,
      reasons,
    };
  });

  const totalPoints = breakdown.reduce((sum, item) => sum + item.totalPoints, 0);
  const overallStatus: 'pending' | 'provisional' | 'final' = breakdown.every((b) => b.status === 'pending')
    ? 'pending'
    : breakdown.some((b) => b.status === 'provisional')
      ? 'provisional'
      : 'final';

  // Deterministic SHA-256 hash for reproducible scoring audit
  const hashInput = JSON.stringify({
    isDemo,
    captainId: params.captainId || null,
    viceCaptainId: params.viceCaptainId || null,
    players: params.players.map((p) => p.playerId).sort(),
    events: dedupedEvents.map((e) => e.eventId).sort(),
    rules,
  });
  const eventHash = crypto.createHash('sha256').update(hashInput).digest('hex').slice(0, 24);

  return {
    eventHash,
    status: overallStatus,
    totalPoints,
    captainAppliedId,
    viceCaptainActivated,
    calculatedAt: new Date().toISOString(),
    isDemo,
    breakdown,
  };
}
