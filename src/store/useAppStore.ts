'use client';

import { create } from 'zustand';
import { clearSavedRecipes } from '@/lib/recipes';
import { clearVault, type VaultEntryMeta } from '@/lib/vault';

export interface PageMeta {
  num: number;
  rotation: number;
  deleted: boolean;
  isBlank?: boolean;
  thumbDataUrl?: string | null;
}

export interface PageExtractedLine {
  y?: number;
  text: string;
  cols?: string[];
  fontSize?: number;
  isHeading?: boolean;
}

export interface PageExtractedData {
  pageNum?: number;
  pageNumber?: number;
  width?: number;
  height?: number;
  lines: PageExtractedLine[];
  plainText: string;
  items?: unknown[];
  rawItems?: unknown[];
  tableRows?: unknown[][];
  embeddedImages?: Array<{ name: string; bytes: Uint8Array; isPng: boolean }>;
  thumbDataUrl?: string | null;
}

export interface UploadedFileItem {
  id: string;
  name: string;
  size: number;
  type: string;
  ext: string;
  bytes: Uint8Array;
  pageCount: number;
  extractedText: string;
  pagesData?: PageExtractedData[];
  tables?: string[][][];
  pagesMeta: PageMeta[];
  imageUrl?: string | null;
}

export interface FormFieldItem {
  id: string;
  type: 'text' | 'checkbox' | 'select';
  name: string;
  label: string;
  value: string | boolean;
  options?: string[];
}

export interface OutputResult {
  blobUrl: string;
  bytes: Uint8Array;
  filename: string;
  ext: string;
  mime: string;
  summary: string;
  richText: string;
  dataUrl: string | null;
  imageBadge: string;
  isBatch: boolean;
  fileCount: number;
}

export interface ToastState {
  visible: boolean;
  message: string;
  color: string;
}

export interface ViewerModalRequest {
  isOpen: boolean;
  file: UploadedFileItem | null;
  page?: number;
  mode?: 'render' | 'text' | 'hex' | 'meta';
}

export interface EditorModalRequest {
  isOpen: boolean;
  file: UploadedFileItem | null;
  page: number;
}

export interface NetworkStats {
  bytesUploaded: number;
  externalRequests: number;
  localRequests: number;
  filesProcessedLocally: number;
  updateCheckRequests: number;
}

export interface AvailableAppUpdate {
  source: 'tauri' | 'manifest';
  currentVersion: string;
  latestVersion: string;
  notes: string;
  releasedAt?: string;
  windowsUrl?: string;
  androidUrl?: string;
  tauriUpdate?: unknown;
}

interface AppStoreState {
  theme: 'light' | 'dark';
  searchQuery: string;
  selectedCategory: string;
  files: UploadedFileItem[];
  lastOutput: OutputResult | null;
  signatureDataUrl: string | null;
  visualEdits: Record<string, Record<number, unknown[]>>;
  formFields: FormFieldItem[];
  toast: ToastState;
  viewerModal: ViewerModalRequest;
  editorModal: EditorModalRequest;
  networkStats: NetworkStats;
  vaultEntries: VaultEntryMeta[];
  vaultOpen: boolean;
  availableUpdate: AvailableAppUpdate | null;
  updateModalOpen: boolean;

  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setSearchQuery: (q: string) => void;
  setSelectedCategory: (cat: string) => void;
  setFiles: (files: UploadedFileItem[]) => void;
  addFiles: (newFiles: UploadedFileItem[]) => void;
  clearFiles: () => void;
  moveFile: (index: number, direction: -1 | 1) => void;
  removeFile: (index: number) => void;
  updateFileBytes: (fileId: string, bytes: Uint8Array, newName?: string) => void;
  movePageMeta: (fileIndex: number, pageIndex: number, direction: -1 | 1) => void;
  rotatePageMeta: (fileIndex: number, pageIndex: number, degrees?: number) => void;
  rotateAllPages: (degrees: number) => void;
  deletePageMeta: (fileIndex: number, pageIndex: number) => void;
  addBlankPage: (fileIndex?: number) => void;
  setFormFields: (fields: FormFieldItem[]) => void;
  updateFormFieldValue: (index: number, value: string | boolean) => void;
  addFormField: (type: 'text' | 'checkbox') => void;
  setSignatureDataUrl: (dataUrl: string | null) => void;
  setVisualEditsForFile: (fileId: string, pages: Record<number, unknown[]>) => void;
  setLastOutput: (output: OutputResult | null) => void;
  showToast: (message: string, color?: string) => void;
  hideToast: () => void;
  openViewer: (file: UploadedFileItem, opts?: { page?: number; mode?: 'render' | 'text' | 'hex' | 'meta' }) => void;
  closeViewer: () => void;
  openEditor: (file: UploadedFileItem, page?: number) => void;
  closeEditor: () => void;
  recordNetworkEvent: (evt: { isLocal: boolean; uploadedBytes: number; url?: string; isUpdateCheck?: boolean }) => void;
  incrementFilesProcessedLocally: (count?: number) => void;
  setVaultEntries: (entries: VaultEntryMeta[]) => void;
  setVaultOpen: (open: boolean) => void;
  setAvailableUpdate: (update: AvailableAppUpdate | null) => void;
  setUpdateModalOpen: (open: boolean) => void;
  wipeAllLocalData: () => Promise<void>;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const DEFAULT_FORM_FIELDS: FormFieldItem[] = [
  { id: 'f1', type: 'text', name: 'Full_Name', label: 'Full Name', value: 'Aarav Krishnan' },
  { id: 'f2', type: 'text', name: 'Department', label: 'Department / Role', value: 'Product Engineering' },
  { id: 'f3', type: 'checkbox', name: 'NDA_Approved', label: 'Confirm Compliance & NDA', value: true },
  {
    id: 'f4',
    type: 'select',
    name: 'Priority_Tier',
    label: 'Approval Priority Tier',
    value: 'Tier 1 - Immediate',
    options: ['Tier 1 - Immediate', 'Tier 2 - Standard', 'Tier 3 - Archival'],
  },
];

export const useAppStore = create<AppStoreState>((set, get) => ({
  theme: 'light',
  searchQuery: '',
  selectedCategory: 'all',
  files: [],
  lastOutput: null,
  signatureDataUrl: null,
  visualEdits: {},
  formFields: DEFAULT_FORM_FIELDS,
  toast: { visible: false, message: '', color: '#10B981' },
  viewerModal: { isOpen: false, file: null, page: 1, mode: 'render' },
  editorModal: { isOpen: false, file: null, page: 1 },
  networkStats: { bytesUploaded: 0, externalRequests: 0, localRequests: 0, filesProcessedLocally: 0, updateCheckRequests: 0 },
  vaultEntries: [],
  vaultOpen: false,
  availableUpdate: null,
  updateModalOpen: false,

  setTheme: (theme) => set({ theme }),
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    set({ theme: next });
    get().showToast(`Switched to ${next === 'dark' ? 'Dark' : 'White'} Mode`, '#6366F1');
  },
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  setFiles: (files) => set({ files }),
  addFiles: (newFiles) => set((s) => ({ files: [...s.files, ...newFiles] })),
  clearFiles: () => set({ files: [], lastOutput: null }),

  moveFile: (index, direction) =>
    set((s) => {
      const target = index + direction;
      if (target < 0 || target >= s.files.length) return s;
      const next = [...s.files];
      [next[index], next[target]] = [next[target], next[index]];
      return { files: next };
    }),

  removeFile: (index) =>
    set((s) => ({
      files: s.files.filter((_, i) => i !== index),
    })),

  updateFileBytes: (fileId, bytes, newName) =>
    set((s) => ({
      files: s.files.map((f) =>
        f.id === fileId
          ? {
              ...f,
              bytes,
              size: bytes.length,
              name: newName ?? f.name,
            }
          : f
      ),
    })),

  movePageMeta: (fileIndex, pageIndex, direction) =>
    set((s) => {
      const files = [...s.files];
      const f = files[fileIndex];
      if (!f) return s;
      const target = pageIndex + direction;
      if (target < 0 || target >= f.pagesMeta.length) return s;
      const pagesMeta = [...f.pagesMeta];
      [pagesMeta[pageIndex], pagesMeta[target]] = [pagesMeta[target], pagesMeta[pageIndex]];
      files[fileIndex] = { ...f, pagesMeta };
      return { files };
    }),

  rotatePageMeta: (fileIndex, pageIndex, degrees = 90) =>
    set((s) => {
      const files = [...s.files];
      const f = files[fileIndex];
      if (!f || !f.pagesMeta[pageIndex]) return s;
      const pagesMeta = f.pagesMeta.map((p, idx) =>
        idx === pageIndex ? { ...p, rotation: (p.rotation + degrees) % 360 } : p
      );
      files[fileIndex] = { ...f, pagesMeta };
      return { files };
    }),

  rotateAllPages: (degrees) =>
    set((s) => ({
      files: s.files.map((f) => ({
        ...f,
        pagesMeta: f.pagesMeta.map((p) => ({ ...p, rotation: (p.rotation + degrees) % 360 })),
      })),
    })),

  deletePageMeta: (fileIndex, pageIndex) =>
    set((s) => {
      const files = [...s.files];
      const f = files[fileIndex];
      if (!f || !f.pagesMeta[pageIndex]) return s;
      const pagesMeta = f.pagesMeta.map((p, idx) =>
        idx === pageIndex ? { ...p, deleted: true } : p
      );
      files[fileIndex] = {
        ...f,
        pagesMeta,
        pageCount: pagesMeta.filter((p) => !p.deleted).length,
      };
      return { files };
    }),

  addBlankPage: (fileIndex = 0) =>
    set((s) => {
      const files = [...s.files];
      const f = files[fileIndex];
      if (!f) return s;
      const nextNum = f.pagesMeta.length + 1;
      const pagesMeta = [...f.pagesMeta, { num: nextNum, rotation: 0, deleted: false, isBlank: true }];
      files[fileIndex] = {
        ...f,
        pagesMeta,
        pageCount: pagesMeta.filter((p) => !p.deleted).length,
      };
      return { files };
    }),

  setFormFields: (formFields) => set({ formFields }),
  updateFormFieldValue: (index, value) =>
    set((s) => ({
      formFields: s.formFields.map((fld, idx) => (idx === index ? { ...fld, value } : fld)),
    })),
  addFormField: (type) =>
    set((s) => {
      const n = s.formFields.length + 1;
      const newField: FormFieldItem =
        type === 'checkbox'
          ? { id: `f${n}`, type: 'checkbox', name: `Check_Item_${n}`, label: `Secondary Sign-Off ${n}`, value: true }
          : { id: `f${n}`, type: 'text', name: `Custom_Field_${n}`, label: `Custom Note ${n}`, value: 'Verified Entry' };
      return { formFields: [...s.formFields, newField] };
    }),

  setSignatureDataUrl: (signatureDataUrl) => set({ signatureDataUrl }),

  setVisualEditsForFile: (fileId, pages) =>
    set((s) => ({
      visualEdits: {
        ...s.visualEdits,
        [fileId]: pages,
      },
    })),

  setLastOutput: (next) => {
    const prev = get().lastOutput;
    if (prev?.blobUrl && prev.blobUrl !== next?.blobUrl) {
      try {
        URL.revokeObjectURL(prev.blobUrl);
      } catch {
        // Ignore
      }
    }
    set({ lastOutput: next });
  },

  showToast: (message, color = '#10B981') => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: { visible: true, message, color } });
    toastTimer = setTimeout(() => {
      set((s) => ({ toast: { ...s.toast, visible: false } }));
    }, 3400);
  },

  hideToast: () => set((s) => ({ toast: { ...s.toast, visible: false } })),

  openViewer: (file, opts) =>
    set({
      viewerModal: {
        isOpen: true,
        file,
        page: opts?.page || 1,
        mode: opts?.mode || 'render',
      },
    }),

  closeViewer: () => set((s) => ({ viewerModal: { ...s.viewerModal, isOpen: false } })),

  openEditor: (file, page = 1) =>
    set({
      editorModal: {
        isOpen: true,
        file,
        page,
      },
    }),

  closeEditor: () => set((s) => ({ editorModal: { ...s.editorModal, isOpen: false } })),

  recordNetworkEvent: ({ isLocal, uploadedBytes, isUpdateCheck }) =>
    set((s) => ({
      networkStats: {
        ...s.networkStats,
        bytesUploaded: s.networkStats.bytesUploaded + uploadedBytes,
        externalRequests: s.networkStats.externalRequests + (!isLocal && !isUpdateCheck ? 1 : 0),
        localRequests: s.networkStats.localRequests + (isLocal ? 1 : 0),
        updateCheckRequests: s.networkStats.updateCheckRequests + (isUpdateCheck ? 1 : 0),
      },
    })),

  incrementFilesProcessedLocally: (count = 1) =>
    set((s) => ({
      networkStats: {
        ...s.networkStats,
        filesProcessedLocally: s.networkStats.filesProcessedLocally + count,
      },
    })),

  setVaultEntries: (vaultEntries) => set({ vaultEntries }),
  setVaultOpen: (vaultOpen) => set({ vaultOpen }),
  setAvailableUpdate: (availableUpdate) => set({ availableUpdate }),
  setUpdateModalOpen: (updateModalOpen) => set({ updateModalOpen }),

  wipeAllLocalData: async () => {
    await clearVault();
    clearSavedRecipes();
    const prev = get().lastOutput;
    if (prev?.blobUrl) {
      try {
        URL.revokeObjectURL(prev.blobUrl);
      } catch {
        // Ignore
      }
    }
    set({
      files: [],
      lastOutput: null,
      signatureDataUrl: null,
      visualEdits: {},
      formFields: DEFAULT_FORM_FIELDS,
      vaultEntries: [],
    });
    get().showToast('All local files, edits & vault history wiped!', '#10B981');
  },
}));
