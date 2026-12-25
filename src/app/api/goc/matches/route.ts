import { NextRequest, NextResponse, connection } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import { IndividualMatchModel, stripMongoFields } from '@/lib/db/models';
import { isAuthenticatedRequest, unauthorizedResponse } from '@/lib/auth';

export async function GET(req: NextRequest) {
  await connection();
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
  try {
    await connectToDatabase();
    const docs = await IndividualMatchModel.find({}).sort({ updatedAt: -1 }).lean();
    return NextResponse.json(docs.map((d) => stripMongoFields(d)));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to list matches';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
