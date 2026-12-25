import { NextRequest, NextResponse, connection } from 'next/server';
import { isAuthenticatedRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  await connection();
  const authenticated = isAuthenticatedRequest(req);
  return NextResponse.json(
    { authenticated },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
