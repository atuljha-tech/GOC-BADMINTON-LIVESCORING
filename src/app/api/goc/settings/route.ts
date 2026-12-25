import { NextRequest, NextResponse, connection } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import { AppSettingsModel, stripMongoFields } from '@/lib/db/models';
import { DEFAULT_APP_SETTINGS } from '@/lib/storage/repository';
import { isAuthenticatedRequest, requireScorer, unauthorizedResponse } from '@/lib/auth';
import type { AppSettings } from '@/types';

export async function GET(req: NextRequest) {
  await connection();
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
  try {
    await connectToDatabase();
    const doc = await AppSettingsModel.findOne({ key: 'global' }).lean();
    if (!doc) {
      return NextResponse.json(DEFAULT_APP_SETTINGS);
    }
    const clean = stripMongoFields(doc as unknown as Record<string, unknown>);
    delete (clean as Record<string, unknown>).key;
    return NextResponse.json({ ...DEFAULT_APP_SETTINGS, ...clean });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load settings';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const denied = requireScorer(req);
  if (denied) return denied;
  try {
    const body = (await req.json()) as Partial<AppSettings>;
    await connectToDatabase();
    const merged: AppSettings = { ...DEFAULT_APP_SETTINGS, ...body };
    await AppSettingsModel.findOneAndUpdate(
      { key: 'global' },
      { $set: { key: 'global', ...merged } },
      { upsert: true, new: true }
    );
    return NextResponse.json(merged);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save settings';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
