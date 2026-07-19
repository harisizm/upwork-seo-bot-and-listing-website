import { runSync } from '@/lib/sync';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await runSync();
    return NextResponse.json({ success: true, message: 'Sync process completed successfully.' });
  } catch (err) {
    console.error('[API Sync Error] Trigger failed:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
