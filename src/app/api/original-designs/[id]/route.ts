import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  mapOriginalDesignRow,
  type OriginalDesignRow,
} from '@/types/originalDesign';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

type RouteCtx = { params: Promise<{ id: string }> };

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
    const updatePayload: Record<string, unknown> = {};

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('image') as File | null;

      if (formData.has('title')) {
        const title = String(formData.get('title') ?? '').trim().slice(0, 120);
        if (title.length < 2) {
          return NextResponse.json({ error: 'Nama desain minimal 2 karakter.' }, { status: 400 });
        }
        updatePayload.title = title;
      }
      if (formData.has('category')) {
        updatePayload.category =
          String(formData.get('category')) === 'stickers' ? 'stickers' : 'pins';
      }
      if (formData.has('shape')) updatePayload.shape = String(formData.get('shape'));
      if (formData.has('sizeLabel')) {
        updatePayload.size_label = String(formData.get('sizeLabel')).trim().slice(0, 30);
      }
      if (formData.has('finish')) updatePayload.finish = String(formData.get('finish'));
      if (formData.has('price')) {
        updatePayload.price = Math.max(0, Math.round(Number(formData.get('price') ?? 0)));
      }
      if (formData.has('stock')) {
        updatePayload.stock = Math.max(0, Math.round(Number(formData.get('stock') ?? 0)));
      }
      if (formData.has('description')) {
        updatePayload.description = String(formData.get('description') ?? '').trim().slice(0, 400);
      }
      if (formData.has('accentColor')) {
        const c = String(formData.get('accentColor') ?? '').trim();
        if (/^#[0-9A-Fa-f]{6}$/.test(c)) updatePayload.accent_color = c;
      }
      if (formData.has('isPublished')) {
        updatePayload.is_published = String(formData.get('isPublished')) === 'true';
      }

      if (file && file.size > 0) {
        if (file.size > MAX_BYTES) {
          return NextResponse.json({ error: 'Ukuran gambar maksimal 10 MB.' }, { status: 400 });
        }
        const ext = ALLOWED_MIMES[file.type];
        if (!ext) {
          return NextResponse.json(
            { error: 'Format gambar harus PNG, JPG, WEBP, atau SVG.' },
            { status: 400 }
          );
        }
        const storagePath = `edit-${id.slice(0, 8)}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
        const buffer = Buffer.from(await file.arrayBuffer());
        const { error: uploadErr } = await supabase.storage
          .from('brand-designs')
          .upload(storagePath, buffer, { contentType: file.type, upsert: true });
        if (uploadErr) {
          return NextResponse.json(
            { error: `Gagal mengunggah gambar baru: ${uploadErr.message}` },
            { status: 500 }
          );
        }
        const { data: pub } = supabase.storage.from('brand-designs').getPublicUrl(storagePath);
        updatePayload.image_url = pub.publicUrl;
      }
    } else {
      const body = (await request.json()) as Record<string, unknown>;
      if (typeof body.isPublished === 'boolean') updatePayload.is_published = body.isPublished;
      if (typeof body.stock === 'number' && Number.isFinite(body.stock)) {
        updatePayload.stock = Math.max(0, Math.round(body.stock));
      }
      if (typeof body.price === 'number' && Number.isFinite(body.price)) {
        updatePayload.price = Math.max(0, Math.round(body.price));
      }
      if (typeof body.title === 'string' && body.title.trim().length >= 2) {
        updatePayload.title = body.title.trim().slice(0, 120);
      }
    }

    const { data, error } = await supabase
      .from('original_designs')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? 'Desain tidak ditemukan.' },
        { status: error ? 500 : 404 }
      );
    }

    return NextResponse.json(
      { design: mapOriginalDesignRow(data as OriginalDesignRow) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[PATCH /api/original-designs/[id]] error:', error);
    return NextResponse.json({ error: 'Gagal memperbarui desain.' }, { status: 500 });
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
      .from('original_designs')
      .select('image_url')
      .eq('id', id)
      .maybeSingle();

    const { error } = await supabase.from('original_designs').delete().eq('id', id);
    if (error) {
      return NextResponse.json(
        { error: `Gagal menghapus desain: ${error.message}` },
        { status: 500 }
      );
    }

    if (existing?.image_url) {
      const marker = '/storage/v1/object/public/brand-designs/';
      const idx = existing.image_url.indexOf(marker);
      if (idx !== -1) {
        const storagePath = decodeURIComponent(existing.image_url.slice(idx + marker.length));
        await supabase.storage.from('brand-designs').remove([storagePath]);
      }
    }

    return NextResponse.json({ ok: true, id }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[DELETE /api/original-designs/[id]] error:', error);
    return NextResponse.json({ error: 'Gagal menghapus desain.' }, { status: 500 });
  }
}
