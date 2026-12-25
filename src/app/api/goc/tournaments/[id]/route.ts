import { NextRequest, NextResponse, connection } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import { TournamentModel, stripMongoFields } from '@/lib/db/models';
import { isAuthenticatedRequest, requireScorer, unauthorizedResponse } from '@/lib/auth';
import type { Tournament } from '@/types';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
  try {
    const { id } = await context.params;
    await connectToDatabase();
    const doc = await TournamentModel.findOne({ id }).lean();
    if (!doc) {
      return NextResponse.json(null, { status: 404 });
    }
    return NextResponse.json(stripMongoFields(doc));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to get tournament';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireScorer(req);
  if (denied) return denied;
  try {
    const { id } = await context.params;
    const body = (await req.json()) as Tournament;
    await connectToDatabase();

    const updated: Tournament = {
      ...body,
      id,
      updatedAt: new Date().toISOString(),
    };

    const doc = await TournamentModel.findOneAndUpdate(
      { id },
      { $set: updated },
      { upsert: true, new: true, lean: true }
    );

    return NextResponse.json(stripMongoFields(doc as unknown as Record<string, unknown>));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save tournament';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireScorer(req);
  if (denied) return denied;
  try {
    const { id } = await context.params;
    await connectToDatabase();
    await TournamentModel.deleteOne({ id });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete tournament';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
