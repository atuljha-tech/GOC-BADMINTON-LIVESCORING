import { NextRequest, NextResponse, connection } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import {
  AppSettingsModel,
  IndividualMatchModel,
  TournamentModel,
  stripMongoFields,
} from '@/lib/db/models';
import { DEFAULT_APP_SETTINGS } from '@/lib/storage/repository';
import { isAuthenticatedRequest, unauthorizedResponse } from '@/lib/auth';
import type { AppSettings, GocExportBundle, IndividualMatch, Tournament } from '@/types';

export async function GET(req: NextRequest) {
  await connection();
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
  try {
    await connectToDatabase();
    const [tournaments, matches, settingsDoc] = await Promise.all([
      TournamentModel.find({}).sort({ updatedAt: -1 }).lean(),
      IndividualMatchModel.find({}).sort({ updatedAt: -1 }).lean(),
      AppSettingsModel.findOne({ key: 'global' }).lean(),
    ]);

    const cleanSettings: AppSettings = settingsDoc
      ? {
          ...DEFAULT_APP_SETTINGS,
          ...(stripMongoFields(settingsDoc as unknown as Record<string, unknown>) as Partial<AppSettings>),
        }
      : DEFAULT_APP_SETTINGS;

    const bundle: GocExportBundle = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      type: 'full_backup',
      tournaments: tournaments.map((t) =>
        stripMongoFields(t as unknown as Record<string, unknown>) as unknown as Tournament
      ),
      individualMatches: matches.map((m) =>
        stripMongoFields(m as unknown as Record<string, unknown>) as unknown as IndividualMatch
      ),
      settings: cleanSettings,
    };

    return NextResponse.json(bundle);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to export data';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
