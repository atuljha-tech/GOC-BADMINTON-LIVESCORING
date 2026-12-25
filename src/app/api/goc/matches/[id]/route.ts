import { NextRequest, NextResponse, connection } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import { IndividualMatchModel, stripMongoFields } from '@/lib/db/models';
import { isAuthenticatedRequest, requireScorer, unauthorizedResponse } from '@/lib/auth';
import type { IndividualMatch } from '@/types';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
  try {
    const { id } = await context.params;
    await connectToDatabase();
    const doc = await IndividualMatchModel.findOne({ id }).lean();
    if (!doc) {
      return NextResponse.json(null, { status: 404 });
    }
    return NextResponse.json(stripMongoFields(doc));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to get match';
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
    const body = (await req.json()) as IndividualMatch;
    await connectToDatabase();

    const updated: IndividualMatch = {
      ...body,
      id,
      updatedAt: new Date().toISOString(),
    };

    const doc = await IndividualMatchModel.findOneAndUpdate(
      { id },
      { $set: updated },
      { upsert: true, new: true, lean: true }
    );

    return NextResponse.json(stripMongoFields(doc as unknown as Record<string, unknown>));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save match';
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
    await IndividualMatchModel.deleteOne({ id });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete match';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
