import type { Product } from '@/types/product';
import { mockProducts } from '@/lib/data';

export const formatPrice = (price: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);

export function getProduct(productId: string): Product | undefined {
  return mockProducts.find((p) => p.id === productId);
}

/** Harga satuan berdasarkan tier jumlah pesanan produk. */
export function getUnitPrice(product: Product, quantity: number): number {
  const tier = product.pricingTiers.find(
    (t) => quantity >= t.minQty && (t.maxQty === null || quantity <= t.maxQty)
  );
  return tier ? tier.pricePerUnit : product.startingPrice;
}

/** Info tier berikutnya yang lebih murah, untuk dorongan "beli X lagi lebih hemat". */
export function getNextTier(product: Product, quantity: number) {
  const next = product.pricingTiers.find((t) => t.minQty > quantity);
  if (!next) return null;
  return { minQty: next.minQty, pricePerUnit: next.pricePerUnit };
}
