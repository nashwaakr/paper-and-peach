import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { DEFAULT_QRIS_SETTINGS, type QrisSettings } from '@/lib/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SETTINGS_KEY = 'payment_qris';
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

interface StoredQrisValue {
  qrisImageUrl?: string;
  merchantName?: string;
  nmid?: string;
}

function isSchemaMissingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.message?.includes('store_settings') === true ||
    err.message?.includes('schema cache') === true
  );
}

function buildDefaultResponse(schemaMissing = false) {
  const settings: QrisSettings = {
    qrisImageUrl: DEFAULT_QRIS_SETTINGS.qrisImageUrl,
    merchantName: DEFAULT_QRIS_SETTINGS.merchantName,
    nmid: DEFAULT_QRIS_SETTINGS.nmid,
    source: 'default',
  };
  return NextResponse.json(
    { settings, schemaMissing },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('store_settings')
      .select('value, updated_at')
      .eq('key', SETTINGS_KEY)
      .maybeSingle();

    if (error) {
      return buildDefaultResponse(isSchemaMissingError(error));
    }

    const val = (data?.value ?? null) as StoredQrisValue | null;
    if (!val || !val.qrisImageUrl) {
      return buildDefaultResponse(false);
    }

    const settings: QrisSettings = {
      qrisImageUrl: val.qrisImageUrl,
      merchantName: val.merchantName?.trim() || DEFAULT_QRIS_SETTINGS.merchantName,
      nmid: val.nmid?.trim() || DEFAULT_QRIS_SETTINGS.nmid,
      source: 'supabase',
      updatedAt: typeof data?.updated_at === 'string' ? data.updated_at : undefined,
    };

    return NextResponse.json(
      { settings, schemaMissing: false },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[GET /api/store-settings/qris] error:', error);
    return buildDefaultResponse(false);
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
    const file = formData.get('image');
    const merchantInput = String(formData.get('merchantName') ?? '').trim();
    const nmidInput = String(formData.get('nmid') ?? '').trim();

    // Ambil nilai lama dulu jika admin hanya ingin memperbarui teks atau mengganti foto
    const { data: existingRow, error: existingErr } = await supabase
      .from('store_settings')
      .select('value')
      .eq('key', SETTINGS_KEY)
      .maybeSingle();

    if (existingErr && isSchemaMissingError(existingErr)) {
      return NextResponse.json(
        {
          error:
            'Tabel store_settings belum ada di Supabase. Jalankan blok SQL store_settings dari supabase/schema.sql di SQL Editor Supabase terlebih dahulu.',
        },
        { status: 400 }
      );
    }

    const existingVal = (existingRow?.value ?? {}) as StoredQrisValue;
    let qrisImageUrl = existingVal.qrisImageUrl || DEFAULT_QRIS_SETTINGS.qrisImageUrl;

    if (file instanceof File && file.size > 0) {
      const ext = ALLOWED_TYPES[file.type];
      if (!ext) {
        return NextResponse.json(
          { error: 'Format foto QRIS harus PNG, JPG, atau WebP.' },
          { status: 400 }
        );
      }
      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { error: 'Ukuran foto QRIS maksimal 10 MB.' },
          { status: 400 }
        );
      }

      const bytes = Buffer.from(await file.arrayBuffer());
      const storagePath = `qris/qris-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('brand-designs')
        .upload(storagePath, bytes, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: `Gagal mengunggah foto QRIS: ${uploadError.message}` },
          { status: 500 }
        );
      }

      const { data: pub } = supabase.storage.from('brand-designs').getPublicUrl(storagePath);
      qrisImageUrl = pub.publicUrl;
    }

    const nextValue: StoredQrisValue = {
      qrisImageUrl,
      merchantName: merchantInput || existingVal.merchantName || DEFAULT_QRIS_SETTINGS.merchantName,
      nmid: nmidInput || existingVal.nmid || DEFAULT_QRIS_SETTINGS.nmid,
    };

    const { data: saved, error: upsertError } = await supabase
      .from('store_settings')
      .upsert(
        {
          key: SETTINGS_KEY,
          value: nextValue,
        },
        { onConflict: 'key' }
      )
      .select('value, updated_at')
      .single();

    if (upsertError) {
      return NextResponse.json(
        { error: `Gagal menyimpan pengaturan QRIS: ${upsertError.message}` },
        { status: 500 }
      );
    }

    const savedVal = (saved.value ?? nextValue) as StoredQrisValue;
    const settings: QrisSettings = {
      qrisImageUrl: savedVal.qrisImageUrl || DEFAULT_QRIS_SETTINGS.qrisImageUrl,
      merchantName: savedVal.merchantName || DEFAULT_QRIS_SETTINGS.merchantName,
      nmid: savedVal.nmid || DEFAULT_QRIS_SETTINGS.nmid,
      source: 'supabase',
      updatedAt: typeof saved.updated_at === 'string' ? saved.updated_at : undefined,
    };

    return NextResponse.json({ settings }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[POST /api/store-settings/qris] error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat menyimpan foto QRIS.' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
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

    const { error } = await supabase.from('store_settings').delete().eq('key', SETTINGS_KEY);
    if (error && !isSchemaMissingError(error)) {
      return NextResponse.json(
        { error: `Gagal mengembalikan QRIS bawaan: ${error.message}` },
        { status: 500 }
      );
    }

    return buildDefaultResponse(false);
  } catch (error) {
    console.error('[DELETE /api/store-settings/qris] error:', error);
    return NextResponse.json(
      { error: 'Gagal mengembalikan QRIS bawaan.' },
      { status: 500 }
    );
  }
}
