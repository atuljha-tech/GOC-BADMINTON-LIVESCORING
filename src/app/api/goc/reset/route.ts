import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import { isAuthenticatedRequest, unauthorizedResponse } from '@/lib/auth';
import {
  AppSettingsModel,
  IndividualMatchModel,
  TournamentModel,
} from '@/lib/db/models';

export async function DELETE(req: NextRequest) {
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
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
