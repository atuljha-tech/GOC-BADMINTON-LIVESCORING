'use client';

import React, { useState } from 'react';
import {
  Fixture,
  Player,
  Team,
  TeamLogoPreset,
  Tournament,
  TournamentConfig,
  TournamentFormat,
} from '@/types';
import { generateId } from '@/lib/utils/id';
import { todayISO } from '@/lib/utils/format';
import {
  createFixtureSets,
  generateKnockoutFixtures,
  generateRoundRobinFixtures,
  hasDuplicateFixture,
} from '@/lib/tournament/fixtures';
import { useGocData } from '@/lib/storage/context';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { TeamLogoUploader } from '@/components/ui/TeamLogoUploader';
import { cn } from '@/lib/utils/cn';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Crown,
  Minus,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';

const TEAM_COLORS = [
  '#2638C7',
  '#F16C50',
  '#17182C',
  '#10B981',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#0EA5E9',
];

const LOGO_PRESETS: Array<{ value: TeamLogoPreset; label: string }> = [
  { value: 'shuttle', label: 'Shuttle' },
  { value: 'lightning', label: 'Bolt' },
  { value: 'crown', label: 'Crown' },
  { value: 'flame', label: 'Flame' },
  { value: 'shield', label: 'Shield' },
  { value: 'star', label: 'Star' },
  { value: 'rocket', label: 'Rocket' },
];

function createEmptyTeam(index: number, playersCount: number): Team {
  const defaultNames = ['Court Smashers', 'Feather Flyers', 'Drop Titans', 'Net Aces', 'Rally Kings', 'Sky Strikers'];
  const players: Player[] = Array.from({ length: playersCount }, (_, pIdx) => ({
    id: generateId('plr'),
    name: `Player ${pIdx + 1}`,
    isCaptain: pIdx === 0,
    isDefaultSubstitute: false,
  }));
  return {
    id: generateId('team'),
    name: defaultNames[index] || `Team ${String.fromCharCode(65 + index)}`,
    color: TEAM_COLORS[index % TEAM_COLORS.length],
    logoPreset: LOGO_PRESETS[index % LOGO_PRESETS.length].value,
    players,
  };
}

export function TournamentWizard({
  onCreated,
  onSwitchToAi,
  onCancel,
}: {
  onCreated: (tournament: Tournament) => void;
  onSwitchToAi?: () => void;
  onCancel: () => void;
}) {
  const { settings, saveTournament } = useGocData();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [error, setError] = useState('');

  // Step 1: Info & Config
  const defaultTeams = settings.defaultTeamsCount || 4;
  const defaultPlayers = settings.defaultPlayersPerTeam || 6;
  const defaultSets = settings.defaultSetsPerFixture || 3;
  const defaultPoints = settings.defaultPointsPerSet || 15;

  const [name, setName] = useState('');
  const [date, setDate] = useState(todayISO());
  const [venue, setVenue] = useState('');
  const [description, setDescription] = useState('');
  const [numberOfTeamsStr, setNumberOfTeamsStr] = useState(String(defaultTeams));
  const [playersPerTeamStr, setPlayersPerTeamStr] = useState(String(defaultPlayers));
  const [setsPerFixtureStr, setSetsPerFixtureStr] = useState(String(defaultSets));
  const [pointsPerSetStr, setPointsPerSetStr] = useState(String(defaultPoints));

  const numberOfTeams = Number.parseInt(numberOfTeamsStr, 10) || 0;
  const playersPerTeam = Number.parseInt(playersPerTeamStr, 10) || 0;
  const setsPerFixture = Number.parseInt(setsPerFixtureStr, 10) || 0;
  const pointsPerSet = Number.parseInt(pointsPerSetStr, 10) || 0;

  const stepNumInput = (
    current: string,
    setter: (v: string) => void,
    delta: number,
    min: number,
    max: number
  ) => {
    const parsed = Number.parseInt(current, 10);
    const base = Number.isNaN(parsed) ? min : parsed;
    setter(String(Math.min(max, Math.max(min, base + delta))));
  };

  // Step 2: Teams
  const [teams, setTeams] = useState<Team[]>(() =>
    Array.from({ length: defaultTeams }, (_, i) =>
      createEmptyTeam(i, defaultPlayers)
    )
  );

  // Step 3: Format
  const [format, setFormat] = useState<TournamentFormat>('round_robin');

  // Step 4: Fixtures
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [manualTeamAId, setManualTeamAId] = useState('');
  const [manualTeamBId, setManualTeamBId] = useState('');

  const buildConfig = (): TournamentConfig => ({
    numberOfTeams: teams.length,
    playersPerTeam,
    setsPerFixture,
    pointsPerSet,
    winByTwo: settings.defaultWinByTwo,
    finalistsCount: 2,
    finalSetsCount: setsPerFixture,
    enforceParticipationRule: settings.enforceParticipationRule,
  });

  // Sync team count when moving from Step 1 -> Step 2
  const handleStep1Next = () => {
    setError('');
    if (!name.trim()) {
      setError('Tournament name is required.');
      return;
    }
    if (numberOfTeams < 2 || numberOfTeams > 16) {
      setError('Number of teams must be between 2 and 16.');
      return;
    }
    if (playersPerTeam < 2 || playersPerTeam > 12) {
      setError('Players per team must be between 2 and 12.');
      return;
    }
    if (setsPerFixture < 1 || setsPerFixture > 7) {
      setError('Sets per match must be between 1 and 7.');
      return;
    }
    if (pointsPerSet < 1 || pointsPerSet > 50) {
      setError('Points per set must be between 1 and 50.');
      return;
    }

    setTeams((prev) => {
      const next = [...prev];
      while (next.length < numberOfTeams) {
        next.push(createEmptyTeam(next.length, playersPerTeam));
      }
      if (next.length > numberOfTeams) {
        next.length = numberOfTeams;
      }
      return next.map((t) => {
        if (t.players.length === playersPerTeam) return t;
        const pCopy = [...t.players];
        while (pCopy.length < playersPerTeam) {
          pCopy.push({
            id: generateId('plr'),
            name: `Player ${pCopy.length + 1}`,
            isCaptain: pCopy.length === 0,
            isDefaultSubstitute: false,
          });
        }
        if (pCopy.length > playersPerTeam) {
          pCopy.length = playersPerTeam;
        }
        return { ...t, players: pCopy };
      });
    });

    setStep(2);
  };

  const handleStep2Next = () => {
    setError('');
    if (teams.length < 2) {
      setError('At least 2 teams are required.');
      return;
    }
    const seenNames = new Set<string>();
    for (const t of teams) {
      const cleanName = t.name.trim();
      if (!cleanName) {
        setError('Every team must have a name.');
        return;
      }
      if (seenNames.has(cleanName.toLowerCase())) {
        setError(`Duplicate team name: "${cleanName}". Each team needs a unique name.`);
        return;
      }
      seenNames.add(cleanName.toLowerCase());

      const validPlayers = t.players.filter((p) => p.name.trim().length > 0);
      if (validPlayers.length < 2) {
        setError(`Team "${cleanName}" needs at least 2 named players.`);
        return;
      }
    }
    setStep(3);
  };

  const handleStep3Next = () => {
    setError('');
    const cfg = buildConfig();
    const validTeamIds = new Set(teams.map((t) => t.id));
    if (fixtures.length === 0) {
      if (format === 'round_robin') {
        setFixtures(generateRoundRobinFixtures(teams, cfg, true));
      } else if (format === 'knockout') {
        setFixtures(generateKnockoutFixtures(teams, cfg, true));
      }
    } else {
      // Keep existing fixture sets synced with updated config & teams
      const teamLookup = new Map(teams.map((t) => [t.id, t]));
      setFixtures((prev) =>
        prev
          .filter((f) => validTeamIds.has(f.teamAId) && validTeamIds.has(f.teamBId))
          .map((f, idx) => {
            const tA = teamLookup.get(f.teamAId)!;
            const tB = teamLookup.get(f.teamBId)!;
            return {
              ...f,
              order: idx + 1,
              sets: createFixtureSets(tA, tB, cfg.setsPerFixture, cfg.pointsPerSet, cfg.winByTwo),
            };
          })
      );
    }
    setManualTeamAId(teams[0]?.id ?? '');
    setManualTeamBId(teams[1]?.id ?? '');
    setStep(4);
  };

  const handleGenerateRandom = (ordered = false) => {
    setError('');
    const cfg = buildConfig();
    if (format === 'knockout') {
      setFixtures(generateKnockoutFixtures(teams, cfg, !ordered));
    } else {
      setFixtures(generateRoundRobinFixtures(teams, cfg, !ordered));
    }
  };

  const handleAddManualFixture = () => {
    setError('');
    if (!manualTeamAId || !manualTeamBId || manualTeamAId === manualTeamBId) {
      setError('Select two different teams for a fixture.');
      return;
    }
    if (
      format === 'round_robin' &&
      hasDuplicateFixture(fixtures, manualTeamAId, manualTeamBId)
    ) {
      setError('This matchup already exists in the Round Robin schedule.');
      return;
    }
    const teamA = teams.find((t) => t.id === manualTeamAId);
    const teamB = teams.find((t) => t.id === manualTeamBId);
    if (!teamA || !teamB) return;

    const cfg = buildConfig();
    const newFixture: Fixture = {
      id: generateId('fix'),
      order: fixtures.length + 1,
      stage: format === 'knockout' ? 'knockout' : 'league',
      roundLabel: `Match ${fixtures.length + 1}`,
      teamAId: teamA.id,
      teamBId: teamB.id,
      status: 'upcoming',
      sets: createFixtureSets(
        teamA,
        teamB,
        cfg.setsPerFixture,
        cfg.pointsPerSet,
        cfg.winByTwo
      ),
      aggregateScoreA: 0,
      aggregateScoreB: 0,
      winnerTeamId: null,
      winnerSide: null,
      isTie: false,
      elapsedSeconds: 0,
    };
    setFixtures((prev) => [...prev, newFixture]);
  };

  const moveFixture = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fixtures.length) return;
    setFixtures((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy.map((f, i) => ({ ...f, order: i + 1 }));
    });
  };

  const updateFixtureTeams = (fixtureId: string, nextAId: string, nextBId: string) => {
    if (nextAId === nextBId) {
      setError('A team cannot play against itself.');
      return;
    }
    if (
      format === 'round_robin' &&
      hasDuplicateFixture(fixtures, nextAId, nextBId, fixtureId)
    ) {
      setError('Duplicate fixture prevented: that matchup is already scheduled.');
      return;
    }
    setError('');
    const tA = teams.find((t) => t.id === nextAId);
    const tB = teams.find((t) => t.id === nextBId);
    if (!tA || !tB) return;

    const cfg = buildConfig();
    setFixtures((prev) =>
      prev.map((f) =>
        f.id === fixtureId
          ? {
              ...f,
              teamAId: tA.id,
              teamBId: tB.id,
              sets: createFixtureSets(
                tA,
                tB,
                cfg.setsPerFixture,
                cfg.pointsPerSet,
                cfg.winByTwo
              ),
            }
          : f
      )
    );
  };

  const handleConfirmCreate = async () => {
    setError('');
    if (fixtures.length === 0) {
      setError('Please generate or add at least one fixture before launching.');
      return;
    }
    const cleanTeams = teams.map((t) => ({
      ...t,
      name: t.name.trim(),
      players: t.players
        .map((p) => ({ ...p, name: p.name.trim() }))
        .filter((p) => p.name.length > 0),
    }));

    const now = new Date().toISOString();
    const tournament: Tournament = {
      id: generateId('trn'),
      name: name.trim(),
      date: date || todayISO(),
      venue: venue.trim() || 'GOC Main Court',
      description: description.trim() || undefined,
      format,
      config: buildConfig(),
      teams: cleanTeams,
      fixtures: fixtures.map((f, idx) => ({ ...f, order: idx + 1 })),
      finalFixture: null,
      status: 'league',
      createdAt: now,
      updatedAt: now,
    };

    const saved = await saveTournament(tournament);
    onCreated(saved);
  };

  const teamMap = new Map(teams.map((t) => [t.id, t]));

  return (
    <Card className="p-5 sm:p-8 border-2 border-[#2638C7]/20">
      {onSwitchToAi && step === 1 && (
        <div className="mb-5 rounded-2xl bg-[#C9F34B]/40 border border-[#17182C]/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#17182C]">
            <Sparkles className="w-4 h-4 text-[#2638C7] shrink-0" />
            <span>Have a photo of the fixtures? Let AI create the tournament &amp; teams automatically!</span>
          </div>
          <Button variant="primary" size="sm" onClick={onSwitchToAi}>
            <Sparkles className="w-3.5 h-3.5 text-[#C9F34B]" />
            <span>Try AI Quick Create</span>
          </Button>
        </div>
      )}

      {/* Stepper Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-[#17182C]/10">
        <div>
          <Badge variant="coral" className="mb-1.5">
            STEP {step} OF 4
          </Badge>
          <h2 className="font-display text-3xl font-extrabold uppercase text-[#17182C]">
            {step === 1 && 'Tournament Information'}
            {step === 2 && 'Team & Squad Builder'}
            {step === 3 && 'Tournament Format'}
            {step === 4 && 'Fixture Schedule'}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => {
                if (num < step) setStep(num as 1 | 2 | 3 | 4);
              }}
              className={cn(
                'w-9 h-9 rounded-full font-display text-lg font-extrabold transition-all',
                step === num
                  ? 'bg-[#2638C7] text-white scale-105'
                  : num < step
                  ? 'bg-[#C9F34B] text-[#17182C] cursor-pointer'
                  : 'bg-[#F5F2E8] text-[#17182C]/40'
              )}
            >
              {num}
            </button>
          ))}
        </div>
      </div>

      {/* STEP 1: TOURNAMENT INFO */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Tournament Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., GOC Summer Badminton League"
                className="w-full rounded-xl border border-[#17182C]/15 px-4 py-2.5 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Tournament Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-[#17182C]/15 px-4 py-2.5 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Venue
              </label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., GOC Indoor Arena"
                className="w-full rounded-xl border border-[#17182C]/15 px-4 py-2.5 text-sm font-medium"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                  Teams (2–16)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepNumInput(numberOfTeamsStr, setNumberOfTeamsStr, -1, 2, 16)}
                    aria-label="Decrease teams"
                    className="w-9 h-10 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#2638C7]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={2}
                    max={16}
                    value={numberOfTeamsStr}
                    onChange={(e) => setNumberOfTeamsStr(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-[#17182C]/15 px-3 py-2 text-center text-sm font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => stepNumInput(numberOfTeamsStr, setNumberOfTeamsStr, 1, 2, 16)}
                    aria-label="Increase teams"
                    className="w-9 h-10 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#2638C7]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                  Players / Team (2–12)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepNumInput(playersPerTeamStr, setPlayersPerTeamStr, -1, 2, 12)}
                    aria-label="Decrease players per team"
                    className="w-9 h-10 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#2638C7]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={2}
                    max={12}
                    value={playersPerTeamStr}
                    onChange={(e) => setPlayersPerTeamStr(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-[#17182C]/15 px-3 py-2 text-center text-sm font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => stepNumInput(playersPerTeamStr, setPlayersPerTeamStr, 1, 2, 12)}
                    aria-label="Increase players per team"
                    className="w-9 h-10 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#2638C7]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Sets per Match (1–7)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepNumInput(setsPerFixtureStr, setSetsPerFixtureStr, -1, 1, 7)}
                  aria-label="Decrease sets per match"
                  className="w-9 h-10 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#2638C7]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={setsPerFixtureStr}
                  onChange={(e) => setSetsPerFixtureStr(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-[#17182C]/15 px-4 py-2 text-center text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={() => stepNumInput(setsPerFixtureStr, setSetsPerFixtureStr, 1, 1, 7)}
                  aria-label="Increase sets per match"
                  className="w-9 h-10 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#2638C7]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Points per Set (1–50)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepNumInput(pointsPerSetStr, setPointsPerSetStr, -1, 1, 50)}
                  aria-label="Decrease points per set"
                  className="w-9 h-10 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#2638C7]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={pointsPerSetStr}
                  onChange={(e) => setPointsPerSetStr(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-[#17182C]/15 px-4 py-2 text-center text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={() => stepNumInput(pointsPerSetStr, setPointsPerSetStr, 1, 1, 50)}
                  aria-label="Increase points per set"
                  className="w-9 h-10 rounded-xl bg-[#F5F2E8] border border-[#17182C]/15 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#2638C7]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
              Description (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="League rules, shuttle grade, or court notes..."
              className="w-full rounded-xl border border-[#17182C]/15 px-4 py-2.5 text-sm"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button variant="primary" size="lg" onClick={handleStep1Next}>
              <span>Next: Build Teams</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: TEAM CREATION */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#E6E1F6] p-3.5 text-xs font-bold text-[#17182C]">
            <span>
              Tip: Mark team captains with the crown icon and add/remove players anytime.
            </span>
            <Button
              variant="outline"
              size="sm"
              className="bg-white"
              onClick={() =>
                setTeams((prev) => [...prev, createEmptyTeam(prev.length, playersPerTeam)])
              }
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Extra Team</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {teams.map((team, tIdx) => (
              <div
                key={team.id}
                className="rounded-[24px] bg-[#F5F2E8] p-4 sm:p-5 space-y-3 border border-[#17182C]/10"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <TeamAvatar team={team} size="sm" />
                    <input
                      type="text"
                      value={team.name}
                      onChange={(e) =>
                        setTeams((prev) =>
                          prev.map((tm) =>
                            tm.id === team.id ? { ...tm, name: e.target.value } : tm
                          )
                        )
                      }
                      placeholder={`Team ${tIdx + 1} Name`}
                      className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-1.5 text-sm font-extrabold"
                    />
                  </div>
                  {teams.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setTeams((prev) => prev.filter((tm) => tm.id !== team.id))
                      }
                      className="w-8 h-8 rounded-full bg-white text-red-600 flex items-center justify-center border border-[#17182C]/10 cursor-pointer"
                      aria-label="Remove team"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Color & Logo row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {TEAM_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          setTeams((prev) =>
                            prev.map((tm) => (tm.id === team.id ? { ...tm, color: col } : tm))
                          )
                        }
                        className={cn(
                          'w-5 h-5 rounded-full border-2 cursor-pointer',
                          team.color === col ? 'border-[#17182C] scale-110' : 'border-white'
                        )}
                        style={{ backgroundColor: col }}
                        aria-label={`Color ${col}`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      value={team.logoPreset || 'shuttle'}
                      onChange={(e) =>
                        setTeams((prev) =>
                          prev.map((tm) =>
                            tm.id === team.id
                              ? {
                                  ...tm,
                                  logoPreset: e.target.value as TeamLogoPreset,
                                  logoDataUrl: undefined,
                                }
                              : tm
                          )
                        )
                      }
                      className="rounded-lg bg-white border border-[#17182C]/15 px-2 py-1 text-xs font-bold"
                    >
                      {LOGO_PRESETS.map((lp) => (
                        <option key={lp.value} value={lp.value}>
                          Icon: {lp.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <TeamLogoUploader
                  teamName={team.name}
                  color={team.color}
                  logoPreset={team.logoPreset}
                  logoDataUrl={team.logoDataUrl}
                  onChangeLogo={(logoDataUrl) =>
                    setTeams((prev) =>
                      prev.map((tm) => (tm.id === team.id ? { ...tm, logoDataUrl } : tm))
                    )
                  }
                />

                {/* Players list */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#17182C]/60">
                    <span>Squad ({team.players.length} players)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setTeams((prev) =>
                          prev.map((tm) =>
                            tm.id === team.id
                              ? {
                                  ...tm,
                                  players: [
                                    ...tm.players,
                                    {
                                      id: generateId('plr'),
                                      name: `Player ${tm.players.length + 1}`,
                                    },
                                  ],
                                }
                              : tm
                          )
                        )
                      }
                      className="inline-flex items-center gap-1 text-[#2638C7] hover:underline cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>

                  {team.players.map((p, pIdx) => (
                    <div key={p.id} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={p.name}
                        onChange={(e) =>
                          setTeams((prev) =>
                            prev.map((tm) =>
                              tm.id === team.id
                                ? {
                                    ...tm,
                                    players: tm.players.map((pl) =>
                                      pl.id === p.id ? { ...pl, name: e.target.value } : pl
                                    ),
                                  }
                                : tm
                            )
                          )
                        }
                        placeholder={`Player ${pIdx + 1}`}
                        className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-1.5 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        title="Set Captain"
                        onClick={() =>
                          setTeams((prev) =>
                            prev.map((tm) =>
                              tm.id === team.id
                                ? {
                                    ...tm,
                                    players: tm.players.map((pl) => ({
                                      ...pl,
                                      isCaptain: pl.id === p.id,
                                    })),
                                  }
                                : tm
                            )
                          )
                        }
                        className={cn(
                          'w-7 h-7 rounded-full flex items-center justify-center border cursor-pointer shrink-0',
                          p.isCaptain
                            ? 'bg-[#C9F34B] text-[#17182C] border-[#17182C]/20'
                            : 'bg-white text-[#17182C]/35 border-[#17182C]/10'
                        )}
                      >
                        <Crown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Toggle Substitute"
                        onClick={() =>
                          setTeams((prev) =>
                            prev.map((tm) =>
                              tm.id === team.id
                                ? {
                                    ...tm,
                                    players: tm.players.map((pl) =>
                                      pl.id === p.id
                                        ? { ...pl, isDefaultSubstitute: !pl.isDefaultSubstitute }
                                        : pl
                                    ),
                                  }
                                : tm
                            )
                          )
                        }
                        className={cn(
                          'px-2 h-7 rounded-full text-[10px] font-extrabold border cursor-pointer shrink-0',
                          p.isDefaultSubstitute
                            ? 'bg-[#F16C50] text-white border-[#F16C50]'
                            : 'bg-white text-[#17182C]/50 border-[#17182C]/10'
                        )}
                      >
                        SUB
                      </button>
                      {team.players.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTeams((prev) =>
                              prev.map((tm) =>
                                tm.id === team.id
                                  ? {
                                      ...tm,
                                      players: tm.players.filter((pl) => pl.id !== p.id),
                                    }
                                  : tm
                              )
                            )
                          }
                          className="w-7 h-7 rounded-full bg-white text-red-600 flex items-center justify-center border border-[#17182C]/10 cursor-pointer shrink-0"
                          aria-label="Remove player"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <Button variant="primary" size="lg" onClick={handleStep2Next}>
              <span>Next: Select Format</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: FORMAT */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                id: 'round_robin' as const,
                title: 'Round Robin',
                badge: 'RECOMMENDED',
                desc: 'Every team plays every other team once. Top 2 teams on cumulative points qualify for the Grand Final.',
              },
              {
                id: 'knockout' as const,
                title: 'Knockout',
                badge: 'ELIMINATION',
                desc: 'Direct bracket elimination matchups where winners advance until the final.',
              },
              {
                id: 'custom' as const,
                title: 'Custom Fixtures',
                badge: 'FLEXIBLE',
                desc: 'Build your own bespoke schedule manually with full control over matchups and order.',
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFormat(opt.id);
                  setFixtures([]);
                }}
                className={cn(
                  'text-left rounded-[24px] p-5 border-2 transition-all cursor-pointer',
                  format === opt.id
                    ? 'bg-[#2638C7] text-white border-[#2638C7] shadow-lg shadow-[#2638C7]/20'
                    : 'bg-[#F5F2E8] text-[#17182C] border-[#17182C]/10 hover:border-[#2638C7]'
                )}
              >
                <div className="flex items-center justify-between mb-3">
                  <Badge variant={format === opt.id ? 'lime' : 'neutral'}>{opt.badge}</Badge>
                  {format === opt.id && <CheckCircle2 className="w-5 h-5 text-[#C9F34B]" />}
                </div>
                <div className="font-display text-2xl font-extrabold uppercase">{opt.title}</div>
                <p
                  className={cn(
                    'mt-2 text-xs leading-relaxed',
                    format === opt.id ? 'text-white/80' : 'text-[#17182C]/70'
                  )}
                >
                  {opt.desc}
                </p>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <Button variant="primary" size="lg" onClick={handleStep3Next}>
              <span>Next: Generate Fixtures</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 4: FIXTURE GENERATION */}
      {step === 4 && (
        <div className="space-y-5">
          {/* Option A & Option B Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Option B: Auto / Random */}
            <div className="rounded-[24px] bg-[#E6E1F6] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-xl font-extrabold uppercase text-[#17182C]">
                  Option B: Auto-Generate Schedule
                </span>
                <Badge variant="blue">
                  {format === 'round_robin'
                    ? `${(teams.length * (teams.length - 1)) / 2} Fixtures`
                    : `${Math.floor(teams.length / 2)} Fixtures`}
                </Badge>
              </div>
              <p className="text-xs text-[#17182C]/75">
                Automatically creates every unique team matchup with zero duplicates and zero
                missing pairings.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={() => handleGenerateRandom(false)}>
                  <Shuffle className="w-4 h-4" />
                  <span>Generate Random Fixtures</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-white"
                  onClick={() => handleGenerateRandom(true)}
                >
                  <span>Standard Order</span>
                </Button>
              </div>
            </div>

            {/* Option A: Manual Add */}
            <div className="rounded-[24px] bg-[#F5F2E8] p-4 sm:p-5 space-y-3">
              <span className="font-display text-xl font-extrabold uppercase text-[#17182C] block">
                Option A: Add Manual Fixture
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                <select
                  value={manualTeamAId}
                  onChange={(e) => setManualTeamAId(e.target.value)}
                  className="sm:col-span-2 rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-xs font-bold"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <span className="text-center text-xs font-extrabold text-[#F16C50]">VS</span>
                <select
                  value={manualTeamBId}
                  onChange={(e) => setManualTeamBId(e.target.value)}
                  className="sm:col-span-2 rounded-xl bg-white border border-[#17182C]/15 px-3 py-2 text-xs font-bold"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <Button variant="coral" size="sm" onClick={handleAddManualFixture}>
                  <Plus className="w-4 h-4" />
                  <span>Add Fixture</span>
                </Button>
                {fixtures.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFixtures([])}
                    className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Schedule Preview & Inline Editor */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold uppercase">
                Scheduled Fixtures ({fixtures.length})
              </h3>
              <span className="text-xs font-bold text-[#17182C]/60">
                {setsPerFixture} sets × {pointsPerSet} pts per fixture
              </span>
            </div>

            {fixtures.length === 0 ? (
              <div className="rounded-2xl bg-[#F5F2E8] p-6 text-center text-sm text-[#17182C]/65">
                No fixtures yet. Click &ldquo;Generate Random Fixtures&rdquo; or add matchups manually.
              </div>
            ) : (
              <div className="space-y-2">
                {fixtures.map((f, idx) => {
                  const tA = teamMap.get(f.teamAId);
                  const tB = teamMap.get(f.teamBId);
                  return (
                    <div
                      key={f.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F5F2E8] px-4 py-3 border border-[#17182C]/10"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="w-7 h-7 rounded-full bg-[#17182C] text-[#C9F34B] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <select
                            value={f.teamAId}
                            onChange={(e) => updateFixtureTeams(f.id, e.target.value, f.teamBId)}
                            className="min-w-0 max-w-full rounded-xl bg-white border border-[#17182C]/15 px-2.5 py-1.5 text-xs font-extrabold"
                          >
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                          <span className="text-xs font-extrabold text-[#F16C50]">vs</span>
                          <select
                            value={f.teamBId}
                            onChange={(e) => updateFixtureTeams(f.id, f.teamAId, e.target.value)}
                            className="min-w-0 max-w-full rounded-xl bg-white border border-[#17182C]/15 px-2.5 py-1.5 text-xs font-extrabold"
                          >
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                          {tA && tB && (
                            <span className="hidden sm:inline text-xs text-[#17182C]/55">
                              ({f.roundLabel})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveFixture(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="w-7 h-7 rounded-full bg-white flex items-center justify-center border border-[#17182C]/10 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFixture(idx, 1)}
                          disabled={idx === fixtures.length - 1}
                          aria-label="Move down"
                          className="w-7 h-7 rounded-full bg-white flex items-center justify-center border border-[#17182C]/10 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFixtures((prev) =>
                              prev
                                .filter((item) => item.id !== f.id)
                                .map((item, i) => ({ ...item, order: i + 1 }))
                            )
                          }
                          aria-label="Remove fixture"
                          className="w-7 h-7 rounded-full bg-white text-red-600 flex items-center justify-center border border-[#17182C]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button variant="outline" onClick={() => setStep(3)}>
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <Button variant="lime" size="lg" onClick={handleConfirmCreate}>
              <Trophy className="w-4 h-4" />
              <span>Confirm & Launch Tournament</span>
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
