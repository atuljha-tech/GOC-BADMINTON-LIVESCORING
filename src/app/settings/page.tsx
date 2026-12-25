'use client';

import React, { useState } from 'react';
import { useGocData } from '@/lib/storage/context';
import { useAuth } from '@/components/auth/AuthGate';
import { DEFAULT_APP_SETTINGS } from '@/lib/storage/repository';
import { AppSettings, GocExportBundle } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CheckCircle2, Database, Download, RotateCcw, Trash2, Upload } from 'lucide-react';

export default function SettingsPage() {
  const { isScorer, switchToScorerLogin } = useAuth();
  const {
    isHydrated,
    backendName,
    dbConnected,
    dbError,
    migration,
    settings,
    tournaments,
    individualMatches,
    saveSettings,
    exportAll,
    importBundle,
    clearLegacyLocalStorage,
    resetAllData,
  } = useGocData();

  const [draftOverride, setDraftOverride] = useState<AppSettings | null>(null);
  const draft = draftOverride ?? settings;
  const setDraft = (updater: AppSettings | ((prev: AppSettings) => AppSettings)) => {
    setDraftOverride((prev) => {
      const base = prev ?? settings;
      return typeof updater === 'function' ? updater(base) : updater;
    });
  };
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    const normalized: AppSettings = {
      ...draft,
      defaultPointsPerSet: Math.min(50, Math.max(1, draft.defaultPointsPerSet || 15)),
      defaultSetsPerFixture: Math.min(7, Math.max(1, draft.defaultSetsPerFixture || 3)),
      defaultTeamsCount: Math.min(16, Math.max(2, draft.defaultTeamsCount || 4)),
      defaultPlayersPerTeam: Math.min(12, Math.max(2, draft.defaultPlayersPerTeam || 6)),
    };
    await saveSettings(normalized);
    setDraftOverride(null);
    setStatusMsg('Settings saved! New matches and tournaments will use these defaults.');
  };

  const handleExportAll = async () => {
    const bundle = await exportAll();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goc-sports-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported full JSON backup successfully.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusMsg('');
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as GocExportBundle;
      if (!parsed || (!parsed.tournament && !parsed.tournaments && !parsed.individualMatches)) {
        setErrorMsg('Invalid GOC Sports JSON file format.');
        return;
      }
      const res = await importBundle(parsed);
      setStatusMsg(
        `Imported ${res.tournamentsImported} tournament(s) and ${res.matchesImported} individual match(es).`
      );
    } catch {
      setErrorMsg('Could not parse JSON file. Ensure it is a valid GOC Sports export.');
    } finally {
      e.target.value = '';
    }
  };

  const handleResetAll = async () => {
    await resetAllData();
    setStatusMsg('All application data has been reset to defaults.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <Badge variant="lavender" className="mb-2">
          CONFIGURATION &amp; DATA
        </Badge>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-[#17182C] leading-none">
          Settings
        </h1>
        <p className="mt-1.5 text-sm text-[#17182C]/70">
          Configure default GOC tournament rules, export/import backups, and inspect storage
          architecture.
        </p>
      </div>

      {!isScorer && (
        <div className="rounded-2xl bg-[#E6E1F6] border border-[#2638C7]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-[#17182C]">
          <span>
            You are in <strong>Normal Viewer (Read-Only)</strong> mode. Sign in as a Scorer to edit
            settings, import backups, or reset data.
          </span>
          <Button variant="primary" size="sm" onClick={switchToScorerLogin}>
            Sign In as Scorer
          </Button>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-2xl bg-[#C9F34B] border border-[#17182C]/15 px-4 py-3 text-xs font-extrabold text-[#17182C] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-bold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Default GOC Tournament Configuration */}
      <Card className="p-5 sm:p-7">
        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase">
                Default Scoring &amp; Tournament Rules
              </h2>
              <p className="text-xs text-[#17182C]/65">
                GOC default: 4 teams, 6 players/team, 3 sets/match, 15 points/set, Top 2 Final,
                Cumulative Points (all customizable per tournament).
              </p>
            </div>
            {isScorer && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDraft(DEFAULT_APP_SETTINGS)}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore GOC Defaults</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Default Points / Set
              </label>
              <input
                type="number"
                min={1}
                max={50}
                disabled={!isScorer}
                value={draft.defaultPointsPerSet || ''}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    defaultPointsPerSet: e.target.value === '' ? 0 : Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold disabled:bg-[#F5F2E8] disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Sets / Match
              </label>
              <input
                type="number"
                min={1}
                max={7}
                disabled={!isScorer}
                value={draft.defaultSetsPerFixture || ''}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    defaultSetsPerFixture: e.target.value === '' ? 0 : Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold disabled:bg-[#F5F2E8] disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Default Teams
              </label>
              <input
                type="number"
                min={2}
                max={16}
                disabled={!isScorer}
                value={draft.defaultTeamsCount || ''}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    defaultTeamsCount: e.target.value === '' ? 0 : Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold disabled:bg-[#F5F2E8] disabled:opacity-75"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold uppercase text-[#17182C]/70 mb-1">
                Players / Team
              </label>
              <input
                type="number"
                min={2}
                max={12}
                disabled={!isScorer}
                value={draft.defaultPlayersPerTeam || ''}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    defaultPlayersPerTeam: e.target.value === '' ? 0 : Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-[#17182C]/15 px-3.5 py-2 text-sm font-bold disabled:bg-[#F5F2E8] disabled:opacity-75"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                disabled={!isScorer}
                checked={draft.enforceParticipationRule}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, enforceParticipationRule: e.target.checked }))
                }
                className="w-4 h-4 accent-[#2638C7]"
              />
              <span>
                Enforce full-squad participation rule across league sets (require organiser override
                if any player sits out all sets)
              </span>
            </label>

            <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                disabled={!isScorer}
                checked={draft.defaultWinByTwo}
                onChange={(e) => setDraft((d) => ({ ...d, defaultWinByTwo: e.target.checked }))}
                className="w-4 h-4 accent-[#2638C7]"
              />
              <span>Default to Win-by-2 points at deuce</span>
            </label>
          </div>

          <div className="rounded-2xl bg-[#F5F2E8] p-4 text-xs space-y-1">
            <div className="font-extrabold uppercase text-[#2638C7]">
              Tournament Ranking Policy (Fixed GOC Rule)
            </div>
            <p className="text-[#17182C]/75">
              Cumulative points scored across all sets (no bonus match-win points). Top 2 qualify
              for Final. Tiebreakers: Point Difference → Points Ratio → Head-to-Head → Organiser
              Decision.
            </p>
          </div>

          {isScorer && (
            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="lg">
                Save Preferences
              </Button>
            </div>
          )}
        </form>
      </Card>

      {/* Data Export / Import & Storage Architecture */}
      <Card className="p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Data Backup &amp; Storage
            </h2>
            <p className="text-xs text-[#17182C]/65">
              Currently storing {isHydrated ? tournaments.length : 0} tournament(s) and{' '}
              {isHydrated ? individualMatches.length : 0} individual match(es) in MongoDB Atlas.
            </p>
          </div>
          <Badge variant={dbConnected ? 'lime' : 'coral'}>
            <Database className="w-3.5 h-3.5" />
            {dbConnected ? `Connected: ${backendName}` : 'MongoDB Offline'}
          </Badge>
        </div>

        {dbError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-bold text-red-700">
            Database Error: {dbError}
          </div>
        )}

        {migration.status === 'migrated' && (
          <div className="rounded-2xl bg-[#F5F2E8] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-extrabold text-[#2638C7]">
                LocalStorage → MongoDB Migration Verified
              </span>
              <span className="block text-[#17182C]/70 mt-0.5">
                Migrated {migration.tournamentsMigrated} tournament(s) and{' '}
                {migration.matchesMigrated} match(es) safely.
                {migration.hasLegacyLocalData
                  ? ' Legacy LocalStorage snapshot is preserved.'
                  : ' Legacy LocalStorage cache cleared.'}
              </span>
            </div>
            {isScorer && migration.hasLegacyLocalData && (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await clearLegacyLocalStorage();
                  setStatusMsg('Cleared legacy LocalStorage cache after MongoDB verification.');
                }}
              >
                Clear Legacy LocalStorage
              </Button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={handleExportAll}>
            <Download className="w-4 h-4" />
            <span>Export All Data (JSON)</span>
          </Button>

          {isScorer && (
            <>
              <label className="inline-flex items-center gap-2 rounded-full bg-[#C9F34B] text-[#17182C] border border-[#17182C]/15 px-5 py-2.5 text-sm font-bold cursor-pointer hover:bg-[#bce837]">
                <Upload className="w-4 h-4" />
                <span>Import JSON</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImportFile}
                />
              </label>

              <Button
                variant="danger"
                className="sm:ml-auto"
                onClick={() => setShowResetConfirm(true)}
              >
                <Trash2 className="w-4 h-4" />
                <span>Reset Application Data</span>
              </Button>
            </>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={handleResetAll}
        title="Reset All Application Data?"
        description="This will permanently clear all tournaments, individual matches, and custom settings from LocalStorage. Export a JSON backup first if you want to keep your records."
        confirmLabel="Yes, Erase Everything"
      />
    </div>
  );
}
