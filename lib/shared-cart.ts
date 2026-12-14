export interface SharedCartEntry {
  p: string; // product id
  q: number; // quantity
  o?: string; // offer id
}

export function encodeSharedCart(entries: SharedCartEntry[]): string {
  const json = JSON.stringify(entries);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return b64;
}

export function decodeSharedCart(token: string): SharedCartEntry[] | null {
  try {
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const data = JSON.parse(json);
    if (!Array.isArray(data)) return null;
    const out: SharedCartEntry[] = [];
    for (const it of data) {
      if (!it || typeof it !== 'object') continue;
      const o = typeof (it as any).o === 'string' && (it as any).o ? String((it as any).o) : undefined;
      const p = typeof (it as any).p === 'string' ? String((it as any).p) : '';
      const q = Math.max(1, Math.min(99, Math.floor(Number((it as any).q) || 0)));
      if (!q) continue;
      if (o) out.push({ p: p || `offer_${o}`, q, o });
      else if (p) out.push({ p, q });
    }
    return out.length ? out.slice(0, 50) : null;
  } catch {
    return null;
  }
}
