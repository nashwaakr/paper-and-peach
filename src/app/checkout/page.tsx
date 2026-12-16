'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  MessageCircle,
  Download,
  ShoppingBag,
  Search,
  QrCode,
} from 'lucide-react';
import { useCartStore, type CartItem } from '@/store/useCartStore';
import { useOrderStore, ORDER_STATUS_LABEL, type Order } from '@/store/useOrderStore';
import { useHydrated } from '@/lib/useHydrated';
import { formatPrice } from '@/lib/pricing';
import { downscaleDataUrl } from '@/lib/image';
import {
  DEFAULT_QRIS_SETTINGS,
  PAYMENT_METHODS,
  type PaymentMethodId,
  type QrisSettings,
} from '@/lib/config';
import {
  COURIERS,
  REGIONS,
  getCityPostalHint,
  isCourierAvailable,
  validateIndonesianPostalCode,
} from '@/lib/shipping';
import { buildWhatsAppLink } from '@/lib/whatsapp';
import {
  buildDesignDownloadUrl,
  buildDownloadFilename,
  downloadDesignImage,
} from '@/lib/downloadDesign';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type CheckoutStep = 'address' | 'shipping' | 'payment' | 'confirmation';
const STEPS: { id: CheckoutStep; label: string; shortLabel: string }[] = [
  { id: 'address', label: 'Alamat', shortLabel: 'Alamat' },
  { id: 'shipping', label: 'Pengiriman', shortLabel: 'Kirim' },
  { id: 'payment', label: 'Pembayaran', shortLabel: 'Bayar' },
];

interface FormState {
  name: string;
  phone: string;
  email: string;
  address: string;
  province: string;
  city: string;
  postalCode: string;
  note: string;
}

const selectClass =
  'w-full min-h-[44px] px-4 py-2.5 bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-[14px] text-sm focus:outline-none focus:border-[var(--ink)]';

function validateForm(f: FormState) {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (f.name.trim().length < 2) errors.name = 'Tulis nama lengkapmu dulu.';
  if (!/^(\+62|62|0)8\d{7,12}$/.test(f.phone.replace(/[\s-]/g, ''))) {
    errors.phone = 'Isi nomor WhatsApp yang aktif, mis. 0812xxxxxxx.';
  }
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
    errors.email = 'Format email belum pas.';
  }
  if (f.address.trim().length < 10) {
    errors.address = 'Tulis alamat lengkap (jalan, nomor rumah, RT/RW, atau patokan).';
  }
  const postalErr = validateIndonesianPostalCode(f.postalCode, f.province, f.city);
  if (postalErr) errors.postalCode = postalErr;
  return errors;
}

export default function CheckoutPage() {
  const cartReady = useHydrated(useCartStore);
  const ordersReady = useHydrated(useOrderStore);
  const { items, getSubtotal, clearCart } = useCartStore();
  const addOrder = useOrderStore((s) => s.addOrder);

  const [step, setStep] = useState<CheckoutStep>('address');
  const [form, setForm] = useState<FormState>({
    name: '',
    phone: '',
    email: '',
    address: '',
    province: 'Jawa Timur',
    city: REGIONS['Jawa Timur'][0],
    postalCode: '',
    note: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [courierId, setCourierId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>(PAYMENT_METHODS[0].id);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [orderedItems, setOrderedItems] = useState<CartItem[]>([]);
  const [qrisSettings, setQrisSettings] = useState<QrisSettings>({
    ...DEFAULT_QRIS_SETTINGS,
    source: 'default',
  });

  useEffect(() => {
    let active = true;
    fetch('/api/store-settings/qris', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { settings?: QrisSettings } | null) => {
        if (active && data?.settings?.qrisImageUrl) {
          setQrisSettings(data.settings);
        }
      })
      .catch(() => {
        // Tetap pakai QRIS bawaan di public/qris/qris-default.jpg
      });
    return () => {
      active = false;
    };
  }, []);

  const courier = COURIERS.find((c) => c.id === courierId && isCourierAvailable(c, form.city));
  const paymentOptions = PAYMENT_METHODS.filter((m) => m.id !== 'cod' || courier?.id === 'cod-upn');
  const activePayment = paymentOptions.some((m) => m.id === paymentMethod)
    ? paymentMethod
    : paymentOptions[0].id;
  const subtotal = getSubtotal();
  const shippingCost = courier?.price ?? 0;
  const total = subtotal + shippingCost;

  const setField = (key: keyof FormState, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'postalCode' || key === 'city') {
        const postalErr =
          next.postalCode.trim().length > 0
            ? validateIndonesianPostalCode(next.postalCode, next.province, next.city)
            : null;
        setErrors((e) => ({ ...e, postalCode: postalErr ?? undefined }));
      } else if (errors[key]) {
        setErrors((e) => ({ ...e, [key]: undefined }));
      }
      return next;
    });
  };

  const livePostalError =
    form.postalCode.trim().length === 5
      ? validateIndonesianPostalCode(form.postalCode, form.province, form.city)
      : null;

  const goShipping = () => {
    const found = validateForm(form);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep('shipping');
  };

  const placeOrder = async () => {
    if (!courier || items.length === 0 || !ordersReady) return;
    setPlacing(true);
    setPlaceError('');
    try {
      const payloadItems = await Promise.all(
        items.map(async (i) => {
          const isRemote =
            i.designImageUrl.startsWith('http://') || i.designImageUrl.startsWith('https://');
          return {
            itemType: i.itemType ?? 'custom_print',
            originalDesignId: i.originalDesignId,
            productId: i.productId,
            productName: i.productName,
            category: i.category,
            shape: i.shape,
            size: i.size,
            finish: i.finish,
            quantity: i.quantity,
            pricePerUnit: i.pricePerUnit,
            thumbnail: isRemote ? i.designImageUrl : await downscaleDataUrl(i.designImageUrl, 160),
            designImageUrl: i.designImageUrl,
          };
        })
      );

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: payloadItems,
          shippingId: courier.id,
          paymentMethod: activePayment,
          customer: {
            name: form.name.trim(),
            phone: form.phone.trim(),
            email: form.email.trim() || undefined,
            address: form.address.trim(),
            city: form.city,
            province: form.province,
            postalCode: form.postalCode.trim(),
            note: form.note.trim(),
          },
        }),
      });

      const data = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok || !data.order) {
        setPlaceError(data.error ?? 'Pesanan belum berhasil masuk. Coba kirim ulang.');
        return;
      }

      addOrder(data.order);
      setOrderedItems(items);
      setOrder(data.order);
      clearCart();
      setStep('confirmation');
    } catch {
      setPlaceError('Koneksi terputus. Cek internetmu lalu coba lagi.');
    } finally {
      setPlacing(false);
    }
  };

  // Konfirmasi Pesanan
  if (step === 'confirmation' && order) {
    const method = PAYMENT_METHODS.find((m) => m.id === order.paymentMethod);
    const waLink = buildWhatsAppLink(order);

    return (
      <div className="w-full max-w-2xl mx-auto px-4 py-8 sm:py-12 flex flex-col items-center text-center">
        <div className="w-16 h-16 bg-[#DCEEE5] rounded-full flex items-center justify-center mb-5 border border-[var(--line)]">
          <CheckCircle2 className="w-8 h-8 text-[#1B4B36]" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[var(--ink)] tracking-[-0.04em] mb-2">
          Pesananmu sudah masuk ke admin.
        </h1>
        <p className="text-sm text-[var(--mute)] mb-1">
          Order <strong className="font-mono text-[var(--ink)]">#{order.id}</strong> ·{' '}
          {ORDER_STATUS_LABEL[order.status]}
        </p>
        <p className="text-xs text-[var(--mute)] max-w-md mb-4">
          Catat nomor pesanan ini supaya kamu bisa cek statusnya kapan saja tanpa login.
        </p>
        <p className="font-heading font-bold text-3xl text-[var(--ink)] tracking-[-0.04em] mb-6">
          {formatPrice(order.total)}
        </p>

        {/* Langkah Pembayaran */}
        <div className="w-full text-left bg-[var(--surface)] p-5 sm:p-6 rounded-[20px] border border-[var(--line)] mb-5">
          <h2 className="font-heading font-bold text-lg text-[var(--ink)] mb-3">
            Langkah Selanjutnya
          </h2>
          {order.paymentMethod === 'cod' ? (
            <ol className="list-decimal list-inside text-sm text-[var(--mute)] flex flex-col gap-2 leading-relaxed">
              <li>Klik tombol WhatsApp di bawah untuk kirim detail pesanan ke admin.</li>
              <li>Tentukan titik temu dan jam COD bareng admin.</li>
              <li>Bayar {formatPrice(order.total)} tunai saat pesanan diterima.</li>
            </ol>
          ) : order.paymentMethod === 'qris' ? (
            <div className="flex flex-col gap-3">
              <ol className="list-decimal list-inside text-sm text-[var(--mute)] flex flex-col gap-2 leading-relaxed">
                <li>
                  Klik tombol WhatsApp di bawah untuk kirim nomor pesanan{' '}
                  <strong className="font-mono text-[var(--ink)]">#{order.id}</strong> dan lampirkan
                  screenshot bukti bayar QRIS ({formatPrice(order.total)}).
                </li>
                <li>Admin mengecek pembayaranmu dan langsung memasukkan pesanan ke antrean cetak.</li>
                <li>
                  Simpan nomor pesanan ini untuk cek progres cetak kapan saja di halaman Lacak Pesanan.
                </li>
              </ol>

              <details className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5">
                <summary className="cursor-pointer text-xs font-semibold text-[var(--ink)] min-h-[36px] flex items-center gap-2">
                  <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Belum sempat scan? Tampilkan ulang QRIS</span>
                </summary>
                <div className="pt-3 pb-1 flex flex-col items-center gap-2.5 text-center">
                  <div className="w-full max-w-[240px] rounded-[14px] bg-white p-2 border border-[var(--line)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrisSettings.qrisImageUrl}
                      alt={`QRIS ${qrisSettings.merchantName}`}
                      className="w-full h-auto rounded-[10px] block"
                    />
                  </div>
                  <p className="text-[11px] text-[var(--mute)]">
                    {qrisSettings.merchantName} · Total {formatPrice(order.total)}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadDesignImage(
                        qrisSettings.qrisImageUrl,
                        buildDownloadFilename('qris-paper-and-peach', qrisSettings.qrisImageUrl)
                      )
                    }
                    className="min-h-[44px] px-4 rounded-full border border-[var(--line)] bg-[var(--surface)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Simpan Gambar QRIS</span>
                  </button>
                </div>
              </details>
            </div>
          ) : (
            <ol className="list-decimal list-inside text-sm text-[var(--mute)] flex flex-col gap-2 leading-relaxed">
              <li>Klik tombol WhatsApp di bawah untuk konfirmasi pesanan ke admin.</li>
              <li>
                Admin akan membalas detail {method?.label ?? 'pembayaran'} dan ongkir final (total perkiraan{' '}
                {formatPrice(order.total)}).
              </li>
              <li>Transfer lalu kirim bukti bayar di chat WhatsApp itu.</li>
              <li>Pesanan langsung masuk antrean cetak setelah pembayaran terkonfirmasi.</li>
            </ol>
          )}
          {order.shippingName.toLowerCase().includes('gojek') && (
            <p className="text-xs text-[var(--mute)] mt-3 pt-3 border-t border-[var(--line)]">
              Admin akan chat lewat WhatsApp kalau pesananmu sudah siap diambil ojol.
            </p>
          )}
        </div>

        {/* File Desain */}
        {order.items.length > 0 && (
          <div className="w-full text-left bg-[var(--surface)] p-5 sm:p-6 rounded-[20px] border border-[var(--line)] mb-6">
            <h2 className="font-heading font-bold text-base text-[var(--ink)] mb-1">
              File Desain Pesanan
            </h2>
            <p className="text-xs text-[var(--mute)] mb-3.5">
              File desainmu sudah otomatis masuk ke sistem admin. Kamu juga bisa simpan salinannya di HP.
            </p>
            <div className="flex flex-col gap-2.5">
              {order.items.map((it, idx) => {
                const rawDesignUrl =
                  it.designFileUrl ?? orderedItems[idx]?.designImageUrl ?? it.thumbnail;
                const filename = buildDownloadFilename(
                  `${order.id}-design-${idx + 1}`,
                  rawDesignUrl
                );
                const downloadHref = buildDesignDownloadUrl(rawDesignUrl, filename);
                const previewSrc = rawDesignUrl;
                return (
                  <a
                    key={it.id}
                    href={downloadHref}
                    download={filename}
                    onClick={(e) => {
                      if (!rawDesignUrl) return;
                      e.preventDefault();
                      void downloadDesignImage(rawDesignUrl, filename);
                    }}
                    className="flex items-center gap-3 p-3 min-h-[56px] rounded-[14px] border border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)] transition-colors"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewSrc}
                      alt={it.productName}
                      className="w-11 h-11 object-contain rounded-[8px] bg-white border border-[var(--line)] shrink-0"
                    />
                    <span className="flex-1 min-w-0 text-xs sm:text-sm font-semibold text-[var(--ink)] truncate">
                      {it.productName} · {it.size} · x{it.quantity}
                    </span>
                    <Download className="w-4 h-4 text-[var(--ink)] shrink-0" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Tombol Utama WhatsApp tepat di atas Lacak Pesanan & Belanja Lagi */}
        <div className="w-full flex flex-col gap-3">
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[52px] px-6 rounded-full bg-[#1B4B36] text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 hover:bg-[#143A29] transition-colors"
          >
            <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Konfirmasi ke Admin via WhatsApp</span>
          </a>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Link href={`/account?orderId=${encodeURIComponent(order.id)}`} className="w-full">
              <Button variant="primary" className="w-full gap-2">
                <Search className="w-4 h-4" aria-hidden="true" />
                Lacak Pesanan
              </Button>
            </Link>
            <Link href="/shop" className="w-full">
              <Button variant="secondary" className="w-full">
                Belanja Lagi
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Keranjang kosong
  if (cartReady && items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
        <ShoppingBag className="w-10 h-10 text-[var(--ink)] mb-4" aria-hidden="true" />
        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[var(--ink)] mb-2">
          Keranjang masih kosong
        </h1>
        <p className="text-sm text-[var(--mute)] mb-6 max-w-sm">
          Pilih desain atau buat stiker dan pin dulu, baru lanjut ke checkout.
        </p>
        <Link href="/shop">
          <Button variant="primary">Lihat Katalog</Button>
        </Link>
      </div>
    );
  }

  if (!cartReady) return <div className="min-h-[60vh]" />;

  const activeStepIndex = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 min-w-0">
      <div className="mb-7">
        <h1 className="text-3xl sm:text-4xl font-heading font-bold text-[var(--ink)] tracking-[-0.04em]">
          Checkout
        </h1>
        <p className="text-sm text-[var(--mute)] mt-1.5">
          Tidak perlu bikin akun. Isi alamat pengirimanmu di bawah ini.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-10">
        <div className="lg:col-span-2 min-w-0">
          {/* Stepper 3 Langkah */}
          <div className="grid grid-cols-3 gap-2 mb-6">
            {STEPS.map((s, i) => {
              const isActive = step === s.id;
              const isPast = activeStepIndex > i;
              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-[14px] border text-xs sm:text-sm font-semibold ${
                    isActive
                      ? 'bg-[#FFE066] border-[#141414] text-[#141414]'
                      : isPast
                        ? 'bg-[#DCEEE5] border-[#141414]/20 text-[#141414]'
                        : 'bg-[var(--surface)] border-[var(--line)] text-[var(--mute)]'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-[#141414] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {isPast ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : i + 1}
                  </span>
                  <span className="truncate">{s.label}</span>
                </div>
              );
            })}
          </div>

          <div className="bg-[var(--surface)] p-5 sm:p-7 rounded-[22px] border border-[var(--line)]">
            {step === 'address' && (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-heading font-bold text-xl text-[var(--ink)]">
                    Data Pembeli &amp; Alamat
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--mute)] mt-1">
                    Pastikan nomor WhatsApp aktif supaya admin bisa konfirmasi pesananmu.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Nama Lengkap"
                    placeholder="Budi Santoso"
                    className="sm:col-span-2"
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => setField('name', e.target.value)}
                    error={errors.name}
                  />
                  <Input
                    label="Nomor WhatsApp"
                    placeholder="0812xxxxxxxx"
                    inputMode="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    error={errors.phone}
                  />
                  <Input
                    label="Email (opsional)"
                    placeholder="nama@email.com"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setField('email', e.target.value)}
                    error={errors.email}
                  />
                  <Input
                    label="Alamat Lengkap"
                    placeholder="Jl. Mawar No. 12, RT/RW, Kelurahan, Kecamatan"
                    className="sm:col-span-2"
                    autoComplete="street-address"
                    value={form.address}
                    onChange={(e) => setField('address', e.target.value)}
                    error={errors.address}
                  />

                  <div className="flex flex-col gap-1.5 w-full">
                    <label
                      htmlFor="checkout-province"
                      className="text-xs sm:text-sm font-semibold text-[var(--ink)]"
                    >
                      Provinsi
                    </label>
                    <select
                      id="checkout-province"
                      className={selectClass}
                      value={form.province}
                      onChange={(e) => {
                        const province = e.target.value;
                        const nextCity = REGIONS[province][0];
                        setForm((f) => ({ ...f, province, city: nextCity }));
                        if (form.postalCode.trim()) {
                          const err = validateIndonesianPostalCode(
                            form.postalCode,
                            province,
                            nextCity
                          );
                          setErrors((er) => ({ ...er, postalCode: err ?? undefined }));
                        }
                      }}
                    >
                      {Object.keys(REGIONS).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5 w-full">
                    <label
                      htmlFor="checkout-city"
                      className="text-xs sm:text-sm font-semibold text-[var(--ink)]"
                    >
                      Kota / Kabupaten
                    </label>
                    <select
                      id="checkout-city"
                      className={selectClass}
                      value={form.city}
                      onChange={(e) => setField('city', e.target.value)}
                    >
                      {REGIONS[form.province].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <Input
                      label="Kode Pos (5 digit)"
                      placeholder={form.city === 'Surabaya' ? '60294' : '12190'}
                      inputMode="numeric"
                      maxLength={5}
                      autoComplete="postal-code"
                      value={form.postalCode}
                      onChange={(e) =>
                        setField('postalCode', e.target.value.replace(/\D/g, '').slice(0, 5))
                      }
                      error={errors.postalCode ?? livePostalError ?? undefined}
                    />
                    {!(errors.postalCode ?? livePostalError) && (
                      <p className="text-[11px] text-[var(--mute)] px-1">
                        {getCityPostalHint(form.city)}
                      </p>
                    )}
                  </div>

                  <Input
                    label="Catatan untuk admin (opsional)"
                    placeholder="Mis. potong stiker rapi"
                    value={form.note}
                    onChange={(e) => setField('note', e.target.value)}
                  />
                </div>

                <Button
                  variant="primary"
                  className="mt-2 w-full sm:w-auto sm:self-end"
                  onClick={goShipping}
                  disabled={Boolean(livePostalError)}
                >
                  Lanjut ke Pengiriman
                </Button>
              </div>
            )}

            {step === 'shipping' && (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-heading font-bold text-xl text-[var(--ink)]">
                    Pilih Pengiriman
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--mute)] mt-1">
                    Status tarif tiap kurir tertulis di kanan atas kartu. Untuk ekspedisi reguler, ongkir final dikonfirmasi admin sebelum kamu transfer.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  {COURIERS.map((c) => {
                    const available = isCourierAvailable(c, form.city);
                    const selected = courier?.id === c.id;
                    return (
                      <label
                        key={c.id}
                        className={`flex flex-col gap-2.5 p-4 rounded-[16px] border transition-colors ${
                          !available
                            ? 'opacity-50 cursor-not-allowed border-[var(--line)] bg-[var(--paper)]'
                            : selected
                              ? 'cursor-pointer border-[#141414] bg-[#FFE066]/35'
                              : 'cursor-pointer border-[var(--line)] bg-[var(--paper)] hover:border-[#141414]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <input
                              type="radio"
                              name="shipping"
                              disabled={!available}
                              checked={selected}
                              onChange={() => setCourierId(c.id)}
                              className="w-5 h-5 mt-0.5 accent-[#141414] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-sm sm:text-base text-[var(--ink)] leading-snug">
                                {c.name}
                              </p>
                              <p className="text-xs text-[var(--mute)] mt-0.5">{c.time}</p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="font-heading font-bold text-sm sm:text-base text-[var(--ink)]">
                              {c.priceLabel ?? formatPrice(c.price)}
                            </p>
                            <span
                              className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                c.rateType === 'fixed'
                                  ? 'bg-[#DCEEE5] text-[#141414]'
                                  : c.rateType === 'driver_direct'
                                    ? 'bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)]'
                                    : 'bg-[#FFE066] text-[#141414]'
                              }`}
                            >
                              {c.rateBadge}
                            </span>
                          </div>
                        </div>

                        {c.note && (
                          <p className="text-xs text-[var(--mute)] pl-8 leading-relaxed">{c.note}</p>
                        )}
                        {!available && (
                          <p className="text-xs font-medium text-[#B91C1C] pl-8">
                            Khusus kota {c.onlyCity}. Ubah kota di langkah Alamat jika ingin COD.
                          </p>
                        )}
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2.5 pt-2">
                  <Button
                    variant="secondary"
                    className="w-full sm:w-auto"
                    onClick={() => setStep('address')}
                  >
                    Kembali
                  </Button>
                  <Button
                    variant="primary"
                    className="w-full sm:w-auto"
                    onClick={() => setStep('payment')}
                    disabled={!courier}
                  >
                    Lanjut ke Pembayaran
                  </Button>
                </div>
              </div>
            )}

            {step === 'payment' && (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-heading font-bold text-xl text-[var(--ink)]">
                    Pembayaran
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--mute)] mt-1">
                    Bayar langsung lewat QRIS di bawah ini, lalu tekan tombol konfirmasi agar pesananmu langsung masuk ke sistem kami.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  {paymentOptions.map((m) => {
                    const selected = activePayment === m.id;
                    return (
                      <label
                        key={m.id}
                        className={`flex items-start gap-3.5 p-4 min-h-[60px] rounded-[16px] border cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#141414] bg-[#FFE066]/35'
                            : 'border-[var(--line)] bg-[var(--paper)] hover:border-[#141414]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="payment"
                          checked={selected}
                          onChange={() => setPaymentMethod(m.id)}
                          className="w-5 h-5 mt-0.5 accent-[#141414] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm sm:text-base text-[var(--ink)]">
                            {m.label}
                          </p>
                          <p className="text-xs sm:text-sm text-[var(--mute)] mt-0.5 leading-relaxed">
                            {m.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* Panel Scan QRIS Langsung di Website */}
                {activePayment === 'qris' && (
                  <div className="rounded-[20px] border border-[#141414] bg-[var(--paper)] p-4 sm:p-6 flex flex-col items-center text-center gap-4">
                    <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line)] text-left">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
                          Scan QRIS Pembayaran
                        </p>
                        <p className="font-heading font-bold text-sm sm:text-base text-[var(--ink)] truncate">
                          {qrisSettings.merchantName}
                        </p>
                        {qrisSettings.nmid && (
                          <p className="font-mono text-[11px] text-[var(--mute)]">
                            NMID: {qrisSettings.nmid}
                          </p>
                        )}
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-[11px] text-[var(--mute)]">Total dibayar</p>
                        <p className="font-heading font-bold text-xl sm:text-2xl text-[var(--ink)] tracking-[-0.03em]">
                          {formatPrice(total)}
                        </p>
                      </div>
                    </div>

                    <div className="w-full max-w-[290px] rounded-[16px] bg-white p-2.5 border border-[var(--line)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrisSettings.qrisImageUrl}
                        alt={`Kode QRIS pembayaran ${qrisSettings.merchantName}`}
                        className="w-full h-auto rounded-[10px] block"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void downloadDesignImage(
                          qrisSettings.qrisImageUrl,
                          buildDownloadFilename('qris-paper-and-peach', qrisSettings.qrisImageUrl)
                        )
                      }
                      className="min-h-[44px] px-5 rounded-full border border-[#141414] bg-[var(--surface)] hover:bg-[#FFE066] text-xs sm:text-sm font-semibold text-[#141414] inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Simpan Gambar QRIS</span>
                    </button>

                    <ol className="w-full text-left list-decimal list-inside text-xs sm:text-sm text-[var(--mute)] bg-[var(--surface)] border border-[var(--line)] rounded-[14px] p-3.5 sm:p-4 flex flex-col gap-1.5 leading-relaxed">
                      <li>
                        Scan QRIS di atas (atau klik <strong>Simpan Gambar QRIS</strong> lalu pilih
                        dari galeri di GoPay, DANA, OVO, ShopeePay, atau m-banking).
                      </li>
                      <li>
                        Masukkan nominal sesuai total pesanan:{' '}
                        <strong className="text-[var(--ink)]">{formatPrice(total)}</strong>.
                      </li>
                      <li>
                        Setelah transaksi berhasil, simpan screenshot bukti bayar lalu klik{' '}
                        <strong className="text-[var(--ink)]">Saya Sudah Bayar</strong> di bawah
                        untuk masuk ke halaman konfirmasi pesanan.
                      </li>
                    </ol>
                  </div>
                )}

                {placeError && (
                  <p
                    role="alert"
                    className="text-xs sm:text-sm font-medium text-[#141414] bg-[#F3DCDC] border border-[#141414]/20 px-4 py-3 rounded-[12px]"
                  >
                    {placeError}
                  </p>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2.5 pt-2">
                  <Button
                    variant="secondary"
                    className="w-full sm:w-auto"
                    onClick={() => setStep('shipping')}
                  >
                    Kembali
                  </Button>
                  <Button
                    variant="primary"
                    className="w-full sm:w-auto"
                    onClick={placeOrder}
                    disabled={placing || !ordersReady}
                  >
                    {placing
                      ? 'Menyimpan pesanan...'
                      : activePayment === 'qris'
                        ? `Saya Sudah Bayar · ${formatPrice(total)}`
                        : `Buat Pesanan · ${formatPrice(total)}`}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Ringkasan Pesanan */}
        <div className="lg:col-span-1 min-w-0">
          <div className="bg-[var(--surface)] p-5 sm:p-6 rounded-[22px] border border-[var(--line)] lg:sticky lg:top-20">
            <h2 className="font-heading font-bold text-lg text-[var(--ink)] mb-5">
              Ringkasan Pesanan
            </h2>

            <div className="flex flex-col gap-3.5 mb-5 max-h-64 overflow-y-auto">
              {items.map((item) => (
                <div key={item.id} className="flex gap-3 items-center">
                  <div className="w-14 h-14 bg-[var(--paper)] rounded-[12px] border border-[var(--line)] p-1 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.designImageUrl}
                      alt={item.productName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-[var(--ink)] truncate">
                      {item.productName}
                    </p>
                    <p className="text-xs text-[var(--mute)] capitalize">
                      {item.size} · {item.shape} · x{item.quantity}
                    </p>
                    <p className="text-sm font-bold text-[var(--ink)]">
                      {formatPrice(item.pricePerUnit * item.quantity)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--line)] pt-4 flex flex-col gap-2 mb-4 text-sm text-[var(--mute)]">
              <div className="flex justify-between gap-2">
                <span>Subtotal</span>
                <span className="text-[var(--ink)] font-medium">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Ongkir</span>
                <span className="text-[var(--ink)] font-medium text-right">
                  {!courier
                    ? 'Pilih di langkah 2'
                    : shippingCost > 0
                      ? `${formatPrice(shippingCost)} (perkiraan)`
                      : courier.priceLabel ?? 'Gratis'}
                </span>
              </div>
            </div>

            <div className="border-t border-[var(--line)] pt-4">
              <div className="flex justify-between items-center">
                <span className="font-heading font-bold text-base text-[var(--ink)]">Total</span>
                <span className="font-heading font-bold text-2xl text-[var(--ink)]">
                  {formatPrice(total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
