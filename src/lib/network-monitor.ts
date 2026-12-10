'use client';

import { useAppStore } from '@/store/useAppStore';

let monitorInstalled = false;

function estimateBodyBytes(body: BodyInit | null | undefined): number {
  if (!body) return 0;
  if (typeof body === 'string') return new TextEncoder().encode(body).length;
  if (body instanceof Blob) return body.size;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  if (body instanceof URLSearchParams) return new TextEncoder().encode(body.toString()).length;
  if (body instanceof FormData) {
    let total = 0;
    body.forEach((v) => {
      total += typeof v === 'string' ? v.length : v.size;
    });
    return total;
  }
  return 0;
}

export function installNetworkMonitor() {
  if (monitorInstalled || typeof window === 'undefined') return;
  monitorInstalled = true;

  const origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const resolved = new URL(urlStr, window.location.href);
      const isLocal =
        resolved.origin === window.location.origin ||
        resolved.protocol === 'blob:' ||
        resolved.protocol === 'data:';
      const uploadedBytes = isLocal ? 0 : estimateBodyBytes(init?.body);
      useAppStore.getState().recordNetworkEvent({ isLocal, uploadedBytes, url: resolved.pathname });
    } catch {
      // Never block fetch due to telemetry accounting
    }
    return origFetch(input, init);
  };
}
