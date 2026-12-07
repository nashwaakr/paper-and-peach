import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { mapSupabaseOrderRow, type SupabaseOrderRow } from '@/lib/supabase/orders';
import { emitOrderEvent } from '@/lib/server/orderEvents';
import { ORDER_STATUS_LIST, type UpdateOrderInput } from '@/types/order';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteCtx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: RouteCtx) {
  try {
    const { id } = await ctx.params;
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc('lookup_order_by_id', { p_order_id: id });

    if (error) {
      return NextResponse.json({ error: `Gagal memuat pesanan: ${error.message}` }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    }

    const order = mapSupabaseOrderRow(data as SupabaseOrderRow);
    return NextResponse.json({ order }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[GET /api/orders/[id]] error:', error);
    return NextResponse.json({ error: 'Gagal memuat pesanan.' }, { status: 500 });
  }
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

    const body = (await request.json()) as UpdateOrderInput;
    const patch: Record<string, string> = {};

    if (body.status !== undefined) {
      if (!ORDER_STATUS_LIST.includes(body.status)) {
        return NextResponse.json({ error: 'Status pesanan tidak valid.' }, { status: 400 });
      }
      patch.status = body.status;
    }
    if (body.resi !== undefined) {
      patch.resi = String(body.resi).trim().slice(0, 64);
    }
    if (body.scheduledDate !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(body.scheduledDate)) {
      patch.scheduled_date = body.scheduledDate;
    }

    const { data, error } = await supabase
      .from('orders')
      .update(patch)
      .eq('id', id)
      .select('*, order_items(*)')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? 'Pesanan tidak ditemukan.' },
        { status: error ? 500 : 404 }
      );
    }

    const order = mapSupabaseOrderRow(data as SupabaseOrderRow);
    emitOrderEvent({ type: 'order_updated', order });
    return NextResponse.json({ order }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[PATCH /api/orders/[id]] error:', error);
    return NextResponse.json({ error: 'Gagal memperbarui pesanan.' }, { status: 500 });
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

    const { error } = await supabase.from('orders').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: `Gagal menghapus pesanan: ${error.message}` }, { status: 500 });
    }

    emitOrderEvent({ type: 'order_deleted', orderId: id });
    return NextResponse.json({ ok: true, id }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[DELETE /api/orders/[id]] error:', error);
    return NextResponse.json({ error: 'Gagal menghapus pesanan.' }, { status: 500 });
  }
}
