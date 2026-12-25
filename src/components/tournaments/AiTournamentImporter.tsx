'use client';

import React, { useRef, useState } from 'react';
import {
  Fixture,
  Player,
  Team,
  TeamLogoPreset,
  Tournament,
  TournamentConfig,
  TournamentFormat,
} from '@/types';
import type { ParsedTournamentFixtures } from '@/app/api/ai/parse-fixtures/route';
import type { ParsedTeamRoster } from '@/app/api/ai/parse-team/route';
import { useGocData } from '@/lib/storage/context';
import { compressImageForVision } from '@/lib/utils/image';
import { generateId } from '@/lib/utils/id';
import { todayISO } from '@/lib/utils/format';
import {
  createFixtureSets,
  generateKnockoutFixtures,
  generateRoundRobinFixtures,
} from '@/lib/tournament/fixtures';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TeamAvatar } from '@/components/ui/ShuttleIcon';
import { TeamLogoUploader } from '@/components/ui/TeamLogoUploader';
import { cn } from '@/lib/utils/cn';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Crown,
  Loader2,
  Plus,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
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

const LOGO_PRESETS: TeamLogoPreset[] = [
  'shuttle',
  'lightning',
  'crown',
  'flame',
  'shield',
  'star',
  'rocket',
];

interface DraftFixtureRow {
  id: string;
  teamAId: string;
  teamBId: string;
  roundLabel: string;
}

export function AiTournamentImporter({
  onCreated,
  onSwitchToManual,
  onCancel,
}: {
  onCreated: (tournament: Tournament) => void;
  onSwitchToManual: () => void;
  onCancel: () => void;
}) {
  const { settings, saveTournament } = useGocData();
  const fixturesInputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<'upload' | 'review'>('upload');
  const [fixturesPreviewUrl, setFixturesPreviewUrl] = useState<string | null>(null);
  const [scanningFixtures, setScanningFixtures] = useState(false);
  const [scanError, setScanError] = useState('');
  const [aiNotes, setAiNotes] = useState<string | null>(null);
  const [fixturesSource, setFixturesSource] = useState<'image' | 'auto_generated'>('image');

  // Extracted / editable tournament state
  const [name, setName] = useState('');
  const [date, setDate] = useState(todayISO());
  const [venue, setVenue] = useState('GOC Main Court');
  const [format, setFormat] = useState<TournamentFormat>('round_robin');
  const [setsStr, setSetsStr] = useState(String(settings.defaultSetsPerFixture || 3));
  const [pointsStr, setPointsStr] = useState(String(settings.defaultPointsPerSet || 15));
  const [playersStr, setPlayersStr] = useState(String(settings.defaultPlayersPerTeam || 6));
  const [teams, setTeams] = useState<Team[]>([]);
  const [draftFixtures, setDraftFixtures] = useState<DraftFixtureRow[]>([]);

  // Per-team photo scanning status
  const [scanningTeamId, setScanningTeamId] = useState<string | null>(null);
  const [teamScanStatus, setTeamScanStatus] = useState<
    Record<string, { ok?: string; err?: string }>
  >({});
  const [creating, setCreating] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const handleFixturesFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setScanError('');
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const compressed = await compressImageForVision(file);
      setFixturesPreviewUrl(compressed);
      await runFixturesScan(compressed);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Could not read that image.');
    }
  };

  const runFixturesScan = async (imageDataUrl: string) => {
    setScanError('');
    setScanningFixtures(true);
    try {
      const res = await fetch('/api/ai/parse-fixtures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl,
          defaults: {
            setsPerFixture: settings.defaultSetsPerFixture || 3,
            pointsPerSet: settings.defaultPointsPerSet || 15,
            playersPerTeam: settings.defaultPlayersPerTeam || 6,
          },
        }),
      });
      const data = (await res.json()) as ParsedTournamentFixtures & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Failed to scan image (${res.status})`);
      }

      const defaultPlayersCount = data.playersPerTeam || settings.defaultPlayersPerTeam || 6;
      const builtTeams: Team[] = data.teams.map((teamName, idx) => ({
        id: generateId('team'),
        name: teamName,
        color: TEAM_COLORS[idx % TEAM_COLORS.length],
        logoPreset: LOGO_PRESETS[idx % LOGO_PRESETS.length],
        players: Array.from({ length: defaultPlayersCount }, (_, pIdx) => ({
          id: generateId('plr'),
          name: `Player ${pIdx + 1}`,
          isCaptain: pIdx === 0,
          isDefaultSubstitute: false,
        })),
      }));

      const normKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const teamIdByName = new Map(builtTeams.map((t) => [normKey(t.name), t.id]));

      let rows: DraftFixtureRow[] = data.fixtures
        .map((fx, idx) => {
          const teamAId = teamIdByName.get(normKey(fx.teamA)) ?? '';
          const teamBId = teamIdByName.get(normKey(fx.teamB)) ?? '';
          if (!teamAId || !teamBId || teamAId === teamBId) return null;
          return {
            id: generateId('fix'),
            teamAId,
            teamBId,
            roundLabel: fx.roundLabel || `Match ${idx + 1}`,
          };
        })
        .filter((x): x is DraftFixtureRow => x !== null);

      let source: 'image' | 'auto_generated' = data.fixturesSource ?? 'image';

      // Fallback guarantee: if no explicit fixtures matched, auto-generate schedule from teams
      if (rows.length === 0 && builtTeams.length >= 2) {
        source = 'auto_generated';
        const tempCfg: TournamentConfig = {
          numberOfTeams: builtTeams.length,
          playersPerTeam: defaultPlayersCount,
          setsPerFixture: data.setsPerFixture,
          pointsPerSet: data.pointsPerSet,
          winByTwo: settings.defaultWinByTwo,
          finalistsCount: 2,
          finalSetsCount: data.setsPerFixture,
          enforceParticipationRule: settings.enforceParticipationRule,
        };
        const generated =
          data.format === 'knockout'
            ? generateKnockoutFixtures(builtTeams, tempCfg, false)
            : generateRoundRobinFixtures(builtTeams, tempCfg, false);
        rows = generated.map((g) => ({
          id: g.id,
          teamAId: g.teamAId,
          teamBId: g.teamBId,
          roundLabel: g.roundLabel || `Match ${g.order}`,
        }));
      }

      setName(data.tournamentName || 'GOC Badminton Tournament');
      setDate(todayISO()); // Always default to today's date as requested
      setVenue(data.venue || 'GOC Main Court');
      setFormat(data.format);
      setSetsStr(String(data.setsPerFixture));
      setPointsStr(String(data.pointsPerSet));
      setPlayersStr(String(defaultPlayersCount));
      setTeams(builtTeams);
      setDraftFixtures(rows);
      setFixturesSource(source);
      setAiNotes(data.notes || null);
      setTeamScanStatus({});
      setStage('review');
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'Could not extract fixtures from that photo. Please try a clearer image.'
      );
    } finally {
      setScanningFixtures(false);
    }
  };

  const handleTeamPhotoFile = async (
    teamId: string,
    teamName: string,
    file: File | undefined
  ) => {
    if (!file) return;
    setTeamScanStatus((prev) => ({ ...prev, [teamId]: {} }));
    setScanningTeamId(teamId);

    try {
      const imageDataUrl = await compressImageForVision(file);
      const res = await fetch('/api/ai/parse-team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl, teamNameHint: teamName }),
      });
      const data = (await res.json()) as ParsedTeamRoster & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Failed to scan team photo (${res.status})`);
      }

      const nextPlayers: Player[] = data.players.map((p, idx) => ({
        id: generateId('plr'),
        name: p.name,
        isCaptain: p.isCaptain || (!data.players.some((x) => x.isCaptain) && idx === 0),
        isDefaultSubstitute: p.isSubstitute,
      }));

      setTeams((prev) =>
        prev.map((tm) =>
          tm.id === teamId
            ? {
                ...tm,
                // Keep extracted team name if current is generic, otherwise keep user's fixture name
                name:
                  data.teamName && /^team\s+[a-z0-9]+$/i.test(tm.name.trim())
                    ? data.teamName
                    : tm.name,
                players: nextPlayers,
              }
            : tm
        )
      );

      setTeamScanStatus((prev) => ({
        ...prev,
        [teamId]: { ok: `Imported ${nextPlayers.length} players from photo!` },
      }));
    } catch (err) {
      setTeamScanStatus((prev) => ({
        ...prev,
        [teamId]: {
          err: err instanceof Error ? err.message : 'Could not scan team photo.',
        },
      }));
    } finally {
      setScanningTeamId(null);
    }
  };

  const handleRegenerateFixtures = () => {
    if (teams.length < 2) return;
    const cfg: TournamentConfig = {
      numberOfTeams: teams.length,
      playersPerTeam: Number.parseInt(playersStr, 10) || 6,
      setsPerFixture: Number.parseInt(setsStr, 10) || 3,
      pointsPerSet: Number.parseInt(pointsStr, 10) || 15,
      winByTwo: settings.defaultWinByTwo,
      finalistsCount: 2,
      finalSetsCount: Number.parseInt(setsStr, 10) || 3,
      enforceParticipationRule: settings.enforceParticipationRule,
    };
    const generated =
      format === 'knockout'
        ? generateKnockoutFixtures(teams, cfg, false)
        : generateRoundRobinFixtures(teams, cfg, false);
    setDraftFixtures(
      generated.map((g) => ({
        id: g.id,
        teamAId: g.teamAId,
        teamBId: g.teamBId,
        roundLabel: g.roundLabel || `Match ${g.order}`,
      }))
    );
  };

  const handleAddTeam = () => {
    const count = Math.min(12, Math.max(2, Number.parseInt(playersStr, 10) || 6));
    const idx = teams.length;
    setTeams((prev) => [
      ...prev,
      {
        id: generateId('team'),
        name: `Team ${String.fromCharCode(65 + idx)}`,
        color: TEAM_COLORS[idx % TEAM_COLORS.length],
        logoPreset: LOGO_PRESETS[idx % LOGO_PRESETS.length],
        players: Array.from({ length: count }, (_, pIdx) => ({
          id: generateId('plr'),
          name: `Player ${pIdx + 1}`,
          isCaptain: pIdx === 0,
          isDefaultSubstitute: false,
        })),
      },
    ]);
  };

  const handleLaunchTournament = async () => {
    setReviewError('');
    if (!name.trim()) {
      setReviewError('Tournament name is required.');
      return;
    }
    if (teams.length < 2) {
      setReviewError('At least 2 teams are required.');
      return;
    }
    if (draftFixtures.length === 0) {
      setReviewError('Add or generate at least 1 fixture before launching.');
      return;
    }

    const setsCount = Math.min(7, Math.max(1, Number.parseInt(setsStr, 10) || 3));
    const pointsCount = Math.min(50, Math.max(1, Number.parseInt(pointsStr, 10) || 15));
    const playersCount = Math.min(12, Math.max(2, Number.parseInt(playersStr, 10) || 6));

    // Ensure unique team names and at least 2 players per team
    const seenNames = new Set<string>();
    const cleanTeams: Team[] = [];
    for (const tm of teams) {
      const cleanName = tm.name.trim();
      if (!cleanName) {
        setReviewError('Every team needs a name.');
        return;
      }
      if (seenNames.has(cleanName.toLowerCase())) {
        setReviewError(`Duplicate team name: "${cleanName}".`);
        return;
      }
      seenNames.add(cleanName.toLowerCase());

      let validPlayers = tm.players
        .map((p) => ({ ...p, name: p.name.trim() }))
        .filter((p) => p.name.length > 0);
      while (validPlayers.length < 2) {
        validPlayers = [
          ...validPlayers,
          {
            id: generateId('plr'),
            name: `Player ${validPlayers.length + 1}`,
            isCaptain: validPlayers.length === 0,
          },
        ];
      }
      cleanTeams.push({ ...tm, name: cleanName, players: validPlayers });
    }

    const teamMap = new Map(cleanTeams.map((t) => [t.id, t]));
    const builtFixtures: Fixture[] = [];
    for (let idx = 0; idx < draftFixtures.length; idx++) {
      const row = draftFixtures[idx];
      const tA = teamMap.get(row.teamAId);
      const tB = teamMap.get(row.teamBId);
      if (!tA || !tB || tA.id === tB.id) continue;
      builtFixtures.push({
        id: row.id || generateId('fix'),
        order: builtFixtures.length + 1,
        stage: format === 'knockout' ? 'knockout' : 'league',
        roundLabel: row.roundLabel.trim() || `Match ${builtFixtures.length + 1}`,
        teamAId: tA.id,
        teamBId: tB.id,
        status: 'upcoming',
        sets: createFixtureSets(tA, tB, setsCount, pointsCount, settings.defaultWinByTwo),
        aggregateScoreA: 0,
        aggregateScoreB: 0,
        winnerTeamId: null,
        winnerSide: null,
        isTie: false,
        elapsedSeconds: 0,
      });
    }

    if (builtFixtures.length === 0) {
      setReviewError('No valid fixtures found. Please check your fixture pairings.');
      return;
    }

    const now = new Date().toISOString();
    const tournament: Tournament = {
      id: generateId('trn'),
      name: name.trim(),
      date: date || todayISO(),
      venue: venue.trim() || 'GOC Main Court',
      description: 'Created via AI Fixtures Photo Import.',
      format,
      config: {
        numberOfTeams: cleanTeams.length,
        playersPerTeam: playersCount,
        setsPerFixture: setsCount,
        pointsPerSet: pointsCount,
        winByTwo: settings.defaultWinByTwo,
        finalistsCount: 2,
        finalSetsCount: setsCount,
        enforceParticipationRule: settings.enforceParticipationRule,
      },
      teams: cleanTeams,
      fixtures: builtFixtures,
      finalFixture: null,
      status: 'league',
      createdAt: now,
      updatedAt: now,
    };

    try {
      setCreating(true);
      const saved = await saveTournament(tournament);
      onCreated(saved);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Failed to create tournament.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Card className="p-5 sm:p-8 border-2 border-[#C9F34B] shadow-xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#17182C]/10">
        <div className="min-w-0">
          <Badge variant="lime" className="mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            AI QUICK CREATE • FROM PHOTO
          </Badge>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#17182C] leading-none">
            {stage === 'upload'
              ? 'Upload Fixtures Photo'
              : 'Review & Add Team Rosters'}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#17182C]/70">
            {stage === 'upload'
              ? "Snap or upload a picture of your fixtures — AI extracts tournament details, teams & matchups automatically with today's date."
              : 'Your tournament is ready! Scan each team roster photo with AI, edit players by hand, or launch now and update later.'}
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={onSwitchToManual}>
          <span>Use 4-Step Manual Wizard</span>
        </Button>
      </div>

      {/* STAGE 1: UPLOAD FIXTURES PHOTO */}
      {stage === 'upload' && (
        <div className="space-y-5">
          <input
            ref={fixturesInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFixturesFile}
          />

          <button
            type="button"
            disabled={scanningFixtures}
            onClick={() => fixturesInputRef.current?.click()}
            className={cn(
              'w-full rounded-[28px] border-3 border-dashed p-8 sm:p-12 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-3',
              scanningFixtures
                ? 'border-[#2638C7] bg-[#E6E1F6]/60 cursor-wait'
                : 'border-[#2638C7]/35 bg-[#F5F2E8] hover:bg-[#E6E1F6]/50 hover:border-[#2638C7]'
            )}
          >
            {scanningFixtures ? (
              <>
                <div className="w-16 h-16 rounded-full bg-[#2638C7] text-[#C9F34B] flex items-center justify-center shadow-lg">
                  <Loader2 className="w-8 h-8 animate-spin" />
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#2638C7]">
                  Reading Fixtures with AI...
                </div>
                <p className="text-xs sm:text-sm text-[#17182C]/70 max-w-md">
                  Extracting tournament name, teams, and matchups from your photo. This usually takes a few seconds.
                </p>
              </>
            ) : (
              <>
                <div className="w-16 h-16 rounded-3xl bg-[#2638C7] text-[#C9F34B] flex items-center justify-center shadow-lg">
                  <Camera className="w-8 h-8" />
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#17182C]">
                  Tap to Upload or Snap Fixtures Pic
                </div>
                <p className="text-xs sm:text-sm text-[#17182C]/70 max-w-md">
                  Works with WhatsApp screenshots, posters, tables, brackets, or handwritten schedules (PNG, JPG, WEBP up to 10 MB).
                </p>
                <span className="mt-1 inline-flex items-center gap-2 rounded-full bg-[#C9F34B] text-[#17182C] border border-[#17182C]/15 px-5 py-2.5 text-sm font-extrabold">
                  <Upload className="w-4 h-4" />
                  <span>Choose Fixtures Image</span>
                </span>
              </>
            )}
          </button>

          {fixturesPreviewUrl && !scanningFixtures && (
            <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl bg-[#F5F2E8] p-4 border border-[#17182C]/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fixturesPreviewUrl}
                alt="Uploaded fixtures preview"
                className="w-full sm:w-36 h-28 object-cover rounded-xl border border-[#17182C]/15"
              />
              <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                <div className="text-sm font-extrabold text-[#17182C]">
                  Last uploaded fixtures image
                </div>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void runFixturesScan(fixturesPreviewUrl)}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry AI Scan</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fixturesInputRef.current?.click()}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Upload Different Photo</span>
                  </Button>
                </div>
              </div>
            </div>
          )}

          {scanError && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-bold text-red-700"
            >
              {scanError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button variant="ghost" onClick={onSwitchToManual} className="text-[#2638C7]">
              Prefer typing manually? Open 4-step wizard →
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 2: REVIEW AUTO-EXTRACTED TOURNAMENT + ADD TEAM ROSTERS VIA PHOTO OR MANUAL */}
      {stage === 'review' && (
        <div className="space-y-6">
          {/* Success Callout */}
          <div className="rounded-2xl bg-[#C9F34B]/40 border border-[#17182C]/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-[#17182C] shrink-0 mt-0.5" />
              <div className="text-xs font-bold text-[#17182C]">
                <span>
                  AI detected <strong>{teams.length} teams</strong> and{' '}
                  <strong>{draftFixtures.length} fixtures</strong> and set today&apos;s date ({date}).
                </span>
                {aiNotes && <span className="block text-[#17182C]/75 mt-0.5">{aiNotes}</span>}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="bg-white"
              onClick={() => setStage('upload')}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Re-scan Fixtures</span>
            </Button>
          </div>

          {/* Tournament Details (editable) */}
          <div className="rounded-[24px] bg-[#F5F2E8] p-4 sm:p-5 space-y-4">
            <div className="font-display text-xl font-extrabold uppercase text-[#17182C]">
              1. Tournament Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-[#17182C]/65 mb-1">
                  Tournament Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-[#17182C]/65 mb-1">
                  Date (Default Today)
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-[#17182C]/65 mb-1">
                  Venue
                </label>
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3.5 py-2 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-[#17182C]/65 mb-1">
                  Sets / Match
                </label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={setsStr}
                  onChange={(e) => setSetsStr(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-[#17182C]/65 mb-1">
                  Points / Set
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={pointsStr}
                  onChange={(e) => setPointsStr(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-[#17182C]/65 mb-1">
                  Format
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                  className="w-full rounded-xl bg-white border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold"
                >
                  <option value="round_robin">Round Robin</option>
                  <option value="knockout">Knockout</option>
                  <option value="custom">Custom Fixtures</option>
                </select>
              </div>
            </div>
          </div>

          {/* Teams & Players via AI Photo OR Manual */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-display text-2xl font-extrabold uppercase text-[#17182C]">
                  2. Add Team Members (AI Photo or Manual)
                </div>
                <p className="text-xs text-[#17182C]/65">
                  Upload each team&apos;s photo/list screenshot to auto-fill players, or edit names right below.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={handleAddTeam}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Team</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {teams.map((team, tIdx) => {
                const isScanning = scanningTeamId === team.id;
                const status = teamScanStatus[team.id];
                return (
                  <div
                    key={team.id}
                    className="rounded-[24px] bg-[#F5F2E8] p-4 space-y-3 border border-[#17182C]/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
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
                          placeholder={`Team ${tIdx + 1}`}
                          className="flex-1 min-w-0 rounded-xl bg-white border border-[#17182C]/15 px-3 py-1.5 text-sm font-extrabold"
                        />
                      </div>
                      {teams.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setTeams((prev) => prev.filter((tm) => tm.id !== team.id));
                            setDraftFixtures((prev) =>
                              prev.filter(
                                (fx) => fx.teamAId !== team.id && fx.teamBId !== team.id
                              )
                            );
                          }}
                          aria-label="Remove team"
                          className="w-8 h-8 rounded-full bg-white text-red-600 flex items-center justify-center border border-[#17182C]/10 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* AI Scan Team Photo Button */}
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold cursor-pointer transition-all shadow-xs',
                          isScanning
                            ? 'bg-[#2638C7]/70 text-white cursor-wait'
                            : 'bg-[#2638C7] text-white hover:bg-[#1e2ea6]'
                        )}
                      >
                        {isScanning ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-[#C9F34B]" />
                        )}
                        <span>
                          {isScanning ? 'Scanning Team Photo...' : 'Scan Team Photo with AI'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isScanning}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleTeamPhotoFile(team.id, team.name, f);
                          }}
                        />
                      </label>
                      <span className="text-[11px] font-bold text-[#17182C]/55">
                        or edit manually below
                      </span>
                    </div>

                    {status?.ok && (
                      <p className="rounded-xl bg-[#C9F34B]/50 px-3 py-1.5 text-[11px] font-extrabold text-[#17182C]">
                        ✓ {status.ok}
                      </p>
                    )}
                    {status?.err && (
                      <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-1.5 text-[11px] font-bold text-red-700">
                        {status.err}
                      </p>
                    )}

                    {/* Colors & Logo */}
                    <div className="flex flex-wrap items-center gap-1">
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

                    {/* Players List */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#17182C]/60">
                        <span>Players ({team.players.length})</span>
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
                          <span>Add Player</span>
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
                              aria-label="Remove player"
                              className="w-7 h-7 rounded-full bg-white text-red-600 flex items-center justify-center border border-[#17182C]/10 cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Extracted Fixtures Schedule */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="font-display text-2xl font-extrabold uppercase text-[#17182C]">
                  3. Fixtures ({draftFixtures.length})
                </div>
                <Badge variant={fixturesSource === 'image' ? 'lime' : 'lavender'}>
                  {fixturesSource === 'image' ? 'Auto-Assigned from Photo' : 'Auto-Generated Schedule'}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    handleRegenerateFixtures();
                    setFixturesSource('auto_generated');
                  }}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Auto-Generate</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (teams.length < 2) return;
                    setDraftFixtures((prev) => [
                      ...prev,
                      {
                        id: generateId('fix'),
                        teamAId: teams[0].id,
                        teamBId: teams[1].id,
                        roundLabel: `Match ${prev.length + 1}`,
                      },
                    ]);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Match</span>
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              {draftFixtures.map((fx, idx) => (
                <div
                  key={fx.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5F2E8] px-3.5 py-2.5 border border-[#17182C]/10"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                    <span className="w-6 h-6 rounded-full bg-[#17182C] text-[#C9F34B] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <select
                      value={fx.teamAId}
                      onChange={(e) =>
                        setDraftFixtures((prev) =>
                          prev.map((row) =>
                            row.id === fx.id ? { ...row, teamAId: e.target.value } : row
                          )
                        )
                      }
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
                      value={fx.teamBId}
                      onChange={(e) =>
                        setDraftFixtures((prev) =>
                          prev.map((row) =>
                            row.id === fx.id ? { ...row, teamBId: e.target.value } : row
                          )
                        )
                      }
                      className="min-w-0 max-w-full rounded-xl bg-white border border-[#17182C]/15 px-2.5 py-1.5 text-xs font-extrabold"
                    >
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={fx.roundLabel}
                      onChange={(e) =>
                        setDraftFixtures((prev) =>
                          prev.map((row) =>
                            row.id === fx.id ? { ...row, roundLabel: e.target.value } : row
                          )
                        )
                      }
                      placeholder={`Match ${idx + 1}`}
                      className="w-28 rounded-xl bg-white border border-[#17182C]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#17182C]/75"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftFixtures((prev) => prev.filter((row) => row.id !== fx.id))
                    }
                    aria-label="Remove fixture"
                    className="w-7 h-7 rounded-full bg-white text-red-600 flex items-center justify-center border border-[#17182C]/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {reviewError && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700"
            >
              {reviewError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#17182C]/10">
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              variant="lime"
              size="lg"
              disabled={creating}
              onClick={() => void handleLaunchTournament()}
            >
              <Trophy className="w-4 h-4" />
              <span>{creating ? 'Creating Tournament...' : 'Launch Tournament'}</span>
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
