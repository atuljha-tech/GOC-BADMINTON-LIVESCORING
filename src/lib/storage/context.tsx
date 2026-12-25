'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppSettings, GocExportBundle, IndividualMatch, Tournament } from '@/types';
import { DEFAULT_APP_SETTINGS, StorageRepository } from './repository';
import { LocalStorageRepository } from './local-storage';
import { MongoRepository } from './mongo-repository';
import { createDemoTournament } from '@/lib/tournament/demo';
import { useAuth } from '@/components/auth/AuthGate';

const MIGRATION_FLAG_KEY = 'goc_sports_mongo_migrated_v1';

export interface MigrationSummary {
  status: 'idle' | 'migrated' | 'none_needed' | 'error';
  migratedAt?: string;
  tournamentsMigrated: number;
  matchesMigrated: number;
  hasLegacyLocalData: boolean;
  error?: string;
}

interface GocDataContextValue {
  isHydrated: boolean;
  backendName: StorageRepository['backendName'];
  dbConnected: boolean;
  dbError: string | null;
  migration: MigrationSummary;
  tournaments: Tournament[];
  individualMatches: IndividualMatch[];
  settings: AppSettings;
  refresh: () => Promise<void>;
  saveTournament: (tournament: Tournament) => Promise<Tournament>;
  deleteTournament: (id: string) => Promise<void>;
  saveIndividualMatch: (match: IndividualMatch) => Promise<IndividualMatch>;
  deleteIndividualMatch: (id: string) => Promise<void>;
  saveSettings: (settings: AppSettings) => Promise<AppSettings>;
  exportAll: () => Promise<GocExportBundle>;
  importBundle: (bundle: GocExportBundle) => Promise<{
    tournamentsImported: number;
    matchesImported: number;
  }>;
  loadDemoTournament: () => Promise<Tournament>;
  clearLegacyLocalStorage: () => Promise<void>;
  resetAllData: () => Promise<void>;
}

const GocDataContext = createContext<GocDataContextValue | null>(null);

export function GocDataProvider({ children }: { children: React.ReactNode }) {
  const { isScorer } = useAuth();
  const mongoRepo = useMemo(() => new MongoRepository('/api/goc'), []);
  const localRepo = useMemo(() => new LocalStorageRepository(), []);

  const [isHydrated, setIsHydrated] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [migration, setMigration] = useState<MigrationSummary>({
    status: 'idle',
    tournamentsMigrated: 0,
    matchesMigrated: 0,
    hasLegacyLocalData: false,
  });

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [individualMatches, setIndividualMatches] = useState<IndividualMatch[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);

  const loadAndMigrate = useCallback(async () => {
    const localBundle = await localRepo.exportAll();
    const hasLegacyLocalData =
      (localBundle.tournaments?.length ?? 0) > 0 ||
      (localBundle.individualMatches?.length ?? 0) > 0;

    try {
      const health = await mongoRepo.checkHealth();
      if (!health.ok) {
        throw new Error(health.error || 'MongoDB health check failed');
      }

      let migrationResult: MigrationSummary = {
        status: 'none_needed',
        tournamentsMigrated: 0,
        matchesMigrated: 0,
        hasLegacyLocalData,
      };

      const alreadyMigratedRaw =
        typeof window !== 'undefined' ? window.localStorage.getItem(MIGRATION_FLAG_KEY) : null;

      if (isScorer && hasLegacyLocalData && !alreadyMigratedRaw) {
        const imported = await mongoRepo.importBundle(localBundle, { skipExisting: true });
        const [verifyTournaments, verifyMatches] = await Promise.all([
          mongoRepo.listTournaments(),
          mongoRepo.listIndividualMatches(),
        ]);

        const verifiedAllTournaments = (localBundle.tournaments ?? []).every((lt) =>
          verifyTournaments.some((mt) => mt.id === lt.id)
        );
        const verifiedAllMatches = (localBundle.individualMatches ?? []).every((lm) =>
          verifyMatches.some((mm) => mm.id === lm.id)
        );

        if (!verifiedAllTournaments || !verifiedAllMatches) {
          throw new Error('Migration verification read-back failed; LocalStorage kept intact.');
        }

        const migratedAt = new Date().toISOString();
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(
            MIGRATION_FLAG_KEY,
            JSON.stringify({
              migratedAt,
              tournamentsMigrated: imported.tournamentsImported,
              matchesMigrated: imported.matchesImported,
            })
          );
        }

        migrationResult = {
          status: 'migrated',
          migratedAt,
          tournamentsMigrated: imported.tournamentsImported,
          matchesMigrated: imported.matchesImported,
          hasLegacyLocalData,
        };
      } else if (alreadyMigratedRaw) {
        try {
          const parsed = JSON.parse(alreadyMigratedRaw) as {
            migratedAt?: string;
            tournamentsMigrated?: number;
            matchesMigrated?: number;
          };
          migrationResult = {
            status: 'migrated',
            migratedAt: parsed.migratedAt,
            tournamentsMigrated: parsed.tournamentsMigrated ?? 0,
            matchesMigrated: parsed.matchesMigrated ?? 0,
            hasLegacyLocalData,
          };
        } catch {
          // ignore malformed flag
        }
      }

      const [loadedTournaments, loadedMatches, loadedSettings] = await Promise.all([
        mongoRepo.listTournaments(),
        mongoRepo.listIndividualMatches(),
        mongoRepo.getSettings(),
      ]);

      setTournaments(loadedTournaments);
      setIndividualMatches(loadedMatches);
      setSettings(loadedSettings);
      setDbConnected(true);
      setDbError(null);
      setMigration(migrationResult);
      setIsHydrated(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to MongoDB Atlas';
      setDbConnected(false);
      setDbError(msg);
      setMigration({
        status: 'error',
        tournamentsMigrated: 0,
        matchesMigrated: 0,
        hasLegacyLocalData,
        error: msg,
      });
      setTournaments(localBundle.tournaments ?? []);
      setIndividualMatches(localBundle.individualMatches ?? []);
      setSettings(localBundle.settings ?? DEFAULT_APP_SETTINGS);
      setIsHydrated(true);
    }
  }, [isScorer, localRepo, mongoRepo]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      await loadAndMigrate();
    });
    return () => {
      active = false;
    };
  }, [loadAndMigrate]);

  const refresh = useCallback(async () => {
    await loadAndMigrate();
  }, [loadAndMigrate]);

  const saveTournament = useCallback(
    async (tournament: Tournament) => {
      const saved = await mongoRepo.saveTournament(tournament);
      setTournaments((prev) => {
        const idx = prev.findIndex((t) => t.id === saved.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = saved;
          return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        }
        return [saved, ...prev];
      });
      return saved;
    },
    [mongoRepo]
  );

  const deleteTournament = useCallback(
    async (id: string) => {
      await mongoRepo.deleteTournament(id);
      setTournaments((prev) => prev.filter((t) => t.id !== id));
    },
    [mongoRepo]
  );

  const saveIndividualMatch = useCallback(
    async (match: IndividualMatch) => {
      const saved = await mongoRepo.saveIndividualMatch(match);
      setIndividualMatches((prev) => {
        const idx = prev.findIndex((m) => m.id === saved.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = saved;
          return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        }
        return [saved, ...prev];
      });
      return saved;
    },
    [mongoRepo]
  );

  const deleteIndividualMatch = useCallback(
    async (id: string) => {
      await mongoRepo.deleteIndividualMatch(id);
      setIndividualMatches((prev) => prev.filter((m) => m.id !== id));
    },
    [mongoRepo]
  );

  const saveSettings = useCallback(
    async (next: AppSettings) => {
      const saved = await mongoRepo.saveSettings(next);
      setSettings(saved);
      return saved;
    },
    [mongoRepo]
  );

  const exportAll = useCallback(() => mongoRepo.exportAll(), [mongoRepo]);

  const importBundle = useCallback(
    async (bundle: GocExportBundle) => {
      const result = await mongoRepo.importBundle(bundle);
      await refresh();
      return result;
    },
    [mongoRepo, refresh]
  );

  const loadDemoTournament = useCallback(async () => {
    const demo = createDemoTournament();
    return saveTournament(demo);
  }, [saveTournament]);

  const clearLegacyLocalStorage = useCallback(async () => {
    await localRepo.resetAll();
    setMigration((prev) => ({ ...prev, hasLegacyLocalData: false }));
  }, [localRepo]);

  const resetAllData = useCallback(async () => {
    await mongoRepo.resetAll();
    await localRepo.resetAll();
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(MIGRATION_FLAG_KEY);
    }
    await refresh();
  }, [mongoRepo, localRepo, refresh]);

  const value: GocDataContextValue = {
    isHydrated,
    backendName: mongoRepo.backendName,
    dbConnected,
    dbError,
    migration,
    tournaments,
    individualMatches,
    settings,
    refresh,
    saveTournament,
    deleteTournament,
    saveIndividualMatch,
    deleteIndividualMatch,
    saveSettings,
    exportAll,
    importBundle,
    loadDemoTournament,
    clearLegacyLocalStorage,
    resetAllData,
  };

  return <GocDataContext.Provider value={value}>{children}</GocDataContext.Provider>;
}

export function useGocData(): GocDataContextValue {
  const ctx = useContext(GocDataContext);
  if (!ctx) {
    throw new Error('useGocData must be used within a GocDataProvider');
  }
  return ctx;
}
