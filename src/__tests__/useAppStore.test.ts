import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_FORM_FIELDS, useAppStore, type UploadedFileItem } from '@/store/useAppStore';

function makeMockFile(id: string, pages = 2): UploadedFileItem {
  return {
    id,
    name: `${id}.pdf`,
    size: 1024,
    type: 'application/pdf',
    ext: 'pdf',
    bytes: new Uint8Array([1, 2, 3]),
    pageCount: pages,
    extractedText: 'Sample text',
    pagesMeta: Array.from({ length: pages }, (_, i) => ({
      num: i + 1,
      rotation: 0,
      deleted: false,
    })),
  };
}

describe('useAppStore', () => {
  beforeEach(() => {
    useAppStore.setState({
      theme: 'light',
      searchQuery: '',
      selectedCategory: 'all',
      files: [],
      lastOutput: null,
      signatureDataUrl: null,
      visualEdits: {},
      formFields: DEFAULT_FORM_FIELDS,
    });
  });

  it('toggles theme between light and dark', () => {
    expect(useAppStore.getState().theme).toBe('light');
    useAppStore.getState().toggleTheme();
    expect(useAppStore.getState().theme).toBe('dark');
    useAppStore.getState().toggleTheme();
    expect(useAppStore.getState().theme).toBe('light');
  });

  it('reorders, removes, and clears uploaded files', () => {
    const f1 = makeMockFile('first');
    const f2 = makeMockFile('second');
    useAppStore.getState().setFiles([f1, f2]);

    useAppStore.getState().moveFile(0, 1);
    expect(useAppStore.getState().files.map((f) => f.id)).toEqual(['second', 'first']);

    useAppStore.getState().removeFile(0);
    expect(useAppStore.getState().files.map((f) => f.id)).toEqual(['first']);

    useAppStore.getState().clearFiles();
    expect(useAppStore.getState().files).toHaveLength(0);
  });

  it('manipulates per-page metadata (rotate, move, blank page, delete)', () => {
    useAppStore.getState().setFiles([makeMockFile('doc', 2)]);

    useAppStore.getState().rotatePageMeta(0, 0, 90);
    expect(useAppStore.getState().files[0].pagesMeta[0].rotation).toBe(90);

    useAppStore.getState().rotateAllPages(90);
    expect(useAppStore.getState().files[0].pagesMeta.map((p) => p.rotation)).toEqual([180, 90]);

    useAppStore.getState().addBlankPage(0);
    expect(useAppStore.getState().files[0].pageCount).toBe(3);
    expect(useAppStore.getState().files[0].pagesMeta[2].isBlank).toBe(true);

    useAppStore.getState().deletePageMeta(0, 1);
    expect(useAppStore.getState().files[0].pageCount).toBe(2);
  });

  it('tracks custom form fields and visual edits', () => {
    const startCount = useAppStore.getState().formFields.length;
    useAppStore.getState().addFormField('text');
    expect(useAppStore.getState().formFields).toHaveLength(startCount + 1);

    useAppStore.getState().updateFormFieldValue(0, 'Updated Name');
    expect(useAppStore.getState().formFields[0].value).toBe('Updated Name');

    useAppStore.getState().setVisualEditsForFile('doc1', { 1: [{ id: 'a1', type: 'text', text: 'Hi' }] });
    expect(useAppStore.getState().visualEdits.doc1[1]).toHaveLength(1);
  });
});
