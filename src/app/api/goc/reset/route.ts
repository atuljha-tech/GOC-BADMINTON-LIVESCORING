import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import {
  AppSettingsModel,
  IndividualMatchModel,
  TournamentModel,
} from '@/lib/db/models';

export async function DELETE() {
  try {
    await connectToDatabase();
    await Promise.all([
      TournamentModel.deleteMany({}),
      IndividualMatchModel.deleteMany({}),
      AppSettingsModel.deleteMany({}),
    ]);
    return NextResponse.json({ reset: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to reset database';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
