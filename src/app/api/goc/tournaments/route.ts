import { NextResponse, connection } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import { TournamentModel, stripMongoFields } from '@/lib/db/models';

export async function GET() {
  await connection();
  try {
    await connectToDatabase();
    const docs = await TournamentModel.find({}).sort({ updatedAt: -1 }).lean();
    return NextResponse.json(docs.map((d) => stripMongoFields(d)));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to list tournaments';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
