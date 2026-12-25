import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import {
  AppSettingsModel,
  IndividualMatchModel,
  TournamentModel,
} from '@/lib/db/models';
import { DEFAULT_APP_SETTINGS } from '@/lib/storage/repository';
import { isAuthenticatedRequest, unauthorizedResponse } from '@/lib/auth';
import type { GocExportBundle, IndividualMatch, Tournament } from '@/types';

interface ImportPayload extends GocExportBundle {
  /** When true (used for initial LocalStorage migration), only inserts docs whose ID doesn't exist yet */
  skipExisting?: boolean;
}

export async function POST(req: NextRequest) {
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
  try {
    const bundle = (await req.json()) as ImportPayload;
    await connectToDatabase();

    let tournamentsImported = 0;
    let matchesImported = 0;
    const skipExisting = Boolean(bundle.skipExisting);

    const tournamentsToSave: Tournament[] = [];
    if (bundle.tournament && bundle.tournament.id) {
      tournamentsToSave.push(bundle.tournament);
    }
    if (Array.isArray(bundle.tournaments)) {
      for (const t of bundle.tournaments) {
        if (t && t.id && t.name && Array.isArray(t.teams)) {
          tournamentsToSave.push(t);
        }
      }
    }

    for (const t of tournamentsToSave) {
      if (skipExisting) {
        const res = await TournamentModel.updateOne(
          { id: t.id },
          { $setOnInsert: t },
          { upsert: true }
        );
        if (res.upsertedCount > 0) tournamentsImported += 1;
      } else {
        await TournamentModel.updateOne({ id: t.id }, { $set: t }, { upsert: true });
        tournamentsImported += 1;
      }
    }

    const matchesToSave: IndividualMatch[] = [];
    if (Array.isArray(bundle.individualMatches)) {
      for (const m of bundle.individualMatches) {
        if (m && m.id && m.teamA && m.teamB) {
          matchesToSave.push(m);
        }
      }
    }

    for (const m of matchesToSave) {
      if (skipExisting) {
        const res = await IndividualMatchModel.updateOne(
          { id: m.id },
          { $setOnInsert: m },
          { upsert: true }
        );
        if (res.upsertedCount > 0) matchesImported += 1;
      } else {
        await IndividualMatchModel.updateOne({ id: m.id }, { $set: m }, { upsert: true });
        matchesImported += 1;
      }
    }

    if (bundle.settings) {
      const merged = { ...DEFAULT_APP_SETTINGS, ...bundle.settings };
      if (skipExisting) {
        await AppSettingsModel.updateOne(
          { key: 'global' },
          { $setOnInsert: { key: 'global', ...merged } },
          { upsert: true }
        );
      } else {
        await AppSettingsModel.updateOne(
          { key: 'global' },
          { $set: { key: 'global', ...merged } },
          { upsert: true }
        );
      }
    }

    return NextResponse.json({
      tournamentsImported,
      matchesImported,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to import bundle';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
