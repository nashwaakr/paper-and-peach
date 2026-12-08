import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  computeSupabaseOrderStats,
  mapSupabaseOrderRow,
  type SupabaseOrderRow,
} from '@/lib/supabase/orders';
import { PAYMENT_METHODS, type PaymentMethodId } from '@/lib/config';
import { getProduct, getUnitPrice } from '@/lib/pricing';
import { getPhotoboothUnitPrice, type PhotoLayout } from '@/lib/photoboothConfig';
import {
  getCourierById,
  isCourierAvailable,
  validateIndonesianPostalCode,
} from '@/lib/shipping';
import type { ProductFinish } from '@/types/product';
import { emitOrderEvent } from '@/lib/server/orderEvents';
import type { CreateOrderInput, Order, OrderItemType } from '@/types/order';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_DESIGN_BYTES = 10 * 1024 * 1024;
const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function parseDataUrl(dataUrl?: string): { buffer: Buffer; mime: string; ext: string } | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = /^data:(image\/(?:png|jpeg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const ext = MIME_TO_EXT[mime];
  if (!ext) return null;
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0 || buffer.length > MAX_DESIGN_BYTES) {
    throw new Error('Ukuran file desain terlalu besar (maksimal 10 MB).');
  }
  return { buffer, mime, ext };
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { searchParams } = request.nextUrl;
    const phone = searchParams.get('phone')?.trim();
    const idsParam = searchParams.get('ids')?.trim();

    // 1. Lookup pesanan tamu melalui RPC aman (tanpa membuka SELECT seluruh tabel ke anon)
    if (idsParam) {
      const ids = idsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const { data, error } = await supabase.rpc('lookup_orders_by_ids', { p_ids: ids });
      if (error) {
        return NextResponse.json(
          { error: `Gagal memuat riwayat pesanan: ${error.message}` },
          { status: 500 }
        );
      }
      const rows = Array.isArray(data) ? (data as SupabaseOrderRow[]) : [];
      const orders = rows.map(mapSupabaseOrderRow);
      return NextResponse.json(
        { orders, stats: computeSupabaseOrderStats(orders) },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (phone) {
      const { data, error } = await supabase.rpc('lookup_orders_by_phone', { p_phone: phone });
      if (error) {
        return NextResponse.json(
          { error: `Gagal mencari pesanan: ${error.message}` },
          { status: 500 }
        );
      }
      const rows = Array.isArray(data) ? (data as SupabaseOrderRow[]) : [];
      const orders = rows.map(mapSupabaseOrderRow);
      return NextResponse.json(
        { orders, stats: computeSupabaseOrderStats(orders) },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // 2. Daftar penuh pesanan hanya untuk admin yang terautentikasi (RLS authenticated)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Akses ditolak. Silakan masuk sebagai admin.' },
        { status: 401 }
      );
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: `Gagal memuat data pesanan dari Supabase: ${error.message}` },
        { status: 500 }
      );
    }

    const orders = ((data ?? []) as SupabaseOrderRow[]).map(mapSupabaseOrderRow);
    return NextResponse.json(
      { orders, stats: computeSupabaseOrderStats(orders) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[GET /api/orders] error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memuat pesanan.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateOrderInput;
    if (!body || typeof body !== 'object' || !body.customer) {
      return NextResponse.json({ error: 'Data pesanan tidak valid.' }, { status: 400 });
    }

    const name = sanitizeText(body.customer.name, 100);
    const phone = sanitizeText(body.customer.phone, 24);
    const email = sanitizeText(body.customer.email ?? '', 120);
    const address = sanitizeText(body.customer.address, 300);
    const city = sanitizeText(body.customer.city, 80);
    const province = sanitizeText(body.customer.province, 80);
    const postalCode = sanitizeText(body.customer.postalCode, 10);
    const note = sanitizeText(body.customer.note ?? '', 300);

    if (name.length < 2) {
      return NextResponse.json({ error: 'Nama lengkap minimal 2 karakter.' }, { status: 400 });
    }
    if (!/^(\+62|62|0)8\d{7,12}$/.test(phone.replace(/[\s-]/g, ''))) {
      return NextResponse.json(
        { error: 'Masukkan nomor WhatsApp Indonesia yang valid (contoh: 0812xxxxxxx).' },
        { status: 400 }
      );
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Format email tidak valid.' }, { status: 400 });
    }
    if (address.length < 10) {
      return NextResponse.json({ error: 'Alamat lengkap minimal 10 karakter.' }, { status: 400 });
    }
    if (!city || !province) {
      return NextResponse.json(
        { error: 'Provinsi dan kota wajib dipilih.' },
        { status: 400 }
      );
    }
    const postalError = validateIndonesianPostalCode(postalCode, province, city);
    if (postalError) {
      return NextResponse.json({ error: postalError }, { status: 400 });
    }

    const courier = getCourierById(sanitizeText(body.shippingId, 40));
    if (!courier || !isCourierAvailable(courier, city)) {
      return NextResponse.json(
        { error: 'Metode pengiriman tidak valid untuk kota yang dipilih.' },
        { status: 400 }
      );
    }

    const validPaymentIds = PAYMENT_METHODS.map((m) => m.id) as readonly string[];
    const paymentMethod = sanitizeText(body.paymentMethod, 30) as PaymentMethodId;
    if (!validPaymentIds.includes(paymentMethod)) {
      return NextResponse.json({ error: 'Metode pembayaran tidak valid.' }, { status: 400 });
    }
    if (paymentMethod === 'cod' && courier.id !== 'cod-upn') {
      return NextResponse.json(
        { error: 'Pembayaran COD hanya tersedia untuk pengiriman Sekitar UPN.' },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      return NextResponse.json(
        { error: 'Keranjang harus berisi 1 sampai 50 item.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const orderId = `PP-${crypto.randomInt(100000, 999999)}`;
    const scheduledDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const preparedItems: {
      order_id: string;
      item_type: OrderItemType;
      original_design_id: string | null;
      product_id: string | null;
      product_name: string;
      category: string | null;
      shape: string;
      size_label: string;
      finish: string;
      quantity: number;
      price_per_unit: number;
      thumbnail_url: string;
      design_file_url: string | null;
    }[] = [];

    for (let idx = 0; idx < body.items.length; idx++) {
      const raw = body.items[idx];
      const quantity = Math.floor(Number(raw.quantity));
      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 999) {
        return NextResponse.json({ error: 'Jumlah item harus 1-999.' }, { status: 400 });
      }

      let itemType: OrderItemType =
        raw.itemType === 'original_brand' ? 'original_brand' : 'custom_print';
      let originalDesignId: string | null = null;
      let pricePerUnit = 0;
      let productName = sanitizeText(raw.productName, 120) || 'Custom Merchandise';
      let category = raw.category ? sanitizeText(raw.category, 40) : null;
      let designFileUrl: string | null = null;

      // Jika item berasal dari Desain Orisinal Brand di Supabase, verifikasi harga dari DB
      if (itemType === 'original_brand' && raw.originalDesignId) {
        const { data: designRow } = await supabase
          .from('original_designs')
          .select('id, title, category, price, image_url, is_published')
          .eq('id', raw.originalDesignId)
          .eq('is_published', true)
          .maybeSingle();

        if (designRow) {
          originalDesignId = designRow.id;
          pricePerUnit = Number(designRow.price);
          productName = designRow.title;
          category = designRow.category;
          designFileUrl = designRow.image_url;
        } else {
          itemType = 'custom_print';
        }
      }

      if (pricePerUnit <= 0) {
        const pid = raw.productId ? sanitizeText(raw.productId, 60) : '';
        const finishVal = (sanitizeText(raw.finish, 40) || 'glossy') as ProductFinish;
        const sizeVal = sanitizeText(raw.size, 40) || '-';

        if (pid.startsWith('photobooth-paper-')) {
          const layoutPart = pid.replace('photobooth-paper-', '') as PhotoLayout;
          pricePerUnit = getPhotoboothUnitPrice({
            mode: 'paper',
            layout: layoutPart,
            size: sizeVal,
            finish: finishVal,
          });
          category = 'photobooth';
        } else if (pid === 'photobooth-sticker') {
          pricePerUnit = getPhotoboothUnitPrice({
            mode: 'sticker',
            layout: 'single',
            size: sizeVal,
            finish: finishVal,
          });
          category = 'stickers';
        } else if (pid === 'photobooth-pin') {
          pricePerUnit = getPhotoboothUnitPrice({
            mode: 'pin',
            layout: 'single',
            size: sizeVal,
            finish: finishVal,
          });
          category = 'pins';
        } else {
          const product = pid ? getProduct(pid) : undefined;
          pricePerUnit = product
            ? getUnitPrice(product, quantity)
            : Math.max(0, Math.round(Number(raw.pricePerUnit ?? 0)));
          if (product) {
            productName = product.name;
            category = product.category;
          }
        }
      }

      if (!Number.isFinite(pricePerUnit) || pricePerUnit <= 0) {
        return NextResponse.json({ error: 'Harga produk tidak valid.' }, { status: 400 });
      }

      // Unggah desain custom user ke bucket custom-uploads Supabase Storage
      if (!designFileUrl && raw.designImageUrl) {
        if (raw.designImageUrl.startsWith('http://') || raw.designImageUrl.startsWith('https://')) {
          designFileUrl = raw.designImageUrl;
        } else {
          const parsed = parseDataUrl(raw.designImageUrl);
          if (parsed) {
            const path = `${orderId}/item-${idx + 1}-${crypto.randomBytes(3).toString('hex')}.${parsed.ext}`;
            const { error: uploadError } = await supabase.storage
              .from('custom-uploads')
              .upload(path, parsed.buffer, {
                contentType: parsed.mime,
                upsert: false,
              });
            if (!uploadError) {
              const { data: pub } = supabase.storage.from('custom-uploads').getPublicUrl(path);
              designFileUrl = pub.publicUrl;
            }
          }
        }
      }

      const thumb =
        designFileUrl ||
        (typeof raw.thumbnail === 'string' && raw.thumbnail.startsWith('data:image/')
          ? raw.thumbnail
          : '');

      preparedItems.push({
        order_id: orderId,
        item_type: itemType,
        original_design_id: originalDesignId,
        product_id: raw.productId ? sanitizeText(raw.productId, 60) : null,
        product_name: productName,
        category,
        shape: sanitizeText(raw.shape, 40) || 'round',
        size_label: sanitizeText(raw.size, 40) || '-',
        finish: sanitizeText(raw.finish, 40) || 'glossy',
        quantity,
        price_per_unit: pricePerUnit,
        thumbnail_url: thumb,
        design_file_url: designFileUrl,
      });
    }

    const subtotal = preparedItems.reduce(
      (sum, it) => sum + it.price_per_unit * it.quantity,
      0
    );
    const shippingCost = courier.price;
    const total = subtotal + shippingCost;
    const now = new Date().toISOString();

    const { error: orderInsertError } = await supabase.from('orders').insert({
      id: orderId,
      status: 'awaiting_payment',
      subtotal,
      shipping_id: courier.id,
      shipping_name: courier.name,
      shipping_cost: shippingCost,
      total,
      payment_method: paymentMethod,
      customer_name: name,
      customer_phone: phone,
      customer_email: email || null,
      customer_address: address,
      customer_city: city,
      customer_province: province,
      customer_postal_code: postalCode,
      customer_note: note,
      resi: '',
      scheduled_date: scheduledDate,
    });

    if (orderInsertError) {
      return NextResponse.json(
        { error: `Gagal menyimpan pesanan ke Supabase: ${orderInsertError.message}` },
        { status: 500 }
      );
    }

    const { error: itemsInsertError } = await supabase
      .from('order_items')
      .insert(preparedItems);

    if (itemsInsertError) {
      return NextResponse.json(
        { error: `Pesanan dibuat tetapi item gagal disimpan: ${itemsInsertError.message}` },
        { status: 500 }
      );
    }

    // Kurangi stok Desain Orisinal Brand secara atomik via RPC
    for (const item of preparedItems) {
      if (item.item_type === 'original_brand' && item.original_design_id) {
        await supabase.rpc('decrement_original_design_stock', {
          p_design_id: item.original_design_id,
          p_qty: item.quantity,
        });
      }
    }

    const createdOrder: Order = {
      id: orderId,
      createdAt: now,
      updatedAt: now,
      scheduledDate,
      status: 'awaiting_payment',
      items: preparedItems.map((it, i) => ({
        id: `${orderId}-${i + 1}`,
        itemType: it.item_type,
        originalDesignId: it.original_design_id ?? undefined,
        productId: it.product_id ?? undefined,
        productName: it.product_name,
        category: it.category ?? undefined,
        shape: it.shape,
        size: it.size_label,
        finish: it.finish,
        quantity: it.quantity,
        pricePerUnit: it.price_per_unit,
        thumbnail: it.thumbnail_url,
        designFileUrl: it.design_file_url ?? undefined,
      })),
      subtotal,
      shippingId: courier.id,
      shippingName: courier.name,
      shippingCost,
      total,
      paymentMethod,
      customer: {
        name,
        phone,
        email: email || undefined,
        address,
        city,
        province,
        postalCode,
        note,
      },
      resi: '',
    };

    emitOrderEvent({ type: 'order_created', order: createdOrder });

    return NextResponse.json(
      { order: createdOrder },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[POST /api/orders] error:', error);
    const message =
      error instanceof Error ? error.message : 'Gagal menyimpan pesanan. Silakan coba lagi.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
