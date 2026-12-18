import { describe, expect, it, vi } from 'vitest';
import { estimateBodyBytes } from '@/lib/network-monitor';
import { useAppStore } from '@/store/useAppStore';

describe('network-monitor & local data hygiene', () => {
  it('estimates uploaded body byte sizes accurately', () => {
    expect(estimateBodyBytes(undefined)).toBe(0);
    expect(estimateBodyBytes('hello')).toBe(5);
    expect(estimateBodyBytes('héllo')).toBe(6);
    expect(estimateBodyBytes(new Uint8Array([1, 2, 3, 4]))).toBe(4);
    expect(estimateBodyBytes(new Blob(['abcdef']))).toBe(6);
    expect(estimateBodyBytes(new URLSearchParams({ q: 'pdf' }))).toBe(5);
  });

  it('tracks local vs external network events and wipes all local state safely', async () => {
    useAppStore.setState({
      networkStats: {
        bytesUploaded: 0,
        externalRequests: 0,
        localRequests: 0,
        filesProcessedLocally: 0,
        updateCheckRequests: 0,
      },
      lastOutput: {
        blobUrl: 'blob:http://localhost/fake-123',
        bytes: new Uint8Array([1, 2, 3]),
        filename: 'out.pdf',
        ext: 'pdf',
        mime: 'application/pdf',
        summary: 'ok',
        richText: '',
        dataUrl: null,
        imageBadge: '',
        isBatch: false,
        fileCount: 1,
      },
      signatureDataUrl: 'data:image/png;base64,abc',
      visualEdits: { f1: { 1: [{ type: 'text' }] } },
      vaultEntries: [
        {
          id: 'v1',
          toolId: 'merge-pdf',
          toolTitle: 'Merge PDF',
          filename: 'merged.pdf',
          mime: 'application/pdf',
          ext: 'pdf',
          size: 3,
          summary: 'Merged',
          createdAt: Date.now(),
        },
      ],
    });

    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const s = useAppStore.getState();
    s.recordNetworkEvent({ isLocal: true, uploadedBytes: 0, url: '/workers/pdf.worker.min.mjs' });
    s.recordNetworkEvent({ isLocal: false, isUpdateCheck: true, uploadedBytes: 0, url: '/releases/latest/download/version.json' });
    s.recordNetworkEvent({ isLocal: false, uploadedBytes: 256, url: '/api/external' });
    s.incrementFilesProcessedLocally(2);

    const afterTelemetry = useAppStore.getState().networkStats;
    expect(afterTelemetry.localRequests).toBe(1);
    expect(afterTelemetry.updateCheckRequests).toBe(1);
    expect(afterTelemetry.externalRequests).toBe(1);
    expect(afterTelemetry.bytesUploaded).toBe(256);
    expect(afterTelemetry.filesProcessedLocally).toBe(2);

    await useAppStore.getState().wipeAllLocalData();

    const wiped = useAppStore.getState();
    expect(revokeSpy).toHaveBeenCalledWith('blob:http://localhost/fake-123');
    expect(wiped.files).toEqual([]);
    expect(wiped.lastOutput).toBeNull();
    expect(wiped.signatureDataUrl).toBeNull();
    expect(wiped.visualEdits).toEqual({});
    expect(wiped.vaultEntries).toEqual([]);

    revokeSpy.mockRestore();
  });
});
