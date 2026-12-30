'use client';

import { useAppStore } from '@/store/useAppStore';

let monitorInstalled = false;

export function estimateBodyBytes(body: BodyInit | null | undefined): number {
  if (!body) return 0;
  if (typeof body === 'string') return new TextEncoder().encode(body).length;
  if (body instanceof Blob) return body.size;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  if (body instanceof URLSearchParams) return new TextEncoder().encode(body.toString()).length;
  if (body instanceof FormData) {
    let total = 0;
    body.forEach((v) => {
      total += typeof v === 'string' ? new TextEncoder().encode(v).length : v.size;
    });
    return total;
  }
  return 0;
}

function classifyUrl(
  urlStr: string,
  method = 'GET',
): { isLocal: boolean; isUpdateCheck: boolean; pathname: string } {
  const resolved = new URL(urlStr, window.location.href);
  const isLocal =
    resolved.origin === window.location.origin ||
    resolved.protocol === 'blob:' ||
    resolved.protocol === 'data:';
  const isUpdateCheck =
    !isLocal &&
    method.toUpperCase() === 'GET' &&
    ((resolved.hostname === 'github.com' &&
      resolved.pathname.startsWith('/ArjunDineshMenon/PDFMaxx/releases/')) ||
      (resolved.hostname === 'api.github.com' &&
        resolved.pathname.startsWith('/repos/ArjunDineshMenon/PDFMaxx/releases')));
  return { isLocal, isUpdateCheck, pathname: resolved.pathname };
}

export function installNetworkMonitor() {
  if (monitorInstalled || typeof window === 'undefined') return;
  monitorInstalled = true;

  const origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = init?.method || (input instanceof Request ? input.method : 'GET');
      const { isLocal, isUpdateCheck, pathname } = classifyUrl(urlStr, method);
      let uploadedBytes = 0;
      if (!isLocal && !isUpdateCheck) {
        uploadedBytes = estimateBodyBytes(init?.body);
        if (uploadedBytes === 0 && input instanceof Request) {
          const contentLen = Number(input.headers.get('content-length') || 0);
          if (Number.isFinite(contentLen) && contentLen > 0) uploadedBytes = contentLen;
        }
      }
      useAppStore.getState().recordNetworkEvent({ isLocal, isUpdateCheck, uploadedBytes, url: pathname });
    } catch {
      // Never block fetch due to telemetry accounting
    }
    return origFetch(input, init);
  };

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => {
      try {
        const urlStr = typeof url === 'string' ? url : url.href;
        const { isLocal, pathname } = classifyUrl(urlStr, 'POST');
        const uploadedBytes = isLocal ? 0 : estimateBodyBytes(data);
        useAppStore.getState().recordNetworkEvent({ isLocal, isUpdateCheck: false, uploadedBytes, url: pathname });
      } catch {
        // Ignore telemetry error
      }
      return origBeacon(url, data);
    };
  }
}
