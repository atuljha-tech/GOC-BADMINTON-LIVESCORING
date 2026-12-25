import { NextRequest, NextResponse, connection } from 'next/server';
import { getSessionRole } from '@/lib/auth';

export async function GET(req: NextRequest) {
  await connection();
  const role = getSessionRole(req);
  return NextResponse.json(
    { authenticated: role !== null, role },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
