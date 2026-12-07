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

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'desain'}-${crypto.randomBytes(2).toString('hex')}`;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const onlyPublished = request.nextUrl.searchParams.get('published') === '1';

    let query = supabase
      .from('original_designs')
      .select('*')
      .order('created_at', { ascending: false });

    if (onlyPublished) {
      query = query.eq('is_published', true);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json(
        {
          designs: [],
          error: error.message,
          schemaMissing: error.code === '42P01' || error.message.includes('original_designs'),
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const designs = ((data ?? []) as OriginalDesignRow[]).map(mapOriginalDesignRow);
    return NextResponse.json(
      { designs },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[GET /api/original-designs] error:', error);
    return NextResponse.json(
      { designs: [], error: 'Gagal memuat katalog desain orisinal.' },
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
    const title = String(formData.get('title') ?? '').trim().slice(0, 120);
    const category = String(formData.get('category') ?? 'pins') === 'stickers' ? 'stickers' : 'pins';
    const shape = String(formData.get('shape') ?? (category === 'stickers' ? 'die-cut' : 'round'));
    const sizeLabel = String(formData.get('sizeLabel') ?? '32mm').trim().slice(0, 30);
    const finish = String(formData.get('finish') ?? 'glossy');
    const price = Math.max(0, Math.round(Number(formData.get('price') ?? 0)));
    const stock = Math.max(0, Math.round(Number(formData.get('stock') ?? 0)));
    const description = String(formData.get('description') ?? '').trim().slice(0, 400);
    const accentColor = String(formData.get('accentColor') ?? '#EA431B').trim();
    const isPublished = String(formData.get('isPublished') ?? 'true') === 'true';

    if (title.length < 2) {
      return NextResponse.json({ error: 'Nama desain minimal 2 karakter.' }, { status: 400 });
    }
    if (!Number.isFinite(price) || price <= 0) {
      return NextResponse.json({ error: 'Harga harus lebih dari Rp0.' }, { status: 400 });
    }
    if (!file || file.size === 0) {
      return NextResponse.json({ error: 'File gambar desain wajib diunggah.' }, { status: 400 });
    }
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

    const slug = slugify(title);
    const storagePath = `${slug}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from('brand-designs')
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Gagal mengunggah gambar ke bucket brand-designs: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: pubUrl } = supabase.storage
      .from('brand-designs')
      .getPublicUrl(storagePath);

    const { data, error: insertError } = await supabase
      .from('original_designs')
      .insert({
        title,
        slug,
        category,
        shape,
        size_label: sizeLabel,
        finish,
        price,
        stock,
        description,
        image_url: pubUrl.publicUrl,
        accent_color: /^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#EA431B',
        is_published: isPublished,
      })
      .select('*')
      .single();

    if (insertError || !data) {
      return NextResponse.json(
        { error: `Gagal menyimpan metadata desain: ${insertError?.message ?? 'Unknown error'}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { design: mapOriginalDesignRow(data as OriginalDesignRow) },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[POST /api/original-designs] error:', error);
    return NextResponse.json({ error: 'Gagal menyimpan desain orisinal.' }, { status: 500 });
  }
}
