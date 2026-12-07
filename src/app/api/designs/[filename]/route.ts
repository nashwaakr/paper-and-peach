import { NextRequest, NextResponse } from 'next/server';
import { readDesignFile } from '@/lib/server/orderRepo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteCtx = { params: Promise<{ filename: string }> };

export async function GET(request: NextRequest, ctx: RouteCtx) {
  const { filename } = await ctx.params;
  const file = await readDesignFile(filename);

  if (!file) {
    return NextResponse.json({ error: 'File desain tidak ditemukan.' }, { status: 404 });
  }

  const download = request.nextUrl.searchParams.get('download') === '1';
  const headers: Record<string, string> = {
    'Content-Type': file.contentType,
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  };

  if (download) {
    headers['Content-Disposition'] = `attachment; filename="${filename}"`;
  }

  return new Response(new Uint8Array(file.buffer), { headers });
}
