'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { business } from './business';
import { getProduct, formatPrice } from './catalogue';

export interface EnquiryItem { id: string; qty: number }

interface EnquiryState {
  items: EnquiryItem[];
  count: number;
  add(id: string, qty?: number): void;
  setQty(id: string, qty: number): void;
  remove(id: string): void;
  clear(): void;
}

const Ctx = createContext<EnquiryState | null>(null);
const KEY = 'mfh-enquiry-v1';

export function EnquiryProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<EnquiryItem[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as EnquiryItem[];
        if (Array.isArray(parsed)) setItems(parsed.filter((i) => getProduct(i.id) && i.qty > 0));
      }
    } catch { /* storage unavailable: basket simply starts empty */ }
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* ignore */ }
  }, [items]);

  const add = useCallback((id: string, qty = 1) => {
    setItems((cur) => (cur.some((i) => i.id === id) ? cur.map((i) => (i.id === id ? { ...i, qty: Math.min(99, i.qty + qty) } : i)) : [...cur, { id, qty }]));
  }, []);
  const setQty = useCallback((id: string, qty: number) => {
    setItems((cur) => (qty <= 0 ? cur.filter((i) => i.id !== id) : cur.map((i) => (i.id === id ? { ...i, qty: Math.min(99, qty) } : i))));
  }, []);
  const remove = useCallback((id: string) => setItems((cur) => cur.filter((i) => i.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<EnquiryState>(
    () => ({ items, count: items.reduce((n, i) => n + i.qty, 0), add, setQty, remove, clear }),
    [items, add, setQty, remove, clear],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useEnquiry(): EnquiryState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useEnquiry must be used inside <EnquiryProvider>');
  return v;
}

/* ----------------------------- WhatsApp ----------------------------- */

/** Builds a wa.me link. Without a configured number it opens WhatsApp's own contact picker. */
export function whatsappLink(message: string): string {
  const text = encodeURIComponent(message);
  return business.whatsappNumber ? `https://wa.me/${business.whatsappNumber}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function enquiryMessage(items: EnquiryItem[], note?: string): string {
  const lines = [`Hello ${business.name}! I'd like to enquire about:`, ''];
  for (const it of items) {
    const p = getProduct(it.id);
    if (!p) continue;
    lines.push(`• ${it.qty} × ${p.name}${p.price != null ? ` (${formatPrice(p)})` : ''}`);
  }
  lines.push('', 'Could you confirm price and availability?');
  if (note && note.trim()) lines.push('', `Note: ${note.trim()}`);
  return lines.join('\n');
}

export function productMessage(id: string): string {
  const p = getProduct(id);
  return `Hello ${business.name}! I'm interested in ${p ? p.name : 'your fish'}. Is it available, and what is the price?`;
}

export const greetingMessage = `Hello ${business.name}! I'm looking for the right fish for my aquarium. Can you help me choose?`;
