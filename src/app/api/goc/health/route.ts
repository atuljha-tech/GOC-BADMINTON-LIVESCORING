import { NextRequest, NextResponse, connection } from 'next/server';
import { connectToDatabase } from '@/lib/db/mongodb';
import { isAuthenticatedRequest, unauthorizedResponse } from '@/lib/auth';

export async function GET(req: NextRequest) {
  await connection();
  if (!isAuthenticatedRequest(req)) return unauthorizedResponse();
  try {
    const conn = await connectToDatabase();
    const db = conn.connection.db;
    if (!db) {
      return NextResponse.json({ ok: false, error: 'Database handle unavailable' }, { status: 500 });
    }
    await db.admin().command({ ping: 1 });
    return NextResponse.json({
      ok: true,
      backend: 'mongodb',
      database: db.databaseName,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Database connection error';
    return NextResponse.json(
      { ok: false, error: message.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[REDACTED]') },
      { status: 500 }
    );
  }
}
