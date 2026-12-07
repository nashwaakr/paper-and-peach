import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  mapPhotoboothFrameRow,
  sanitizeFrameSlots,
  type PhotoboothFrameLayoutType,
  type PhotoboothFrameRow,
} from '@/types/photoboothFrame';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 15 * 1024 * 1024;
const VALID_LAYOUTS: PhotoboothFrameLayoutType[] = [
  'single_1',
  'strip_3',
  'strip_4',
  'grid_2x2',
  'twin_strip',
];

function slugifyName(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44);
  return `${clean || 'frame'}-${crypto.randomBytes(3).toString('hex')}`;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const onlyActive = request.nextUrl.searchParams.get('active') === '1';

    let query = supabase
      .from('photobooth_frames')
      .select('*')
      .order('created_at', { ascending: false });

    if (onlyActive) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json(
        {
          frames: [],
          error: error.message,
          schemaMissing:
            error.code === '42P01' ||
            error.message.includes('photobooth_frames') ||
            error.message.includes('schema cache'),
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const frames = ((data ?? []) as PhotoboothFrameRow[]).map(mapPhotoboothFrameRow);
    return NextResponse.json({ frames }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[GET /api/photobooth-frames] error:', error);
    return NextResponse.json(
      { frames: [], error: 'Gagal memuat daftar frame photobooth.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Akses ditolak. Silakan masuk sebagai admin.' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('image') as File | null;
    const name = String(formData.get('name') ?? '').trim().slice(0, 100);
    const rawLayout = String(formData.get('layoutType') ?? 'strip_4') as PhotoboothFrameLayoutType;
    const layoutType: PhotoboothFrameLayoutType = VALID_LAYOUTS.includes(rawLayout)
      ? rawLayout
      : 'strip_4';
    const canvasWidth = Math.max(100, Math.round(Number(formData.get('canvasWidth') ?? 600)));
    const canvasHeight = Math.max(100, Math.round(Number(formData.get('canvasHeight') ?? 1800)));
    const isTwinStrip = String(formData.get('isTwinStrip') ?? 'false') === 'true';
    const isActive = String(formData.get('isActive') ?? 'true') === 'true';
    const slotsRaw = String(formData.get('slots') ?? '[]');

    if (name.length < 2) {
      return NextResponse.json({ error: 'Nama frame minimal 2 karakter.' }, { status: 400 });
    }
    if (!file || file.size === 0) {
      return NextResponse.json(
        { error: 'File frame PNG transparan wajib diunggah.' },
        { status: 400 }
      );
    }
    if (file.type !== 'image/png') {
      return NextResponse.json(
        { error: 'Format frame harus PNG transparan (.png).' },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran file frame maksimal 15 MB.' },
        { status: 400 }
      );
    }

    let parsedSlots: unknown = [];
    try {
      parsedSlots = JSON.parse(slotsRaw);
    } catch {
      parsedSlots = [];
    }
    const slots = sanitizeFrameSlots(parsedSlots);
    if (slots.length === 0) {
      return NextResponse.json(
        { error: 'Minimal harus ada 1 slot foto pada frame.' },
        { status: 400 }
      );
    }

    const storagePath = `${slugifyName(name)}.png`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from('photobooth-frames')
      .upload(storagePath, buffer, {
        contentType: 'image/png',
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Gagal mengunggah PNG frame ke Storage: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: pub } = supabase.storage.from('photobooth-frames').getPublicUrl(storagePath);

    const { data, error: insertError } = await supabase
      .from('photobooth_frames')
      .insert({
        name,
        layout_type: layoutType,
        frame_image_url: pub.publicUrl,
        canvas_width: canvasWidth,
        canvas_height: canvasHeight,
        slots,
        is_twin_strip: isTwinStrip,
        is_active: isActive,
      })
      .select('*')
      .single();

    if (insertError || !data) {
      await supabase.storage.from('photobooth-frames').remove([storagePath]);
      return NextResponse.json(
        { error: `Gagal menyimpan data frame: ${insertError?.message ?? 'Kesalahan tak dikenal'}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { frame: mapPhotoboothFrameRow(data as PhotoboothFrameRow) },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[POST /api/photobooth-frames] error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat mengunggah frame photobooth.' },
      { status: 500 }
    );
  }
}
