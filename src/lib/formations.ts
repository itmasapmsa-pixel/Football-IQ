import type { FantasySquadPlayer, FormationKey, PlayerPosition } from '../types/football.ts';

export interface FormationSlot {
  slotIndex: number;
  label: string;
  position: PlayerPosition;
  x: number; // percentage 0..100 (left to right)
  y: number; // percentage 0..100 (top attacking -> bottom GK)
}

export const DEFAULT_BUDGET_LIMIT = 100.0;

export const FORMATIONS: Record<FormationKey, FormationSlot[]> = {
  '4-3-3': [
    { slotIndex: 0, label: 'GK', position: 'GK', x: 50, y: 89 },
    { slotIndex: 1, label: 'LB', position: 'DEF', x: 16, y: 71 },
    { slotIndex: 2, label: 'LCB', position: 'DEF', x: 38, y: 74 },
    { slotIndex: 3, label: 'RCB', position: 'DEF', x: 62, y: 74 },
    { slotIndex: 4, label: 'RB', position: 'DEF', x: 84, y: 71 },
    { slotIndex: 5, label: 'LCM', position: 'MID', x: 25, y: 49 },
    { slotIndex: 6, label: 'CDM', position: 'MID', x: 50, y: 54 },
    { slotIndex: 7, label: 'RCM', position: 'MID', x: 75, y: 49 },
    { slotIndex: 8, label: 'LW', position: 'FWD', x: 20, y: 22 },
    { slotIndex: 9, label: 'ST', position: 'FWD', x: 50, y: 16 },
    { slotIndex: 10, label: 'RW', position: 'FWD', x: 80, y: 22 },
  ],
  '4-4-2': [
    { slotIndex: 0, label: 'GK', position: 'GK', x: 50, y: 89 },
    { slotIndex: 1, label: 'LB', position: 'DEF', x: 16, y: 71 },
    { slotIndex: 2, label: 'LCB', position: 'DEF', x: 38, y: 74 },
    { slotIndex: 3, label: 'RCB', position: 'DEF', x: 62, y: 74 },
    { slotIndex: 4, label: 'RB', position: 'DEF', x: 84, y: 71 },
    { slotIndex: 5, label: 'LM', position: 'MID', x: 16, y: 46 },
    { slotIndex: 6, label: 'LCM', position: 'MID', x: 39, y: 51 },
    { slotIndex: 7, label: 'RCM', position: 'MID', x: 61, y: 51 },
    { slotIndex: 8, label: 'RM', position: 'MID', x: 84, y: 46 },
    { slotIndex: 9, label: 'LS', position: 'FWD', x: 35, y: 20 },
    { slotIndex: 10, label: 'RS', position: 'FWD', x: 65, y: 20 },
  ],
  '3-5-2': [
    { slotIndex: 0, label: 'GK', position: 'GK', x: 50, y: 89 },
    { slotIndex: 1, label: 'LCB', position: 'DEF', x: 24, y: 73 },
    { slotIndex: 2, label: 'CB', position: 'DEF', x: 50, y: 75 },
    { slotIndex: 3, label: 'RCB', position: 'DEF', x: 76, y: 73 },
    { slotIndex: 4, label: 'LWB', position: 'MID', x: 14, y: 48 },
    { slotIndex: 5, label: 'LCM', position: 'MID', x: 34, y: 51 },
    { slotIndex: 6, label: 'CAM', position: 'MID', x: 50, y: 39 },
    { slotIndex: 7, label: 'RCM', position: 'MID', x: 66, y: 51 },
    { slotIndex: 8, label: 'RWB', position: 'MID', x: 86, y: 48 },
    { slotIndex: 9, label: 'LS', position: 'FWD', x: 35, y: 19 },
    { slotIndex: 10, label: 'RS', position: 'FWD', x: 65, y: 19 },
  ],
  '4-2-3-1': [
    { slotIndex: 0, label: 'GK', position: 'GK', x: 50, y: 89 },
    { slotIndex: 1, label: 'LB', position: 'DEF', x: 16, y: 72 },
    { slotIndex: 2, label: 'LCB', position: 'DEF', x: 38, y: 75 },
    { slotIndex: 3, label: 'RCB', position: 'DEF', x: 62, y: 75 },
    { slotIndex: 4, label: 'RB', position: 'DEF', x: 84, y: 72 },
    { slotIndex: 5, label: 'LDM', position: 'MID', x: 36, y: 56 },
    { slotIndex: 6, label: 'RDM', position: 'MID', x: 64, y: 56 },
    { slotIndex: 7, label: 'LAM', position: 'MID', x: 20, y: 36 },
    { slotIndex: 8, label: 'CAM', position: 'MID', x: 50, y: 35 },
    { slotIndex: 9, label: 'RAM', position: 'MID', x: 80, y: 36 },
    { slotIndex: 10, label: 'ST', position: 'FWD', x: 50, y: 16 },
  ],
  '3-4-3': [
    { slotIndex: 0, label: 'GK', position: 'GK', x: 50, y: 89 },
    { slotIndex: 1, label: 'LCB', position: 'DEF', x: 24, y: 73 },
    { slotIndex: 2, label: 'CB', position: 'DEF', x: 50, y: 75 },
    { slotIndex: 3, label: 'RCB', position: 'DEF', x: 76, y: 73 },
    { slotIndex: 4, label: 'LM', position: 'MID', x: 16, y: 48 },
    { slotIndex: 5, label: 'LCM', position: 'MID', x: 39, y: 51 },
    { slotIndex: 6, label: 'RCM', position: 'MID', x: 61, y: 51 },
    { slotIndex: 7, label: 'RM', position: 'MID', x: 84, y: 48 },
    { slotIndex: 8, label: 'LW', position: 'FWD', x: 20, y: 22 },
    { slotIndex: 9, label: 'ST', position: 'FWD', x: 50, y: 16 },
    { slotIndex: 10, label: 'RW', position: 'FWD', x: 80, y: 22 },
  ],
};

export const FORMATION_KEYS: FormationKey[] = ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1', '3-4-3'];

export function computeBudgetUsed(players: FantasySquadPlayer[]): number {
  return Number(players.reduce((sum, p) => sum + (Number(p.fantasyPrice) || 0), 0).toFixed(1));
}

export function validateBestXISquad(
  players: FantasySquadPlayer[],
  formation: FormationKey,
  captainId?: string,
  viceCaptainId?: string,
  budgetLimit = DEFAULT_BUDGET_LIMIT,
  allowedCompetitionIds?: string[],
): string[] {
  const issues: string[] = [];
  const slots = FORMATIONS[formation];

  if (players.length < 11) {
    issues.push(`Select all 11 starting players (${players.length}/11 filled).`);
  }

  const seenIds = new Set<string>();
  for (const p of players) {
    if (seenIds.has(p.playerId)) {
      issues.push(`Duplicate player detected: ${p.playerName}.`);
    }
    seenIds.add(p.playerId);

    const slot = slots.find((s) => s.slotIndex === p.slotIndex);
    if (slot && slot.position !== p.position) {
      issues.push(`${p.playerName} (${p.position}) does not match ${slot.label} (${slot.position}).`);
    }

    if (allowedCompetitionIds && allowedCompetitionIds.length > 0 && !allowedCompetitionIds.includes(p.competitionId)) {
      issues.push(`${p.playerName} is outside the league's allowed competitions.`);
    }
  }

  const used = computeBudgetUsed(players);
  if (used > budgetLimit) {
    issues.push(`Budget exceeded: £${used.toFixed(1)}M / £${budgetLimit.toFixed(1)}M.`);
  }

  if (players.length === 11) {
    if (!captainId || !seenIds.has(captainId)) {
      issues.push('Assign a Captain (2× points) from your starting XI.');
    }
    if (!viceCaptainId || !seenIds.has(viceCaptainId)) {
      issues.push('Assign a Vice-Captain backup from your starting XI.');
    }
    if (captainId && viceCaptainId && captainId === viceCaptainId) {
      issues.push('Captain and Vice-Captain must be two different players.');
    }
  }

  return issues;
}
