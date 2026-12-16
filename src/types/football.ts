export type CoverageStatus =
  | 'live'
  | 'available'
  | 'historical'
  | 'limited'
  | 'unsupported';

export type Continent =
  | 'Europe'
  | 'Asia'
  | 'Africa'
  | 'North America'
  | 'South America'
  | 'Oceania'
  | 'Global';

export type CompetitionType = 'league' | 'cup' | 'continental' | 'international' | 'state';

export type PlayerPosition = 'GK' | 'DEF' | 'MID' | 'FWD';

export type FormationKey = '4-3-3' | '4-4-2' | '3-5-2' | '4-2-3-1' | '3-4-3';

export type NavView =
  | 'dashboard'
  | 'global'
  | 'indian'
  | 'kerala'
  | 'live'
  | 'clubs'
  | 'players'
  | 'best-xi'
  | 'friends'
  | 'competitions'
  | 'analyst'
  | 'admin';

export interface CompetitionInfo {
  id: string;
  name: string;
  shortName: string;
  country: string;
  continent: Continent;
  type: CompetitionType;
  governingBody: string;
  season: string;
  supportedSeasons: string[];
  provider: string;
  providerSlug?: string;
  coverageStatus: CoverageStatus;
  coverageNote: string;
  isIndian?: boolean;
  isKerala?: boolean;
  accentHex: string;
  lastUpdated?: string;
}

export interface ClubProfile {
  id: string;
  name: string;
  shortName: string;
  abbreviation?: string;
  crestUrl?: string;
  country: string;
  continent: Continent;
  competitionId: string;
  competitionName: string;
  stadium?: string;
  city?: string;
  manager?: string;
  founded?: number;
  leaguePosition?: number;
  played?: number;
  won?: number;
  drawn?: number;
  lost?: number;
  goalsFor?: number;
  goalsAgainst?: number;
  goalDifference?: number;
  points?: number;
  isKerala?: boolean;
  isIndian?: boolean;
  provider: string;
  coverageStatus: CoverageStatus;
  historySummary?: string;
  season?: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  photoUrl?: string;
  nationality: string;
  age?: number;
  dateOfBirth?: string;
  position: PlayerPosition;
  detailedPosition?: string;
  clubId: string;
  clubName: string;
  competitionId: string;
  competitionName: string;
  shirtNumber?: number;
  appearances?: number;
  goals?: number;
  assists?: number;
  cleanSheets?: number;
  saves?: number;
  fantasyPrice: number;
  careerHistory?: string[];
  isKerala?: boolean;
  isIndian?: boolean;
  provider: string;
  statsVerified: boolean;
  statsNotice?: string;
}

export interface StandingRow {
  rank: number;
  clubId: string;
  clubName: string;
  crestUrl?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form?: string;
}

export interface MatchEventItem {
  id: string;
  minute: string;
  type: 'goal' | 'own_goal' | 'penalty_goal' | 'yellow_card' | 'red_card' | 'substitution' | 'assist';
  teamSide: 'home' | 'away';
  playerName: string;
  secondaryPlayerName?: string;
  detail?: string;
}

export interface MatchTeamSide {
  id: string;
  name: string;
  shortName: string;
  crestUrl?: string;
  score: number | null;
  form?: string;
  winner?: boolean;
}

export interface MatchStatPair {
  label: string;
  homeValue: string;
  awayValue: string;
}

export interface MatchItem {
  id: string;
  competitionId: string;
  competitionName: string;
  status: 'live' | 'upcoming' | 'finished' | 'postponed' | 'cancelled';
  statusDetail: string;
  clock?: string;
  kickoffIso: string;
  venue?: string;
  homeTeam: MatchTeamSide;
  awayTeam: MatchTeamSide;
  events: MatchEventItem[];
  stats: MatchStatPair[];
  provider: string;
  lastUpdated: string;
  isDemo?: boolean;
}

export interface NewsArticle {
  id: string;
  headline: string;
  description: string;
  published: string;
  source: string;
  url?: string;
  competitionId?: string;
}

export interface ScoringRules {
  goalFwd: number;
  goalMid: number;
  goalDefGk: number;
  assist: number;
  cleanSheetDefGk: number;
  cleanSheetMid: number;
  appearance: number;
  savesPerPoint: number;
  yellowCard: number;
  redCard: number;
  captainMultiplier: number;
}

export const DEFAULT_SCORING_RULES: ScoringRules = {
  goalFwd: 4,
  goalMid: 5,
  goalDefGk: 6,
  assist: 3,
  cleanSheetDefGk: 4,
  cleanSheetMid: 1,
  appearance: 2,
  savesPerPoint: 3,
  yellowCard: -1,
  redCard: -3,
  captainMultiplier: 2,
};

export interface FantasySquadPlayer {
  slotIndex: number;
  slotLabel: string;
  position: PlayerPosition;
  playerId: string;
  playerName: string;
  clubId: string;
  clubName: string;
  competitionId: string;
  nationality: string;
  fantasyPrice: number;
  photoUrl?: string;
}

export interface PlayerScoreBreakdown {
  playerId: string;
  playerName: string;
  position: PlayerPosition;
  clubName: string;
  isCaptain: boolean;
  isViceCaptain: boolean;
  multiplierApplied: number;
  basePoints: number;
  totalPoints: number;
  status: 'pending' | 'provisional' | 'final';
  reasons: string[];
}

export interface ScoringCalculationResult {
  eventHash: string;
  status: 'pending' | 'provisional' | 'final';
  totalPoints: number;
  captainAppliedId: string | null;
  viceCaptainActivated: boolean;
  calculatedAt: string;
  isDemo: boolean;
  breakdown: PlayerScoreBreakdown[];
}

export interface UserPublicProfile {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  managerTitle: string;
  favoriteClub?: string;
  favoriteLeague?: string;
  level: number;
  xp: number;
  totalPoints: number;
  trophiesCount: number;
  achievements?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateAccount {
  uid: string;
  email: string;
  notificationsEnabled: boolean;
  preferredLeagueId?: string;
  updatedAt?: unknown;
}

export interface FriendRequestDoc {
  id: string;
  fromUid: string;
  fromUsername: string;
  fromDisplayName: string;
  toUid: string;
  toUsername: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FriendshipDoc {
  id: string;
  pairId: string;
  userA: string;
  userB: string;
  userAName: string;
  userBName: string;
  userAUsername: string;
  userBUsername: string;
  createdAt?: unknown;
}

export interface PrivateCompetitionDoc {
  id: string;
  name: string;
  description?: string;
  type:
    | 'friends_league'
    | 'weekly_battle'
    | 'monthly_championship'
    | 'season_championship'
    | 'head_to_head'
    | 'custom';
  ownerUid: string;
  ownerUsername: string;
  inviteCode: string;
  allowedCompetitionIds: string[];
  scoringRules: ScoringRules;
  startDate: string;
  endDate: string;
  entryDeadline: string;
  status: 'open' | 'locked' | 'live' | 'completed';
  memberCount: number;
  maxMembers: number;
  memberUids: string[];
  isPrivate: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompetitionMemberDoc {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  role: 'owner' | 'member';
  teamId?: string;
  teamName?: string;
  totalPoints: number;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface FantasyTeamDoc {
  id: string;
  ownerUid: string;
  ownerUsername: string;
  competitionId?: string;
  name: string;
  formation: FormationKey;
  players: FantasySquadPlayer[];
  captainId?: string;
  viceCaptainId?: string;
  budgetUsed?: number;
  budgetLimit?: number;
  isLocked: boolean;
  totalPoints: number;
  scoreStatus: 'pending' | 'provisional' | 'final';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationDoc {
  id: string;
  userId: string;
  type: 'friend_request' | 'league_invite' | 'score_update' | 'announcement';
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}

export interface PlatformConfigDoc {
  demoModeEnabled: boolean;
  announcementTitle?: string;
  announcementBody?: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface AdminAuditLogDoc {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  createdAt?: unknown;
}

export interface ReportedAccountDoc {
  id: string;
  reporterUid: string;
  reportedUid: string;
  reportedUsername: string;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed' | 'actioned';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProviderStatusInfo {
  id: string;
  name: string;
  tier: 'Free Keyless' | 'Optional Secret Key';
  connected: boolean;
  configured: boolean;
  requestsThisSession: number;
  cacheHits: number;
  rateLimitNote: string;
  lastSyncAt: string | null;
  lastError: string | null;
  supportedCompetitionCount: number;
}

export interface SyncLogItem {
  id: string;
  providerId: string;
  endpoint: string;
  status: 'ok' | 'error' | 'cached';
  durationMs: number;
  itemCount: number;
  timestamp: string;
  message?: string;
}
