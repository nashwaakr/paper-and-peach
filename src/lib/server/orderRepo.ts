import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { PAYMENT_METHODS, type PaymentMethodId } from '@/lib/config';
import { getProduct, getUnitPrice } from '@/lib/pricing';
import { getCourierById, isCourierAvailable } from '@/lib/shipping';
import { emitOrderEvent } from '@/lib/server/orderEvents';
import {
  ORDER_STATUS_LIST,
  normalizeOrderStatus,
  type CreateOrderInput,
  type Order,
  type OrderItem,
  type OrderStats,
  type OrderStatus,
  type UpdateOrderInput,
} from '@/types/order';

const DATA_DIR = path.join(process.cwd(), 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const DESIGNS_DIR = path.join(DATA_DIR, 'designs');

const MAX_DESIGN_BYTES = 10 * 1024 * 1024; // 10 MB per design

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

type GlobalWithWriteQueue = typeof globalThis & {
  __paperAndPeachWriteQueue?: Promise<unknown>;
};

function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const g = globalThis as GlobalWithWriteQueue;
  const previous = g.__paperAndPeachWriteQueue ?? Promise.resolve();
  const next = previous.then(task, task);
  g.__paperAndPeachWriteQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function ensureStorage(): Promise<void> {
  await fs.mkdir(DESIGNS_DIR, { recursive: true });
  try {
    await fs.access(ORDERS_FILE);
  } catch {
    await fs.writeFile(ORDERS_FILE, '[]\n', 'utf-8');
  }
}

async function readOrdersFile(): Promise<Order[]> {
  await ensureStorage();
  try {
    const raw = await fs.readFile(ORDERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((o) => ({
      ...o,
      status: normalizeOrderStatus(String(o.status ?? 'awaiting_payment')),
      updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : String(o.createdAt ?? new Date().toISOString()),
      resi: typeof o.resi === 'string' ? o.resi : '',
    })) as Order[];
  } catch {
    return [];
  }
}

async function writeOrdersFile(orders: Order[]): Promise<void> {
  await ensureStorage();
  const tempFile = `${ORDERS_FILE}.${process.pid}.${Date.now()}.tmp`;
  const payload = JSON.stringify(orders, null, 2) + '\n';
  await fs.writeFile(tempFile, payload, 'utf-8');
  try {
    await fs.rename(tempFile, ORDERS_FILE);
  } catch {
    // Fallback untuk Windows jika file sedang dibuka oleh antivirus/indexer.
    await fs.writeFile(ORDERS_FILE, payload, 'utf-8');
    await fs.unlink(tempFile).catch(() => undefined);
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.startsWith('62')) return `0${digits.slice(2)}`;
  return digits;
}

async function saveDesignDataUrl(orderId: string, idx: number, dataUrl?: string): Promise<string | undefined> {
  if (!dataUrl || typeof dataUrl !== 'string') return undefined;
  const match = /^data:(image\/(?:png|jpeg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) return undefined;

  const mime = match[1];
  const ext = MIME_TO_EXT[mime];
  if (!ext) return undefined;

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0 || buffer.length > MAX_DESIGN_BYTES) {
    throw new OrderValidationError('Ukuran file desain terlalu besar (maksimal 10 MB).');
  }

  await ensureStorage();
  const safeOrderId = orderId.replace(/[^A-Za-z0-9_-]/g, '');
  const filename = `${safeOrderId}-item-${idx + 1}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(DESIGNS_DIR, filename), buffer);
  return `/api/designs/${filename}`;
}

function generateOrderId(existingIds: Set<string>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const id = `PP-${crypto.randomInt(100000, 999999)}`;
    if (!existingIds.has(id)) return id;
  }
  return `PP-${Date.now().toString().slice(-6)}`;
}

export class OrderValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'OrderValidationError';
    this.statusCode = statusCode;
  }
}

export function computeOrderStats(orders: Order[]): OrderStats {
  let totalRevenue = 0;
  let inProduction = 0;
  let awaitingPayment = 0;
  let completedOrders = 0;
  let originalUnitsSold = 0;
  let customUnitsSold = 0;

  for (const order of orders) {
    if (order.status !== 'cancelled') {
      totalRevenue += order.total;
      for (const it of order.items) {
        if (it.itemType === 'original_brand') originalUnitsSold += it.quantity;
        else customUnitsSold += it.quantity;
      }
    }
    if (order.status === 'in_production') inProduction += 1;
    if (order.status === 'awaiting_payment') awaitingPayment += 1;
    if (order.status === 'completed') completedOrders += 1;
  }

  return {
    totalOrders: orders.length,
    totalRevenue,
    inProduction,
    awaitingPayment,
    completedOrders,
    originalUnitsSold,
    customUnitsSold,
  };
}

export interface ListOrdersFilter {
  q?: string;
  status?: string;
  ids?: string[];
  phone?: string;
}

export async function listOrders(filter?: ListOrdersFilter): Promise<{ orders: Order[]; stats: OrderStats }> {
  const allOrders = await readOrdersFile();
  const stats = computeOrderStats(allOrders);

  let filtered = allOrders;

  if (filter?.ids && filter.ids.length > 0) {
    const idSet = new Set(filter.ids.map((id) => id.trim().toUpperCase()));
    filtered = filtered.filter((o) => idSet.has(o.id.toUpperCase()));
  }

  if (filter?.phone && filter.phone.trim()) {
    const target = normalizePhone(filter.phone);
    if (target.length >= 6) {
      filtered = filtered.filter((o) => normalizePhone(o.customer.phone) === target);
    }
  }

  if (filter?.status && filter.status !== 'all') {
    const normalized = normalizeOrderStatus(filter.status);
    filtered = filtered.filter((o) => o.status === normalized);
  }

  if (filter?.q && filter.q.trim()) {
    const q = filter.q.trim().toLowerCase();
    filtered = filtered.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customer.name.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q) ||
        o.customer.city.toLowerCase().includes(q) ||
        o.resi.toLowerCase().includes(q) ||
        o.items.some((item) => item.productName.toLowerCase().includes(q))
    );
  }

  return { orders: filtered, stats };
}

export async function getOrderById(id: string): Promise<Order | null> {
  const orders = await readOrdersFile();
  const normalized = id.trim().toUpperCase();
  return orders.find((o) => o.id.toUpperCase() === normalized) ?? null;
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  if (!input || typeof input !== 'object') {
    throw new OrderValidationError('Payload pesanan tidak valid.');
  }

  const customerRaw = input.customer;
  if (!customerRaw || typeof customerRaw !== 'object') {
    throw new OrderValidationError('Data pembeli wajib diisi.');
  }

  const name = sanitizeText(customerRaw.name, 100);
  const phone = sanitizeText(customerRaw.phone, 24);
  const email = sanitizeText(customerRaw.email ?? '', 120);
  const address = sanitizeText(customerRaw.address, 300);
  const city = sanitizeText(customerRaw.city, 80);
  const province = sanitizeText(customerRaw.province, 80);
  const postalCode = sanitizeText(customerRaw.postalCode, 10);
  const note = sanitizeText(customerRaw.note ?? '', 300);

  if (name.length < 2) {
    throw new OrderValidationError('Nama lengkap minimal 2 karakter.');
  }
  if (!/^(\+62|62|0)8\d{7,12}$/.test(phone.replace(/[\s-]/g, ''))) {
    throw new OrderValidationError('Masukkan nomor WhatsApp Indonesia yang valid (contoh: 0812xxxxxxx).');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new OrderValidationError('Format email tidak valid.');
  }
  if (address.length < 10) {
    throw new OrderValidationError('Alamat lengkap minimal 10 karakter.');
  }
  if (!city || !province) {
    throw new OrderValidationError('Provinsi dan kota wajib dipilih.');
  }
  if (!/^\d{5}$/.test(postalCode)) {
    throw new OrderValidationError('Kode pos harus terdiri dari 5 digit angka.');
  }

  const courier = getCourierById(sanitizeText(input.shippingId, 40));
  if (!courier || !isCourierAvailable(courier, city)) {
    throw new OrderValidationError('Metode pengiriman tidak valid untuk kota yang dipilih.');
  }

  const validPaymentIds = PAYMENT_METHODS.map((m) => m.id) as readonly string[];
  const paymentMethod = sanitizeText(input.paymentMethod, 30) as PaymentMethodId;
  if (!validPaymentIds.includes(paymentMethod)) {
    throw new OrderValidationError('Metode pembayaran tidak valid.');
  }
  if (paymentMethod === 'cod' && courier.id !== 'cod-upn') {
    throw new OrderValidationError('Pembayaran COD hanya tersedia untuk pengiriman Sekitar UPN.');
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new OrderValidationError('Keranjang pesanan kosong.');
  }
  if (input.items.length > 50) {
    throw new OrderValidationError('Maksimal 50 item desain dalam satu pesanan.');
  }

  return withWriteLock(async () => {
    const orders = await readOrdersFile();
    const existingIds = new Set(orders.map((o) => o.id));
    const orderId = generateOrderId(existingIds);

    const normalizedItems: OrderItem[] = [];
    for (let idx = 0; idx < input.items.length; idx++) {
      const raw = input.items[idx];
      const quantity = Math.floor(Number(raw.quantity));
      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 999) {
        throw new OrderValidationError('Jumlah item harus antara 1 sampai 999.');
      }

      const product = raw.productId ? getProduct(raw.productId) : undefined;
      const pricePerUnit = product
        ? getUnitPrice(product, quantity)
        : Math.max(0, Math.round(Number(raw.pricePerUnit ?? 0)));

      if (!Number.isFinite(pricePerUnit) || pricePerUnit <= 0) {
        throw new OrderValidationError('Harga produk tidak valid.');
      }

      const designFileUrl = await saveDesignDataUrl(orderId, idx, raw.designImageUrl);
      const rawThumb = typeof raw.thumbnail === 'string' && raw.thumbnail.startsWith('data:image/')
        ? raw.thumbnail
        : undefined;

      normalizedItems.push({
        id: `${orderId}-${idx + 1}`,
        itemType: raw.itemType === 'original_brand' ? 'original_brand' : 'custom_print',
        originalDesignId: raw.originalDesignId,
        productId: product?.id ?? (raw.productId ? sanitizeText(raw.productId, 60) : undefined),
        productName: product?.name ?? (sanitizeText(raw.productName, 120) || 'Custom Merchandise'),
        category: product?.category ?? (raw.category ? sanitizeText(raw.category, 40) : undefined),
        shape: sanitizeText(raw.shape, 40) || 'round',
        size: sanitizeText(raw.size, 40) || '-',
        finish: sanitizeText(raw.finish, 40) || 'glossy',
        quantity,
        pricePerUnit,
        thumbnail: rawThumb ?? designFileUrl ?? '',
        designFileUrl,
      });
    }

    const subtotal = normalizedItems.reduce((sum, item) => sum + item.pricePerUnit * item.quantity, 0);
    const shippingCost = courier.price;
    const total = subtotal + shippingCost;
    const now = new Date().toISOString();

    const order: Order = {
      id: orderId,
      createdAt: now,
      updatedAt: now,
      status: 'awaiting_payment',
      items: normalizedItems,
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

    const nextOrders = [order, ...orders];
    await writeOrdersFile(nextOrders);
    emitOrderEvent({ type: 'order_created', order });
    return order;
  });
}

export async function updateOrder(id: string, patch: UpdateOrderInput): Promise<Order | null> {
  if (!patch || typeof patch !== 'object') {
    throw new OrderValidationError('Payload pembaruan tidak valid.');
  }

  let nextStatus: OrderStatus | undefined;
  if (patch.status !== undefined) {
    if (!ORDER_STATUS_LIST.includes(patch.status)) {
      throw new OrderValidationError('Status pesanan tidak valid.');
    }
    nextStatus = patch.status;
  }

  const nextResi = patch.resi !== undefined ? sanitizeText(patch.resi, 64) : undefined;

  return withWriteLock(async () => {
    const orders = await readOrdersFile();
    const targetId = id.trim().toUpperCase();
    const index = orders.findIndex((o) => o.id.toUpperCase() === targetId);
    if (index === -1) return null;

    const current = orders[index];
    const updated: Order = {
      ...current,
      status: nextStatus ?? current.status,
      resi: nextResi ?? current.resi,
      updatedAt: new Date().toISOString(),
    };

    orders[index] = updated;
    await writeOrdersFile(orders);
    emitOrderEvent({ type: 'order_updated', order: updated });
    return updated;
  });
}

export async function deleteOrder(id: string): Promise<boolean> {
  return withWriteLock(async () => {
    const orders = await readOrdersFile();
    const targetId = id.trim().toUpperCase();
    const index = orders.findIndex((o) => o.id.toUpperCase() === targetId);
    if (index === -1) return false;

    const [removed] = orders.splice(index, 1);
    await writeOrdersFile(orders);

    // Bersihkan file desain terkait jika ada.
    for (const item of removed.items) {
      if (item.designFileUrl?.startsWith('/api/designs/')) {
        const filename = item.designFileUrl.slice('/api/designs/'.length);
        if (/^[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp|gif|svg)$/.test(filename)) {
          await fs.unlink(path.join(DESIGNS_DIR, filename)).catch(() => undefined);
        }
      }
    }

    emitOrderEvent({ type: 'order_deleted', orderId: removed.id });
    return true;
  });
}

export async function readDesignFile(filename: string): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!/^[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp|gif|svg)$/.test(filename)) {
    return null;
  }
  const ext = filename.split('.').pop()?.toLowerCase() ?? 'png';
  const contentType = EXT_TO_MIME[ext] ?? 'application/octet-stream';
  const filePath = path.join(DESIGNS_DIR, filename);

  try {
    const buffer = await fs.readFile(filePath);
    return { buffer, contentType };
  } catch {
    return null;
  }
}
