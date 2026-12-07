'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, MessageCircle, Download, ShoppingBag, Search } from 'lucide-react';
import { useCartStore, type CartItem } from '@/store/useCartStore';
import { useOrderStore, ORDER_STATUS_LABEL, type Order } from '@/store/useOrderStore';
import { useHydrated } from '@/lib/useHydrated';
import { formatPrice } from '@/lib/pricing';
import { downscaleDataUrl } from '@/lib/image';
import { PAYMENT_METHODS, type PaymentMethodId } from '@/lib/config';
import { COURIERS, REGIONS, isCourierAvailable } from '@/lib/shipping';
import { buildWhatsAppLink } from '@/lib/whatsapp';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type CheckoutStep = 'address' | 'shipping' | 'payment' | 'confirmation';
const STEPS: { id: CheckoutStep; label: string }[] = [
  { id: 'address', label: 'Data Diri & Alamat' },
  { id: 'shipping', label: 'Pengiriman' },
  { id: 'payment', label: 'Pembayaran' },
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
  'w-full px-4 py-3 bg-[var(--color-paper)] text-[var(--color-cocoa)] border-[1.5px] border-[var(--color-border-warm)] rounded-[16px] focus:outline-none focus:border-[var(--color-peach-deep)]';

function validate(f: FormState) {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (f.name.trim().length < 2) errors.name = 'Masukkan nama lengkap kamu.';
  if (!/^(\+62|62|0)8\d{7,12}$/.test(f.phone.replace(/[\s-]/g, '')))
    errors.phone = 'Gunakan nomor WhatsApp Indonesia yang valid, mis. 0812xxxxxxx.';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
    errors.email = 'Format email tidak valid.';
  if (f.address.trim().length < 10) errors.address = 'Masukkan alamat lengkap pengiriman.';
  if (!/^\d{5}$/.test(f.postalCode.trim())) errors.postalCode = 'Kode pos harus 5 digit angka.';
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

  // Kalau kota diganti dan kurir terpilih tidak tersedia lagi, anggap belum memilih.
  const courier = COURIERS.find((c) => c.id === courierId && isCourierAvailable(c, form.city));
  const paymentOptions = PAYMENT_METHODS.filter((m) => m.id !== 'cod' || courier?.id === 'cod-upn');
  const activePayment = paymentOptions.some((m) => m.id === paymentMethod)
    ? paymentMethod
    : paymentOptions[0].id;
  const subtotal = getSubtotal();
  const shippingCost = courier?.price ?? 0;
  const total = subtotal + shippingCost;

  const setField = (key: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const goShipping = () => {
    const found = validate(form);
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
        setPlaceError(data.error ?? 'Gagal membuat pesanan. Silakan coba lagi.');
        return;
      }

      addOrder(data.order);
      setOrderedItems(items);
      setOrder(data.order);
      clearCart();
      setStep('confirmation');
    } catch {
      setPlaceError('Tidak dapat terhubung ke server. Periksa koneksi internetmu lalu coba lagi.');
    } finally {
      setPlacing(false);
    }
  };

  // ── Konfirmasi ────────────────────────────────────────────────────────────
  if (step === 'confirmation' && order) {
    const method = PAYMENT_METHODS.find((m) => m.id === order.paymentMethod);
    const waLink = buildWhatsAppLink(order);
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 flex flex-col items-center text-center">
        <div className="w-24 h-24 bg-[var(--color-mint)] rounded-full flex items-center justify-center mb-6 shadow-[var(--shadow-sticker)]">
          <CheckCircle2 className="w-12 h-12 text-[var(--color-mint-deep)]" />
        </div>
        <h1 className="text-3xl font-heading font-bold text-[var(--color-cocoa)] mb-3">
          Yay! Pesananmu sudah masuk ke admin.
        </h1>
        <p className="text-[var(--color-cocoa-70)] mb-1">
          Order <strong>#{order.id}</strong> · {ORDER_STATUS_LABEL[order.status]}
        </p>
        <p className="text-xs text-[var(--color-cocoa-70)] mb-4">
          Simpan nomor pesanan ini untuk melacak status pesananmu kapan saja tanpa perlu login.
        </p>
        <p className="font-heading font-bold text-2xl text-[var(--color-peach-deep)] mb-8">
          {formatPrice(order.total)}
        </p>

        <div className="w-full text-left bg-[var(--color-paper)] p-6 rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] mb-6">
          <h2 className="font-heading font-bold text-lg text-[var(--color-cocoa)] mb-3">Langkah Pembayaran</h2>
          {order.paymentMethod === 'cod' ? (
            <ol className="list-decimal list-inside text-sm text-[var(--color-cocoa-70)] flex flex-col gap-2">
              <li>Kirim pesan konfirmasi ke admin lewat WhatsApp (tombol di bawah).</li>
              <li>Diskusikan titik temu &amp; waktu COD bersama admin.</li>
              <li>Bayar {formatPrice(order.total)} secara tunai saat pesanan diserahkan.</li>
            </ol>
          ) : (
            <ol className="list-decimal list-inside text-sm text-[var(--color-cocoa-70)] flex flex-col gap-2">
              <li>Pesanan dan file desainmu sudah otomatis masuk ke sistem admin kami.</li>
              <li>Kirim konfirmasi ke admin lewat WhatsApp (tombol di bawah) untuk mendapatkan detail {method?.label ?? 'pembayaran'} sebesar {formatPrice(order.total)}.</li>
              <li>Lakukan pembayaran lalu kirim bukti transfer di chat WhatsApp tersebut.</li>
              <li>Kami langsung mulai produksi setelah pembayaran terkonfirmasi.</li>
            </ol>
          )}
          {order.shippingName.startsWith('Gojek/Grab') && (
            <p className="text-sm text-[var(--color-cocoa-70)] mt-3">
              Admin akan mengabari via WhatsApp saat pesanan siap diambil dengan Gojek/Grab.
            </p>
          )}

          {waLink ? (
            <a href={waLink} target="_blank" rel="noopener noreferrer" className="block mt-5">
              <Button variant="primary" className="w-full gap-2">
                <MessageCircle className="w-5 h-5" /> Konfirmasi via WhatsApp
              </Button>
            </a>
          ) : (
            process.env.NODE_ENV !== 'production' && (
              <p className="text-xs text-[var(--color-berry)] mt-4">
                Dev note: set NEXT_PUBLIC_WA_NUMBER in .env.local to enable the WhatsApp button.
              </p>
            )
          )}
        </div>

        {order.items.length > 0 && (
          <div className="w-full text-left bg-[var(--color-paper)] p-6 rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] mb-8">
            <h2 className="font-heading font-bold text-lg text-[var(--color-cocoa)] mb-1">File Desain Kamu</h2>
            <p className="text-sm text-[var(--color-cocoa-70)] mb-4">
              File desainmu sudah tersimpan otomatis di sistem admin. Kamu juga bisa mengunduh salinannya di bawah ini.
            </p>
            <div className="flex flex-col gap-3">
              {order.items.map((it, idx) => {
                const downloadHref = it.designFileUrl
                  ? `${it.designFileUrl}?download=1`
                  : orderedItems[idx]?.designImageUrl ?? it.thumbnail;
                const previewSrc = it.designFileUrl ?? orderedItems[idx]?.designImageUrl ?? it.thumbnail;
                return (
                  <a
                    key={it.id}
                    href={downloadHref}
                    download={`${order.id}-design-${idx + 1}.png`}
                    className="flex items-center gap-3 p-3 rounded-[16px] border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-cream)] hover:border-[var(--color-peach-deep)] transition"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewSrc} alt="" className="w-12 h-12 object-contain" />
                    <span className="flex-1 text-sm font-semibold text-[var(--color-cocoa)]">
                      {it.productName} · {it.size} · ×{it.quantity}
                    </span>
                    <Download className="w-5 h-5 text-[var(--color-peach-deep)]" />
                  </a>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          <Link href={`/account?orderId=${encodeURIComponent(order.id)}`}>
            <Button variant="primary" className="gap-2">
              <Search className="w-4 h-4" /> Lacak Pesanan
            </Button>
          </Link>
          <Link href="/shop">
            <Button variant="secondary">Belanja Lagi</Button>
          </Link>
        </div>
      </div>
    );
  }

  // ── Keranjang kosong ──────────────────────────────────────────────────────
  if (cartReady && items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
        <ShoppingBag className="w-12 h-12 text-[var(--color-peach-deep)] mb-4" />
        <h1 className="text-3xl font-heading font-bold text-[var(--color-cocoa)] mb-3">Belum ada item untuk di-checkout</h1>
        <p className="text-[var(--color-cocoa-70)] mb-8">Desain stiker atau pin dulu, lalu kembali ke sini untuk memesan.</p>
        <Link href="/shop"><Button variant="primary">Mulai Mendesain</Button></Link>
      </div>
    );
  }

  if (!cartReady) return <div className="min-h-[60vh]" />;

  const activeStepIndex = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-heading font-bold text-[var(--color-cocoa)]">Checkout</h1>
          <p className="text-sm text-[var(--color-cocoa-70)] mt-1">
            Tanpa perlu daftar akun atau login, cukup isi data dirimu untuk langsung memesan.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2">
          {/* Progress Steps */}
          <div className="flex items-center justify-between mb-8 relative">
            <div className="absolute top-1/2 left-0 right-0 h-1 bg-[var(--color-border-warm)] -z-10 -translate-y-1/2" />
            {STEPS.map((s, i) => {
              const isActive = step === s.id;
              const isPast = activeStepIndex > i;
              return (
                <div key={s.id} className="flex flex-col items-center bg-[var(--color-cream)] px-2">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 mb-2 ${
                    isActive ? 'border-[var(--color-peach-deep)] bg-[var(--color-peach)] text-[var(--color-cocoa)]' :
                    isPast ? 'border-[var(--color-mint-deep)] bg-[var(--color-mint)] text-[var(--color-mint-deep)]' :
                    'border-[var(--color-border-warm)] bg-[var(--color-paper)] text-[var(--color-cocoa-70)]'
                  }`}>
                    {isPast ? <CheckCircle2 className="w-5 h-5" /> : i + 1}
                  </div>
                  <span className={`text-sm font-semibold ${isActive ? 'text-[var(--color-cocoa)]' : 'text-[var(--color-cocoa-70)]'}`}>
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="bg-[var(--color-paper)] p-8 rounded-[24px] border-[1.5px] border-[var(--color-border-warm)]">
            {step === 'address' && (
              <div className="flex flex-col gap-6 animate-in fade-in">
                <div>
                  <h2 className="font-heading font-bold text-xl text-[var(--color-cocoa)]">Data Pembeli &amp; Alamat Pengiriman</h2>
                  <p className="text-sm text-[var(--color-cocoa-70)] mt-1">
                    Isi data dirimu dengan benar agar admin bisa menghubungi &amp; mengirim pesananmu.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Nama Lengkap"
                    placeholder="Budi Santoso"
                    className="md:col-span-2"
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => setField('name', e.target.value)}
                    error={errors.name}
                  />
                  <Input
                    label="Nomor WhatsApp"
                    placeholder="0812..."
                    inputMode="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    error={errors.phone}
                  />
                  <Input
                    label="Email (opsional)"
                    placeholder="budi@email.com"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setField('email', e.target.value)}
                    error={errors.email}
                  />
                  <Input
                    label="Alamat Lengkap"
                    placeholder="Jl. Mawar No. 123, RT/RW, Kelurahan, Kecamatan"
                    className="md:col-span-2"
                    autoComplete="street-address"
                    value={form.address}
                    onChange={(e) => setField('address', e.target.value)}
                    error={errors.address}
                  />

                  <div className="flex flex-col gap-1 w-full">
                    <label className="text-sm font-semibold text-[var(--color-cocoa)]">Provinsi</label>
                    <select
                      className={selectClass}
                      value={form.province}
                      onChange={(e) => {
                        const province = e.target.value;
                        setForm((f) => ({ ...f, province, city: REGIONS[province][0] }));
                      }}
                    >
                      {Object.keys(REGIONS).map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1 w-full">
                    <label className="text-sm font-semibold text-[var(--color-cocoa)]">Kota / Kabupaten</label>
                    <select className={selectClass} value={form.city} onChange={(e) => setField('city', e.target.value)}>
                      {REGIONS[form.province].map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>

                  <Input
                    label="Kode Pos"
                    placeholder="60111"
                    inputMode="numeric"
                    maxLength={5}
                    autoComplete="postal-code"
                    value={form.postalCode}
                    onChange={(e) => setField('postalCode', e.target.value.replace(/\D/g, ''))}
                    error={errors.postalCode}
                  />
                  <Input
                    label="Catatan untuk penjual (opsional)"
                    placeholder="Mis. minta stiker dipotong rapi"
                    value={form.note}
                    onChange={(e) => setField('note', e.target.value)}
                  />
                </div>
                <Button variant="primary" className="mt-4 w-full md:w-auto self-end" onClick={goShipping}>
                  Lanjut ke Pengiriman
                </Button>
              </div>
            )}

            {step === 'shipping' && (
              <div className="flex flex-col gap-6 animate-in fade-in">
                <h2 className="font-heading font-bold text-xl text-[var(--color-cocoa)]">Metode Pengiriman</h2>
                <p className="text-sm text-[var(--color-cocoa-70)]">Tarif ekspedisi adalah perkiraan. Ongkir final dikonfirmasi admin.</p>

                <div className="flex flex-col gap-4">
                  {COURIERS.map((c) => {
                    const available = isCourierAvailable(c, form.city);
                    return (
                      <label key={c.id} className={`flex items-center justify-between gap-4 p-4 rounded-[16px] border-[1.5px] transition-colors ${
                        !available ? 'opacity-50 cursor-not-allowed border-[var(--color-border-warm)] bg-[var(--color-cream)]' :
                        courier?.id === c.id ? 'cursor-pointer border-[var(--color-peach-deep)] bg-[var(--color-peach-soft)]' : 'cursor-pointer border-[var(--color-border-warm)] bg-[var(--color-cream)] hover:border-[var(--color-peach)]'
                      }`}>
                        <div className="flex items-center gap-4">
                          <input type="radio" name="shipping" disabled={!available} checked={courier?.id === c.id} onChange={() => setCourierId(c.id)}
                            className="w-5 h-5 accent-[var(--color-peach-deep)]" />
                          <div>
                            <p className="font-semibold text-[var(--color-cocoa)]">{c.name}</p>
                            <p className="text-sm text-[var(--color-cocoa-70)]">Estimasi: {c.time}</p>
                            {c.note && <p className="text-xs text-[var(--color-cocoa-70)] mt-1">{c.note}</p>}
                            {!available && (
                              <p className="text-xs text-[var(--color-berry)] mt-1">
                                Hanya tersedia untuk kota {c.onlyCity}. Ubah kota di langkah alamat.
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-semibold text-[var(--color-cocoa)] text-right shrink-0">
                          {c.priceLabel ?? formatPrice(c.price)}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="flex justify-between mt-4">
                  <Button variant="secondary" onClick={() => setStep('address')}>Kembali</Button>
                  <Button variant="primary" onClick={() => setStep('payment')} disabled={!courier}>
                    Lanjut ke Pembayaran
                  </Button>
                </div>
              </div>
            )}

            {step === 'payment' && (
              <div className="flex flex-col gap-6 animate-in fade-in">
                <h2 className="font-heading font-bold text-xl text-[var(--color-cocoa)]">Metode Pembayaran</h2>

                <div className="flex flex-col gap-4">
                  {paymentOptions.map((m) => (
                    <label key={m.id} className={`flex items-start gap-4 p-4 rounded-[16px] border-[1.5px] cursor-pointer transition-colors ${
                      activePayment === m.id ? 'border-[var(--color-peach-deep)] bg-[var(--color-peach-soft)]' : 'border-[var(--color-border-warm)] bg-[var(--color-cream)] hover:border-[var(--color-peach)]'
                    }`}>
                      <input type="radio" name="payment" checked={activePayment === m.id} onChange={() => setPaymentMethod(m.id)}
                        className="w-5 h-5 mt-0.5 accent-[var(--color-peach-deep)]" />
                      <div>
                        <p className="font-semibold text-[var(--color-cocoa)]">{m.label}</p>
                        <p className="text-sm text-[var(--color-cocoa-70)]">{m.description}</p>
                      </div>
                    </label>
                  ))}
                </div>

                <p className="text-sm text-[var(--color-cocoa-70)]">
                  Pembayaran dilakukan setelah pesanan dibuat. Pesananmu akan langsung masuk ke dashboard admin kami.
                </p>
                {placeError && (
                  <p className="text-sm text-[var(--color-berry)] bg-[var(--color-blush)]/40 px-4 py-3 rounded-[12px]">
                    {placeError}
                  </p>
                )}

                <div className="flex justify-between mt-4">
                  <Button variant="secondary" onClick={() => setStep('shipping')}>Kembali</Button>
                  <Button variant="primary" onClick={placeOrder} disabled={placing || !ordersReady}>
                    {placing ? 'Mengirim pesanan…' : `Buat Pesanan · ${formatPrice(total)}`}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="bg-[var(--color-paper)] p-6 rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] sticky top-6">
            <h2 className="font-heading font-bold text-xl text-[var(--color-cocoa)] mb-6">Ringkasan Pesanan</h2>

            <div className="flex flex-col gap-4 mb-6 max-h-60 overflow-y-auto">
              {items.map((item) => (
                <div key={item.id} className="flex gap-4">
                  <div className="w-16 h-16 bg-[var(--color-cream)] rounded-[12px] border-[1.5px] border-[var(--color-border-warm)] p-1 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.designImageUrl} alt="Your design" className="w-full h-full object-contain" />
                  </div>
                  <div className="flex flex-col justify-center">
                    <p className="font-semibold text-sm text-[var(--color-cocoa)] line-clamp-1">{item.productName}</p>
                    <p className="text-xs text-[var(--color-cocoa-70)] capitalize">{item.size} · {item.shape} · Qty {item.quantity}</p>
                    <p className="text-sm font-bold text-[var(--color-peach-deep)]">{formatPrice(item.pricePerUnit * item.quantity)}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t-[1.5px] border-[var(--color-border-warm)] pt-4 flex flex-col gap-2 mb-4 text-sm text-[var(--color-cocoa-70)]">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
              <div className="flex justify-between"><span>Ongkir</span><span>{!courier ? '-' : shippingCost > 0 ? formatPrice(shippingCost) : courier.priceLabel ?? 'Gratis'}</span></div>
            </div>

            <div className="border-t-[1.5px] border-[var(--color-border-warm)] pt-4">
              <div className="flex justify-between items-center">
                <span className="font-heading font-bold text-lg text-[var(--color-cocoa)]">Total</span>
                <span className="font-heading font-bold text-2xl text-[var(--color-peach-deep)]">{formatPrice(total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
