import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Crown,
  Plus,
  Save,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { PlayerAvatar, SkeletonList } from '../components/SharedUI.tsx';
import {
  DEFAULT_BUDGET_LIMIT,
  FORMATION_KEYS,
  FORMATIONS,
  computeBudgetUsed,
  validateBestXISquad,
  type FormationSlot,
} from '../lib/formations.ts';
import { deleteFantasyTeam, saveFantasyTeam } from '../lib/firebase.ts';
import type {
  FantasySquadPlayer,
  FantasyTeamDoc,
  FormationKey,
  PlayerProfile,
  PrivateCompetitionDoc,
  ScoringCalculationResult,
  UserPublicProfile,
} from '../types/football.ts';

interface BestXIStudioViewProps {
  profile: UserPublicProfile | null;
  teams: FantasyTeamDoc[];
  competitions: PrivateCompetitionDoc[];
  demoModeEnabled: boolean;
  onGoogleSignIn: () => void;
  onAskAnalyst: (prompt: string, context: string) => void;
}

export function BestXIStudioView({
  profile,
  teams,
  competitions,
  demoModeEnabled,
  onGoogleSignIn,
  onAskAnalyst,
}: BestXIStudioViewProps) {
  const [pool, setPool] = useState<PlayerProfile[]>([]);
  const [loadingPool, setLoadingPool] = useState(true);

  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState('My Global Best XI');
  const [formation, setFormation] = useState<FormationKey>('4-3-3');
  const [squad, setSquad] = useState<FantasySquadPlayer[]>([]);
  const [captainId, setCaptainId] = useState<string>('');
  const [viceCaptainId, setViceCaptainId] = useState<string>('');
  const [linkedCompId, setLinkedCompId] = useState<string>('');

  const [pickerSlot, setPickerSlot] = useState<FormationSlot | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerScope, setPickerScope] = useState<'ALL' | 'indian' | 'kerala'>('ALL');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const [scoring, setScoring] = useState(false);
  const [scoreInDemo, setScoreInDemo] = useState(false);
  const [scoreResult, setScoreResult] = useState<ScoringCalculationResult | null>(null);

  useEffect(() => {
    if (!demoModeEnabled) setScoreInDemo(false);
  }, [demoModeEnabled]);

  useEffect(() => {
    let mounted = true;
    setLoadingPool(true);
    fetch('/api/players')
      .then((r) => (r.ok ? r.json() : { players: [] }))
      .then((d) => {
        if (mounted) setPool(d.players || []);
      })
      .finally(() => {
        if (mounted) setLoadingPool(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-load first saved team once if nothing loaded yet
  useEffect(() => {
    if (!activeTeamId && teams.length > 0 && squad.length === 0) {
      const first = teams[0];
      setActiveTeamId(first.id);
      setTeamName(first.name);
      setFormation(first.formation);
      setSquad(first.players || []);
      setCaptainId(first.captainId || '');
      setViceCaptainId(first.viceCaptainId || '');
      setLinkedCompId(first.competitionId || '');
    }
  }, [teams, activeTeamId, squad.length]);

  const slots = FORMATIONS[formation];
  const budgetUsed = useMemo(() => computeBudgetUsed(squad), [squad]);
  const budgetRemaining = Number((DEFAULT_BUDGET_LIMIT - budgetUsed).toFixed(1));

  const linkedCompetition = competitions.find((c) => c.id === linkedCompId) || null;
  const validationIssues = useMemo(
    () =>
      validateBestXISquad(
        squad,
        formation,
        captainId,
        viceCaptainId,
        DEFAULT_BUDGET_LIMIT,
        linkedCompetition?.allowedCompetitionIds,
      ),
    [squad, formation, captainId, viceCaptainId, linkedCompetition],
  );

  const selectedIds = useMemo(() => new Set(squad.map((p) => p.playerId)), [squad]);

  const handleLoadTeam = (team: FantasyTeamDoc) => {
    setActiveTeamId(team.id);
    setTeamName(team.name);
    setFormation(team.formation);
    setSquad(team.players || []);
    setCaptainId(team.captainId || '');
    setViceCaptainId(team.viceCaptainId || '');
    setLinkedCompId(team.competitionId || '');
    setScoreResult(null);
    setSaveMessage('');
    setSaveError('');
  };

  const handleNewTeam = () => {
    setActiveTeamId(null);
    setTeamName(`Best XI #${teams.length + 1}`);
    setFormation('4-3-3');
    setSquad([]);
    setCaptainId('');
    setViceCaptainId('');
    setLinkedCompId('');
    setScoreResult(null);
    setSaveMessage('');
    setSaveError('');
  };

  const handleFormationChange = (nextFormation: FormationKey) => {
    setFormation(nextFormation);
    const nextSlots = FORMATIONS[nextFormation];
    // Re-map existing players cleanly by position
    const remaining = [...squad];
    const remapped: FantasySquadPlayer[] = [];

    for (const slot of nextSlots) {
      const matchIdx = remaining.findIndex((p) => p.position === slot.position);
      if (matchIdx !== -1) {
        const [picked] = remaining.splice(matchIdx, 1);
        remapped.push({ ...picked, slotIndex: slot.slotIndex, slotLabel: slot.label });
      }
    }
    setSquad(remapped);
    const keptIds = new Set(remapped.map((p) => p.playerId));
    if (captainId && !keptIds.has(captainId)) setCaptainId('');
    if (viceCaptainId && !keptIds.has(viceCaptainId)) setViceCaptainId('');
  };

  const handleAssignPlayer = (slot: FormationSlot, player: PlayerProfile) => {
    const nextEntry: FantasySquadPlayer = {
      slotIndex: slot.slotIndex,
      slotLabel: slot.label,
      position: slot.position,
      playerId: player.id,
      playerName: player.name,
      clubId: player.clubId,
      clubName: player.clubName,
      competitionId: player.competitionId,
      nationality: player.nationality,
      fantasyPrice: player.fantasyPrice,
      photoUrl: player.photoUrl,
    };

    const nextSquad = squad.filter(
      (p) => p.slotIndex !== slot.slotIndex && p.playerId !== player.id,
    );
    nextSquad.push(nextEntry);
    nextSquad.sort((a, b) => a.slotIndex - b.slotIndex);
    setSquad(nextSquad);

    if (!captainId) setCaptainId(player.id);
    else if (!viceCaptainId && captainId !== player.id) setViceCaptainId(player.id);

    setPickerSlot(null);
    setPickerSearch('');
  };

  const handleRemoveSlot = (slotIndex: number) => {
    const removed = squad.find((p) => p.slotIndex === slotIndex);
    setSquad((prev) => prev.filter((p) => p.slotIndex !== slotIndex));
    if (removed && captainId === removed.playerId) setCaptainId('');
    if (removed && viceCaptainId === removed.playerId) setViceCaptainId('');
  };

  const handleAutoBuildValidXI = () => {
    if (pool.length === 0) return;
    const picked: FantasySquadPlayer[] = [];
    const used = new Set<string>();
    let runningBudget = 0;

    for (const slot of slots) {
      const candidates = pool
        .filter((p) => p.position === slot.position && !used.has(p.id))
        .filter(
          (p) =>
            !linkedCompetition ||
            linkedCompetition.allowedCompetitionIds.includes(p.competitionId),
        )
        .sort((a, b) => a.fantasyPrice - b.fantasyPrice);

      // Pick a balanced player that keeps remaining slots affordable (avg ~7.5M reserve)
      const slotsLeftAfter = 10 - picked.length;
      const maxForThisSlot = DEFAULT_BUDGET_LIMIT - runningBudget - slotsLeftAfter * 5.2;
      const affordable = candidates.filter((c) => c.fantasyPrice <= maxForThisSlot);
      const chosen =
        affordable.length > 0
          ? affordable[Math.min(affordable.length - 1, Math.floor(affordable.length * 0.65))]
          : candidates[0];

      if (chosen) {
        used.add(chosen.id);
        runningBudget += chosen.fantasyPrice;
        picked.push({
          slotIndex: slot.slotIndex,
          slotLabel: slot.label,
          position: slot.position,
          playerId: chosen.id,
          playerName: chosen.name,
          clubId: chosen.clubId,
          clubName: chosen.clubName,
          competitionId: chosen.competitionId,
          nationality: chosen.nationality,
          fantasyPrice: chosen.fantasyPrice,
          photoUrl: chosen.photoUrl,
        });
      }
    }

    setSquad(picked);
    if (picked.length > 0) setCaptainId(picked[picked.length - 1].playerId);
    if (picked.length > 1) setViceCaptainId(picked[picked.length - 2].playerId);
    setScoreResult(null);
  };

  const handleSaveTeam = async () => {
    if (!profile) {
      onGoogleSignIn();
      return;
    }
    setSaveError('');
    setSaveMessage('');
    if (teamName.trim().length < 2) {
      setSaveError('Enter a team name (at least 2 characters).');
      return;
    }
    if (validationIssues.length > 0) {
      setSaveError(validationIssues[0]);
      return;
    }

    setSaving(true);
    try {
      const savedId = await saveFantasyTeam(profile, {
        existingTeamId: activeTeamId || undefined,
        name: teamName,
        formation,
        players: squad,
        captainId,
        viceCaptainId,
        budgetUsed,
        budgetLimit: DEFAULT_BUDGET_LIMIT,
        competitionId: linkedCompId || undefined,
      });
      setActiveTeamId(savedId);
      setSaveMessage('Best XI saved securely to your manager profile.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save team.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteActiveTeam = async () => {
    if (!activeTeamId) return;
    await deleteFantasyTeam(activeTeamId);
    handleNewTeam();
  };

  const handleCalculatePoints = async () => {
    if (squad.length === 0) return;
    setScoring(true);
    setSaveError('');
    try {
      const res = await fetch('/api/scoring/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          players: squad,
          captainId,
          viceCaptainId,
          rules: linkedCompetition?.scoringRules,
          isDemo: demoModeEnabled && scoreInDemo,
        }),
      });
      if (!res.ok) throw new Error('Scoring engine returned an error.');
      const data = (await res.json()) as ScoringCalculationResult;
      setScoreResult(data);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not calculate scores.');
    } finally {
      setScoring(false);
    }
  };

  const pickerCandidates = useMemo(() => {
    if (!pickerSlot) return [];
    const q = pickerSearch.trim().toLowerCase();
    return pool.filter((p) => {
      if (p.position !== pickerSlot.position) return false;
      if (pickerScope === 'indian' && !p.isIndian) return false;
      if (pickerScope === 'kerala' && !p.isKerala) return false;
      if (
        linkedCompetition &&
        !linkedCompetition.allowedCompetitionIds.includes(p.competitionId)
      ) {
        return false;
      }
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
  }, [pool, pickerSlot, pickerSearch, pickerScope, linkedCompetition]);

  return (
    <div className="space-y-6 pb-8">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#A3E635] font-semibold">
            Tactical Squad Studio
          </div>
          <h1 className="font-display text-4xl uppercase text-white mt-1">
            Best XI Pitch Builder & Live Scorer
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Tap any position on the pitch to pick real players, set your Captain (2×) & Vice-Captain, save to Firestore, and run reproducible matchday scoring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoBuildValidXI}
            disabled={loadingPool}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.05] border border-white/10 hover:border-[#A3E635]/40 text-xs font-semibold text-white cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#A3E635]" />
            Auto-Fill Valid XI
          </button>
          <button
            type="button"
            onClick={() =>
              onAskAnalyst(
                `Review my Best XI squad "${teamName}" (${formation}) and suggest captaincy or positional improvements.`,
                `Squad (${squad.length}/11): ${squad.map((p) => `${p.playerName} (${p.position}, ${p.clubName})`).join(', ')}. Captain: ${squad.find((p) => p.playerId === captainId)?.playerName || 'None'}, Vice-Captain: ${squad.find((p) => p.playerId === viceCaptainId)?.playerName || 'None'}. Budget: £${budgetUsed}M / £100M.`,
              )
            }
            disabled={squad.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.05] border border-white/10 hover:border-[#A3E635]/40 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#A3E635]" />
            AI Squad Review
          </button>
          <button
            type="button"
            onClick={handleSaveTeam}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#A3E635] text-[#07090B] hover:bg-[#bef264] text-xs font-semibold disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : profile ? 'Save Best XI' : 'Sign In to Save'}
          </button>
        </div>
      </div>

      {/* Saved Teams Switcher */}
      {profile && (
        <div className="flex flex-wrap items-center gap-2">
          {teams.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleLoadTeam(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                activeTeamId === t.id
                  ? 'bg-[#A3E635]/15 border-[#A3E635]/50 text-[#A3E635]'
                  : 'bg-[#111519] border-white/[0.08] text-[#94A3B8] hover:text-white'
              }`}
            >
              {t.name} ({t.formation})
            </button>
          ))}
          <button
            type="button"
            onClick={handleNewTeam}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.04] border border-dashed border-white/15 text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Best XI
          </button>
          {activeTeamId && (
            <button
              type="button"
              onClick={handleDeleteActiveTeam}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-red-400 hover:bg-red-500/10 cursor-pointer ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
        </div>
      )}

      {saveMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-400/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}
      {saveError && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-400/30 text-xs text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {/* Main Split Workspace: Tactical Pitch (Left) + Controls & Scoring Engine (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Tactical Pitch */}
        <div className="xl:col-span-7 space-y-4">
          <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={teamName}
              maxLength={64}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Team Name"
              className="bg-[#0D1115] border border-white/10 rounded-lg px-3 py-1.5 text-sm font-semibold text-white focus:border-[#A3E635] focus:outline-none w-52"
            />
            <div className="flex flex-wrap gap-1">
              {FORMATION_KEYS.map((fk) => (
                <button
                  key={fk}
                  type="button"
                  onClick={() => handleFormationChange(fk)}
                  className={`px-2.5 py-1.5 rounded-md font-mono-tabular text-xs font-semibold transition-colors cursor-pointer ${
                    formation === fk
                      ? 'bg-[#A3E635] text-[#07090B]'
                      : 'bg-white/[0.04] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {fk}
                </button>
              ))}
            </div>
          </div>

          {/* Tactical Pitch Canvas */}
          <div className="relative w-full aspect-[4/5] sm:aspect-[10/11] rounded-2xl overflow-hidden border border-emerald-400/25 pitch-surface shadow-2xl select-none">
            {/* Crisp Tactical SVG Pitch Markings */}
            <svg
              viewBox="0 0 400 460"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-30"
            >
              <rect x="14" y="14" width="372" height="432" fill="none" stroke="#ffffff" strokeWidth="1.5" />
              <line x1="14" y1="230" x2="386" y2="230" stroke="#ffffff" strokeWidth="1.5" />
              <circle cx="200" cy="230" r="46" fill="none" stroke="#ffffff" strokeWidth="1.5" />
              <circle cx="200" cy="230" r="3" fill="#ffffff" />
              {/* Top Penalty Area */}
              <rect x="108" y="14" width="184" height="68" fill="none" stroke="#ffffff" strokeWidth="1.5" />
              <rect x="154" y="14" width="92" height="24" fill="none" stroke="#ffffff" strokeWidth="1.5" />
              {/* Bottom Penalty Area */}
              <rect x="108" y="378" width="184" height="68" fill="none" stroke="#ffffff" strokeWidth="1.5" />
              <rect x="154" y="422" width="92" height="24" fill="none" stroke="#ffffff" strokeWidth="1.5" />
            </svg>

            {/* Interactive 11 Formation Nodes */}
            {slots.map((slot) => {
              const assigned = squad.find((p) => p.slotIndex === slot.slotIndex);
              const isC = assigned && captainId === assigned.playerId;
              const isVC = assigned && viceCaptainId === assigned.playerId;

              return (
                <div
                  key={slot.slotIndex}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10 w-20 sm:w-24"
                >
                  <button
                    type="button"
                    onClick={() => setPickerSlot(slot)}
                    className={`relative w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center transition-transform hover:scale-105 cursor-pointer shadow-lg ${
                      assigned
                        ? isC
                          ? 'bg-[#A3E635] text-[#07090B] ring-2 ring-[#A3E635]/60'
                          : isVC
                            ? 'bg-emerald-400 text-[#07090B] ring-2 ring-emerald-300/60'
                            : 'bg-[#0D1115] text-white border-2 border-[#A3E635]/80'
                        : 'bg-[#07090B]/70 border-2 border-dashed border-white/35 text-white/70 hover:border-[#A3E635]'
                    }`}
                    title={assigned ? `Change ${assigned.playerName}` : `Add ${slot.label}`}
                  >
                    {assigned ? (
                      <span className="font-display text-sm sm:text-base font-bold uppercase tracking-wide">
                        {assigned.playerName
                          .split(/\s+/)
                          .slice(-1)[0]
                          .slice(0, 3)}
                      </span>
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}

                    {isC && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#07090B] border border-[#A3E635] text-[#A3E635] text-[10px] font-bold flex items-center justify-center">
                        C
                      </span>
                    )}
                    {isVC && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#07090B] border border-emerald-400 text-emerald-300 text-[9px] font-bold flex items-center justify-center">
                        VC
                      </span>
                    )}
                  </button>

                  <div className="mt-1 px-2 py-0.5 rounded bg-[#07090B]/88 border border-white/10 text-center max-w-full">
                    <div className="text-[10px] sm:text-[11px] font-semibold text-white truncate leading-tight">
                      {assigned ? assigned.playerName.split(/\s+/).slice(-1)[0] : slot.label}
                    </div>
                    <div className="text-[9px] font-mono-tabular text-[#A3E635] leading-tight">
                      {assigned ? `£${assigned.fantasyPrice.toFixed(1)}M` : slot.position}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Budget, Captaincy, Validation & Reproducible Scoring Engine */}
        <div className="xl:col-span-5 space-y-5">
          {/* Squad Balance & Eligibility */}
          <div className="surface-card p-5 space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-[#0D1115] border border-white/[0.07]">
                <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Players</div>
                <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
                  {squad.length}/11
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#0D1115] border border-white/[0.07]">
                <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Budget Used</div>
                <div
                  className={`font-mono-tabular text-xl font-bold mt-0.5 ${
                    budgetRemaining < 0 ? 'text-red-400' : 'text-[#A3E635]'
                  }`}
                >
                  £{budgetUsed.toFixed(1)}M
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#0D1115] border border-white/[0.07]">
                <div className="text-[10px] uppercase tracking-wider text-[#64748B]">Remaining</div>
                <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
                  £{budgetRemaining.toFixed(1)}M
                </div>
              </div>
            </div>

            {competitions.length > 0 && (
              <label className="block space-y-1">
                <span className="text-xs text-[#94A3B8]">League Eligibility Rules (Optional)</span>
                <select
                  value={linkedCompId}
                  onChange={(e) => setLinkedCompId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1115] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
                >
                  <option value="">Open Worldwide Best XI</option>
                  {competitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.inviteCode})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Validation Checklist */}
            {validationIssues.length > 0 ? (
              <div className="p-3 rounded-xl bg-amber-500/8 border border-amber-400/25 space-y-1">
                {validationIssues.slice(0, 3).map((issue) => (
                  <div key={issue} className="text-xs text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{issue}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Valid 11-player squad with Captain & Vice-Captain ready to compete.</span>
              </div>
            )}

            {/* Squad List with Captain / Vice-Captain Toggles */}
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {squad.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-4">
                  Tap any slot on the pitch or click &ldquo;Auto-Fill Valid XI&rdquo; to assemble your starting eleven.
                </p>
              ) : (
                squad.map((p) => {
                  const isC = captainId === p.playerId;
                  const isVC = viceCaptainId === p.playerId;
                  return (
                    <div
                      key={p.slotIndex}
                      className="px-3 py-2 rounded-lg bg-[#0D1115] border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate">
                          <span className="font-mono-tabular text-[#64748B] mr-1.5">{p.slotLabel}</span>
                          {p.playerName}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate">
                          {p.clubName} · £{p.fantasyPrice.toFixed(1)}M
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setCaptainId(p.playerId);
                            if (viceCaptainId === p.playerId) setViceCaptainId('');
                          }}
                          className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                            isC
                              ? 'bg-[#A3E635] text-[#07090B]'
                              : 'bg-white/[0.05] text-[#94A3B8] hover:text-white'
                          }`}
                          title="Set Captain (2×)"
                        >
                          C
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setViceCaptainId(p.playerId);
                            if (captainId === p.playerId) setCaptainId('');
                          }}
                          className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                            isVC
                              ? 'bg-emerald-400 text-[#07090B]'
                              : 'bg-white/[0.05] text-[#94A3B8] hover:text-white'
                          }`}
                          title="Set Vice-Captain backup"
                        >
                          VC
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(p.slotIndex)}
                          className="p-1 text-[#64748B] hover:text-red-400 cursor-pointer"
                          title="Remove player"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Reproducible Matchday Scoring Engine */}
          <div className="surface-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl uppercase text-white flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#A3E635]" />
                  Matchday Points Engine
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Deterministic event-deduplicated scoring with Captain 2× & VC backup
                </p>
              </div>
            </div>

            {demoModeEnabled && (
              <label className="flex items-center justify-between p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 cursor-pointer">
                <span>Test against isolated DEMO SANDBOX fixtures</span>
                <input
                  type="checkbox"
                  checked={scoreInDemo}
                  onChange={(e) => setScoreInDemo(e.target.checked)}
                  className="accent-amber-400 w-4 h-4"
                />
              </label>
            )}

            <button
              type="button"
              disabled={scoring || squad.length === 0}
              onClick={handleCalculatePoints}
              className="w-full py-2.5 rounded-xl bg-white/[0.06] border border-[#A3E635]/40 hover:bg-[#A3E635]/15 text-xs font-semibold text-[#A3E635] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {scoring ? 'Calculating Reproducible Points...' : 'Calculate Live Matchday Points'}
            </button>

            {scoreResult && (
              <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#64748B]">
                      {scoreResult.isDemo ? 'DEMO SANDBOX SCORE' : 'LIVE MATCHDAY SCORE'} ·{' '}
                      <span className="text-white">{scoreResult.status.toUpperCase()}</span>
                    </div>
                    <div className="font-mono-tabular text-3xl font-bold text-[#A3E635]">
                      {scoreResult.totalPoints} PTS
                    </div>
                  </div>
                  <div className="text-right text-[10px] font-mono-tabular text-[#64748B]">
                    <div>Hash {scoreResult.eventHash}</div>
                    {scoreResult.viceCaptainActivated && (
                      <div className="text-emerald-400 font-semibold mt-0.5">
                        VC Backup Activated (2×)
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {scoreResult.breakdown.map((row) => (
                    <div
                      key={row.playerId}
                      className="p-2.5 rounded-lg bg-[#0D1115] border border-white/[0.06] flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-white font-medium flex items-center gap-1.5">
                          <span className="truncate">{row.playerName}</span>
                          {row.isCaptain && <Crown className="w-3 h-3 text-[#A3E635] shrink-0" />}
                          {row.multiplierApplied > 1 && (
                            <span className="font-mono-tabular text-[10px] text-[#A3E635]">
                              {row.multiplierApplied}×
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {row.reasons.join(' · ')}
                        </div>
                      </div>
                      <span className="font-mono-tabular font-bold text-white shrink-0">
                        {row.totalPoints}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contextual Player Picker Modal */}
      {pickerSlot && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPickerSlot(null)}
        >
          <div
            className="w-full max-w-xl bg-[#0D1115] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl uppercase text-white">
                  Select {pickerSlot.label} ({pickerSlot.position})
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Remaining budget: <span className="font-mono-tabular text-[#A3E635]">£{budgetRemaining.toFixed(1)}M</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerSlot(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-white/[0.08] flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder={`Search ${pickerSlot.position} by name, club, or country...`}
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-xs text-white placeholder-[#64748B] focus:border-[#A3E635] focus:outline-none"
                />
              </div>
              <select
                value={pickerScope}
                onChange={(e) => setPickerScope(e.target.value as 'ALL' | 'indian' | 'kerala')}
                className="px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-xs text-white focus:border-[#A3E635] focus:outline-none"
              >
                <option value="ALL">All Leagues</option>
                <option value="indian">Indian Football</option>
                <option value="kerala">Kerala Football</option>
              </select>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-4 space-y-2">
              {loadingPool ? (
                <SkeletonList rows={4} />
              ) : pickerCandidates.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#94A3B8]">
                  No eligible {pickerSlot.position} players match your search.
                </div>
              ) : (
                pickerCandidates.slice(0, 45).map((p) => {
                  const alreadyInSquad = selectedIds.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={alreadyInSquad}
                      onClick={() => handleAssignPlayer(pickerSlot, p)}
                      className="w-full p-3 rounded-xl bg-[#111519] border border-white/[0.07] hover:border-[#A3E635]/45 disabled:opacity-40 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar name={p.name} photoUrl={p.photoUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{p.name}</div>
                          <div className="text-xs text-[#94A3B8] truncate">
                            {p.clubName} · {p.nationality} · {p.competitionName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-tabular text-xs font-bold text-[#A3E635]">
                          £{p.fantasyPrice.toFixed(1)}M
                        </div>
                        <div className="text-[10px] text-[#64748B]">
                          {alreadyInSquad ? 'In XI' : 'Pick →'}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
