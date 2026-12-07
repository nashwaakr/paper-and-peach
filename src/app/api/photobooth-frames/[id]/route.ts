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

type RouteCtx = { params: Promise<{ id: string }> };

const MAX_BYTES = 15 * 1024 * 1024;
const VALID_LAYOUTS: PhotoboothFrameLayoutType[] = [
  'single_1',
  'strip_3',
  'strip_4',
  'grid_2x2',
  'twin_strip',
];

function extractStoragePath(publicUrl: string): string | null {
  const marker = '/storage/v1/object/public/photobooth-frames/';
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

export async function PATCH(request: NextRequest, ctx: RouteCtx) {
  try {
    const { id } = await ctx.params;
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk sebagai admin.' }, { status: 401 });
    }

    const contentType = request.headers.get('content-type') ?? '';
    const patch: Record<string, unknown> = {};
    let oldPathToDelete: string | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('image') as File | null;

      if (formData.has('name')) {
        const name = String(formData.get('name') ?? '').trim().slice(0, 100);
        if (name.length < 2) {
          return NextResponse.json({ error: 'Nama frame minimal 2 karakter.' }, { status: 400 });
        }
        patch.name = name;
      }
      if (formData.has('layoutType')) {
        const lt = String(formData.get('layoutType')) as PhotoboothFrameLayoutType;
        if (VALID_LAYOUTS.includes(lt)) patch.layout_type = lt;
      }
      if (formData.has('canvasWidth')) {
        patch.canvas_width = Math.max(100, Math.round(Number(formData.get('canvasWidth'))));
      }
      if (formData.has('canvasHeight')) {
        patch.canvas_height = Math.max(100, Math.round(Number(formData.get('canvasHeight'))));
      }
      if (formData.has('isTwinStrip')) {
        patch.is_twin_strip = String(formData.get('isTwinStrip')) === 'true';
      }
      if (formData.has('isActive')) {
        patch.is_active = String(formData.get('isActive')) === 'true';
      }
      if (formData.has('slots')) {
        try {
          const parsed = JSON.parse(String(formData.get('slots') ?? '[]'));
          const sanitized = sanitizeFrameSlots(parsed);
          if (sanitized.length > 0) patch.slots = sanitized;
        } catch {
          // Abaikan JSON tidak valid
        }
      }

      if (file && file.size > 0) {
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

        const { data: existing } = await supabase
          .from('photobooth_frames')
          .select('frame_image_url')
          .eq('id', id)
          .maybeSingle();

        if (existing?.frame_image_url) {
          oldPathToDelete = extractStoragePath(String(existing.frame_image_url));
        }

        const storagePath = `frame-${crypto.randomBytes(6).toString('hex')}.png`;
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
            { error: `Gagal mengunggah file PNG baru: ${uploadError.message}` },
            { status: 500 }
          );
        }

        const { data: pub } = supabase.storage
          .from('photobooth-frames')
          .getPublicUrl(storagePath);
        patch.frame_image_url = pub.publicUrl;
      }
    } else {
      const body = (await request.json()) as Record<string, unknown>;
      if (typeof body.name === 'string' && body.name.trim().length >= 2) {
        patch.name = body.name.trim().slice(0, 100);
      }
      if (
        typeof body.layoutType === 'string' &&
        VALID_LAYOUTS.includes(body.layoutType as PhotoboothFrameLayoutType)
      ) {
        patch.layout_type = body.layoutType;
      }
      if (typeof body.isTwinStrip === 'boolean') {
        patch.is_twin_strip = body.isTwinStrip;
      }
      if (typeof body.isActive === 'boolean') {
        patch.is_active = body.isActive;
      }
      if (Array.isArray(body.slots)) {
        const sanitized = sanitizeFrameSlots(body.slots);
        if (sanitized.length > 0) patch.slots = sanitized;
      }
    }

    const { data, error } = await supabase
      .from('photobooth_frames')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? 'Frame photobooth tidak ditemukan.' },
        { status: error ? 500 : 404 }
      );
    }

    if (oldPathToDelete) {
      await supabase.storage.from('photobooth-frames').remove([oldPathToDelete]);
    }

    return NextResponse.json(
      { frame: mapPhotoboothFrameRow(data as PhotoboothFrameRow) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[PATCH /api/photobooth-frames/[id]] error:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui frame photobooth.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteCtx) {
  try {
    const { id } = await ctx.params;
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk sebagai admin.' }, { status: 401 });
    }

    const { data: existing } = await supabase
      .from('photobooth_frames')
      .select('frame_image_url')
      .eq('id', id)
      .maybeSingle();

    const { error } = await supabase.from('photobooth_frames').delete().eq('id', id);
    if (error) {
      return NextResponse.json(
        { error: `Gagal menghapus frame: ${error.message}` },
        { status: 500 }
      );
    }

    if (existing?.frame_image_url) {
      const storagePath = extractStoragePath(String(existing.frame_image_url));
      if (storagePath) {
        await supabase.storage.from('photobooth-frames').remove([storagePath]);
      }
    }

    return NextResponse.json({ ok: true, id }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[DELETE /api/photobooth-frames/[id]] error:', error);
    return NextResponse.json(
      { error: 'Gagal menghapus frame photobooth.' },
      { status: 500 }
    );
  }
}
