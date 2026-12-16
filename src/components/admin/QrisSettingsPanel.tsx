'use client';
import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ImagePlus, QrCode, RotateCcw } from 'lucide-react';
import { DEFAULT_QRIS_SETTINGS, type QrisSettings } from '@/lib/config';
import { Button } from '@/components/ui/Button';

export function QrisSettingsPanel() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [settings, setSettings] = useState<QrisSettings>({
    ...DEFAULT_QRIS_SETTINGS,
    source: 'default',
  });
  const [merchantName, setMerchantName] = useState<string>(DEFAULT_QRIS_SETTINGS.merchantName);
  const [nmid, setNmid] = useState<string>(DEFAULT_QRIS_SETTINGS.nmid);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string>('');
  const [schemaMissing, setSchemaMissing] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [notice, setNotice] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let active = true;
    fetch('/api/store-settings/qris', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { settings?: QrisSettings; schemaMissing?: boolean } | null) => {
        if (!active || !data?.settings) return;
        setSettings(data.settings);
        setMerchantName(data.settings.merchantName);
        setNmid(data.settings.nmid);
        setSchemaMissing(Boolean(data.schemaMissing));
      })
      .catch(() => {
        // Gunakan QRIS default lokal
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (localPreview.startsWith('blob:')) {
        URL.revokeObjectURL(localPreview);
      }
    };
  }, [localPreview]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(picked.type)) {
      setError('Format foto QRIS harus PNG, JPG, atau WebP.');
      return;
    }
    if (picked.size > 10 * 1024 * 1024) {
      setError('Ukuran foto QRIS maksimal 10 MB.');
      return;
    }

    setError('');
    setNotice('');
    if (localPreview.startsWith('blob:')) {
      URL.revokeObjectURL(localPreview);
    }
    setSelectedFile(picked);
    setLocalPreview(URL.createObjectURL(picked));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);

    try {
      const formData = new FormData();
      formData.append('merchantName', merchantName.trim());
      formData.append('nmid', nmid.trim());
      if (selectedFile) {
        formData.append('image', selectedFile);
      }

      const res = await fetch('/api/store-settings/qris', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as { settings?: QrisSettings; error?: string };

      if (!res.ok || !data.settings) {
        setError(data.error ?? 'Gagal menyimpan foto QRIS.');
        return;
      }

      setSettings(data.settings);
      setMerchantName(data.settings.merchantName);
      setNmid(data.settings.nmid);
      setSelectedFile(null);
      if (localPreview.startsWith('blob:')) {
        URL.revokeObjectURL(localPreview);
      }
      setLocalPreview('');
      setSchemaMissing(false);
      setNotice('Foto dan info QRIS berhasil diperbarui. Halaman Checkout langsung memakai QRIS terbaru.');
    } catch {
      setError('Tidak dapat terhubung ke server Supabase.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setError('');
    setNotice('');
    setSaving(true);

    try {
      const res = await fetch('/api/store-settings/qris', { method: 'DELETE' });
      const data = (await res.json()) as { settings?: QrisSettings; error?: string };
      if (!res.ok || !data.settings) {
        setError(data.error ?? 'Gagal mengembalikan QRIS bawaan.');
        return;
      }

      setSettings(data.settings);
      setMerchantName(data.settings.merchantName);
      setNmid(data.settings.nmid);
      setSelectedFile(null);
      if (localPreview.startsWith('blob:')) {
        URL.revokeObjectURL(localPreview);
      }
      setLocalPreview('');
      setNotice('QRIS dikembalikan ke foto bawaan di public/qris/qris-default.jpg.');
    } catch {
      setError('Tidak dapat terhubung ke server.');
    } finally {
      setSaving(false);
    }
  };

  const activeImageSrc = localPreview || settings.qrisImageUrl;

  return (
    <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
            Pembayaran Web
          </p>
          <h2 className="font-heading font-semibold text-lg tracking-[-0.03em] text-[var(--ink)] flex items-center gap-2 mt-0.5">
            <QrCode className="w-5 h-5" aria-hidden="true" />
            <span>Foto QRIS Pembayaran</span>
          </h2>
          <p className="text-xs text-[var(--mute)] mt-1 leading-relaxed">
            Foto QRIS ini langsung tampil di langkah Pembayaran halaman Checkout sebelum pembeli menuju konfirmasi pesanan.
          </p>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${
            settings.source === 'supabase'
              ? 'bg-[#DCEEE5] text-[#141414] border-[#141414]/15'
              : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)]'
          }`}
        >
          {loading
            ? 'Memuat...'
            : settings.source === 'supabase'
              ? 'QRIS Kustom (Supabase)'
              : 'QRIS Bawaan (Folder Publik)'}
        </span>
      </div>

      {schemaMissing && (
        <div
          role="alert"
          className="flex items-start gap-2.5 text-xs text-[#141414] bg-[#FFE066] border border-[#141414]/25 rounded-[14px] p-3.5 leading-relaxed"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            QRIS bawaan dari <code className="font-mono">public/qris/qris-default.jpg</code> sudah aktif di Checkout. Untuk menyimpan foto QRIS baru dari Admin, jalankan terlebih dahulu bagian{' '}
            <strong className="font-mono">store_settings</strong> di <code className="font-mono">supabase/schema.sql</code> lewat SQL Editor Supabase.
          </span>
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Pratinjau Foto QRIS */}
        <div className="md:col-span-5 flex flex-col items-center gap-2.5">
          <div className="w-full max-w-[260px] rounded-[16px] bg-white border border-[var(--line)] p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeImageSrc}
              alt={`Pratinjau QRIS ${merchantName}`}
              className="w-full h-auto rounded-[10px] block object-contain"
            />
          </div>
          <p className="text-[11px] text-[var(--mute)] text-center">
            {selectedFile ? `Foto baru dipilih: ${selectedFile.name}` : 'Pratinjau QRIS aktif saat ini'}
          </p>
        </div>

        {/* Form Ganti Foto & Info Merchant */}
        <div className="md:col-span-7 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[var(--ink)]">Foto QRIS (PNG / JPG / WebP)</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-full bg-[#141414] text-white text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90"
              >
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
                <span>{selectedFile ? 'Pilih Foto Lain' : 'Ganti Foto QRIS'}</span>
              </button>

              {settings.source === 'supabase' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleResetDefault}
                  className="min-h-[44px] px-4 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 disabled:opacity-45"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kembalikan QRIS Bawaan</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="qris-merchant" className="text-xs font-semibold text-[var(--ink)]">
              Nama Merchant QRIS
            </label>
            <input
              id="qris-merchant"
              type="text"
              maxLength={100}
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder="Contoh: FLEURASHA, FLOWER AND GIF"
              className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[var(--paper)] border border-[var(--line)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:border-[#141414]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="qris-nmid" className="text-xs font-semibold text-[var(--ink)]">
              NMID (Opsional)
            </label>
            <input
              id="qris-nmid"
              type="text"
              maxLength={60}
              value={nmid}
              onChange={(e) => setNmid(e.target.value)}
              placeholder="Contoh: ID1025450134776"
              className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[var(--paper)] border border-[var(--line)] text-sm font-mono text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:border-[#141414]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-[#141414] bg-[#F3DCDC] border border-[#141414]/20 rounded-[12px] px-3.5 py-2.5 leading-relaxed"
            >
              {error}
            </p>
          )}

          {notice && (
            <p
              role="status"
              className="flex items-start gap-2 text-xs font-medium text-[#141414] bg-[#DCEEE5] border border-[#141414]/15 rounded-[12px] px-3.5 py-2.5 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#1B4B36]" aria-hidden="true" />
              <span>{notice}</span>
            </p>
          )}

          <div className="pt-1">
            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan QRIS'}
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
