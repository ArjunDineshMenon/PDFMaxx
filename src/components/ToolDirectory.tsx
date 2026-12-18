'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FeaturedCarousel } from '@/components/FeaturedCarousel';
import { getRecommendedTools, matchesToolQuery } from '@/lib/featured-slides';
import { navigateApp } from '@/lib/native-bridge';
import { formatBytes, inspectUploadedFile } from '@/lib/pdf-engine';
import {
  getDefaultTopToolsSnapshot,
  getQuickActionMeta,
  getTopUsedToolsSnapshot,
  subscribeToolUsage,
} from '@/lib/tool-usage';
import { CATEGORIES, CATEGORY_SUMMARIES, TOOL_MATERIAL_ICONS, TOOLS, type ToolDefinition } from '@/lib/tools-config';
import { useAppStore } from '@/store/useAppStore';

function gridClassForCount(count: number): string {
  if (count === 1) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  if (count === 2) return 'grid-cols-2';
  if (count === 3) return 'grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-2 lg:grid-cols-4';
}

function isCompatibleWithFile(tool: ToolDefinition, filename: string): boolean {
  if (!filename || tool.accept === '*/*') return true;
  const dot = filename.lastIndexOf('.');
  if (dot === -1) return true;
  const ext = filename.slice(dot).toLowerCase();
  return tool.accept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .includes(ext);
}

export function ToolDirectory() {
  const router = useRouter();
  const topUsedTools = useSyncExternalStore(
    subscribeToolUsage,
    getTopUsedToolsSnapshot,
    getDefaultTopToolsSnapshot,
  );
  const searchQuery = useAppStore((s) => s.searchQuery);
  const selectedCategory = useAppStore((s) => s.selectedCategory);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setSelectedCategory = useAppStore((s) => s.setSelectedCategory);
  const setFiles = useAppStore((s) => s.setFiles);
  const showToast = useAppStore((s) => s.showToast);

  const [droppedRawFile, setDroppedRawFile] = useState<File | null>(null);

  const trimmedQuery = searchQuery.trim();
  const isSearching = trimmedQuery.length > 0;

  // Global drag-and-drop on home directory
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      const f = e.dataTransfer?.files?.[0];
      if (!f) return;
      e.preventDefault();
      setDroppedRawFile(f);
    };
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('drop', onDrop);
    return () => {
      document.removeEventListener('dragover', onDragOver);
      document.removeEventListener('drop', onDrop);
    };
  }, []);

  const recommendedTools = useMemo(() => {
    if (!isSearching) return [];
    return getRecommendedTools(trimmedQuery, 4);
  }, [isSearching, trimmedQuery]);

  const compatibleTools = useMemo(() => {
    if (!droppedRawFile) return [];
    return TOOLS.filter((t) => isCompatibleWithFile(t, droppedRawFile.name)).slice(0, 8);
  }, [droppedRawFile]);

  const filteredTools = useMemo(() => {
    return TOOLS.filter((t) => {
      const matchesCat = selectedCategory === 'all' || t.category === selectedCategory;
      if (!matchesCat) return false;
      if (droppedRawFile && !isCompatibleWithFile(t, droppedRawFile.name)) return false;
      return matchesToolQuery(t, trimmedQuery);
    });
  }, [trimmedQuery, selectedCategory, droppedRawFile]);

  const categoryGroups = useMemo(() => {
    const cats = CATEGORIES.filter((c) => c.id !== 'all');
    return cats
      .map((c) => ({
        id: c.id,
        label: c.label,
        copy: CATEGORY_SUMMARIES[c.id] || '',
        tools: filteredTools.filter((t) => t.category === c.id),
      }))
      .filter((g) => g.tools.length > 0);
  }, [filteredTools]);

  const handleOpenToolWithDroppedFile = async (toolId: string) => {
    if (!droppedRawFile) {
      navigateApp(`/tools/${toolId}`, router);
      return;
    }
    try {
      const inspected = await inspectUploadedFile(droppedRawFile);
      setFiles([inspected]);
      navigateApp(`/tools/${toolId}`, router);
    } catch (err) {
      showToast(`Could not load file: ${(err as Error).message}`, '#C8141C');
      navigateApp(`/tools/${toolId}`, router);
    }
  };

  return (
    <section className="space-y-8 sm:space-y-12">
      {/* 1. Hero: Spotlight Carousel + 6 Quick Actions (hidden while typing in header search) */}
      {!isSearching ? (
        <div className="space-y-4 sm:space-y-6">
          <FeaturedCarousel />

          {/* Top 6 Most-Used Features */}
          <div aria-label="Top 6 most used features" className="grid grid-cols-3 md:grid-cols-6 gap-2 sm:gap-4">
            {topUsedTools.map((tool) => {
              const { label, icon } = getQuickActionMeta(tool);
              return (
                <Link
                  key={tool.id}
                  href={`/tools/${tool.id}`}
                  title={tool.title}
                  className="quick-action-btn group flex items-center justify-center gap-1.5 sm:gap-2 py-3 px-2 sm:px-3 rounded-xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-brand-red dark:hover:border-dark-primary-accent min-w-0"
                >
                  <span
                    className="qa-icon material-symbols-outlined text-[18px] sm:text-[20px] text-light-on-surface dark:text-dark-on-surface group-hover:text-brand-red dark:group-hover:text-dark-primary-accent shrink-0"
                    aria-hidden="true"
                  >
                    {icon}
                  </span>
                  <span className="font-label text-xs sm:text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                    {label}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="text-center">
            <a
              href="#all-tools"
              className="inline-flex items-center gap-1 font-label text-xs sm:text-sm font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-brand-red dark:hover:text-dark-primary-accent rounded-sm px-2 py-1"
            >
              <span>All {TOOLS.length} tools</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_downward</span>
            </a>
          </div>
        </div>
      ) : (
        /* Search Recommendations Strip */
        <div
          aria-label="Recommended tools for your search"
          className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-brand-red dark:text-dark-primary-accent" aria-hidden="true">
                auto_awesome
              </span>
              <h2 className="font-headline text-sm sm:text-base font-bold text-light-on-surface dark:text-dark-on-surface">
                Recommended for &ldquo;{trimmedQuery}&rdquo;
              </h2>
            </div>
            <span className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Click to open immediately
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recommendedTools.map(({ tool, reason }) => (
              <Link
                key={tool.id}
                href={`/tools/${tool.id}`}
                className="tool-card-interactive group flex items-center gap-3 p-3 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-brand-red dark:hover:border-dark-primary-accent"
              >
                <span className="w-9 h-9 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface group-hover:bg-brand-red group-hover:text-pure-white flex items-center justify-center shrink-0 transition-colors">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {TOOL_MATERIAL_ICONS[tool.id] || 'description'}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-semibold text-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {tool.title}
                    </span>
                    <span className="material-symbols-outlined text-[16px] text-brand-red dark:text-dark-primary-accent shrink-0" aria-hidden="true">
                      arrow_forward
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-brand-red dark:text-dark-primary-accent truncate">
                    {reason}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 2. Dropped File Quick Chooser ("What do you want to do with this?") */}
      {droppedRawFile && (
        <section
          aria-label="Choose a tool for your dropped file"
          className="p-4 sm:p-6 rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border-2 border-brand-red space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-brand-red text-pure-white font-mono text-xs font-semibold">
                  0 B uploaded
                </span>
                <span className="font-mono text-xs text-light-on-surface dark:text-dark-on-surface font-semibold">
                  {droppedRawFile.name} ({formatBytes(droppedRawFile.size)})
                </span>
              </div>
              <h2 className="font-headline text-xl sm:text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
                What do you want to do with this?
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setDroppedRawFile(null)}
              aria-label="Clear dropped file"
              className="pressable p-1.5 rounded text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {compatibleTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleOpenToolWithDroppedFile(tool.id)}
                className="pressable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-brand-red text-light-on-surface dark:text-dark-on-surface font-label text-xs sm:text-sm font-semibold"
              >
                <span className="material-symbols-outlined text-[18px] text-brand-red dark:text-dark-primary-accent" aria-hidden="true">
                  {TOOL_MATERIAL_ICONS[tool.id] || 'description'}
                </span>
                <span>{tool.title}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. All 33 Tools Grouped by Category */}
      <section id="all-tools" aria-labelledby="allToolsHeading" className="space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-light-outline-variant dark:border-dark-outline-variant pb-4">
          <div>
            <h2
              id="allToolsHeading"
              className="font-headline text-2xl sm:text-3xl font-bold text-light-on-surface dark:text-dark-on-surface"
            >
              {droppedRawFile
                ? `Compatible tools for ${droppedRawFile.name}`
                : isSearching
                  ? 'Search results'
                  : `All ${TOOLS.length} tools`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-brand-red text-pure-white'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {cat.id === 'all' ? 'All' : cat.id}
                </button>
              );
            })}
            <span className="ml-2 font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}
            </span>
          </div>
        </div>

        {filteredTools.length === 0 ? (
          <div className="py-12 px-6 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant text-center space-y-4">
            <p className="font-title text-lg font-bold text-light-on-surface dark:text-dark-on-surface">
              No matching tools
            </p>
            <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Clear your search or dropped file filter to view all {TOOLS.length} tools.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setDroppedRawFile(null);
              }}
              className="pressable inline-flex items-center px-4 py-2 rounded-lg bg-brand-red text-pure-white font-label text-sm font-semibold"
            >
              Show all tools
            </button>
          </div>
        ) : (
          <div className="space-y-8 sm:space-y-10">
            {categoryGroups.map((group) => (
              <section key={group.id} className="space-y-3 sm:space-y-4">
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <span className="w-1 h-5 sm:h-6 mt-0.5 rounded-full bg-brand-red shrink-0" aria-hidden="true" />
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-headline text-lg sm:text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
                        {group.id}
                      </h3>
                      <span className="font-mono text-xs text-brand-red dark:text-dark-primary-accent font-semibold">
                        {group.tools.length}
                      </span>
                    </div>
                    <p className="font-body text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {group.copy}
                    </p>
                  </div>
                </div>

                <div className={`grid ${gridClassForCount(group.tools.length)} gap-2.5 sm:gap-4 items-stretch`}>
                  {group.tools.map((tool) => {
                    const matIcon = TOOL_MATERIAL_ICONS[tool.id] || 'description';
                    return (
                      <Link
                        key={tool.id}
                        href={`/tools/${tool.id}`}
                        onClick={(e) => {
                          if (droppedRawFile) {
                            e.preventDefault();
                            handleOpenToolWithDroppedFile(tool.id);
                          }
                        }}
                        className="tool-card-interactive group relative flex flex-col justify-between p-3.5 sm:p-4 rounded-xl bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-brand-red dark:hover:border-dark-primary-accent focus-visible:outline-none focus-visible:border-brand-red focus-visible:ring-2 focus-visible:ring-brand-red min-h-[84px] sm:min-h-[96px]"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface group-hover:bg-brand-red group-hover:text-pure-white group-focus-visible:bg-brand-red group-focus-visible:text-pure-white flex items-center justify-center shrink-0 transition-colors duration-150">
                            <span className="material-symbols-outlined text-[18px] sm:text-[20px]" aria-hidden="true">
                              {matIcon}
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <h4 className="font-body text-sm sm:text-base font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                              {tool.title}
                            </h4>
                            {tool.isNew && (
                              <span
                                className="w-2 h-2 rounded-full bg-brand-red shrink-0"
                                title="New tool"
                                aria-label="New"
                              />
                            )}
                          </div>
                          <span
                            className="material-symbols-outlined text-[16px] text-brand-red dark:text-dark-primary-accent opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-[transform,opacity] duration-150 shrink-0 hidden sm:inline-block"
                            aria-hidden="true"
                          >
                            arrow_forward
                          </span>
                        </div>

                        <div className="tool-desc-wrap mt-2 opacity-0 max-h-0 overflow-hidden group-hover:opacity-100 group-hover:max-h-24 group-focus-visible:opacity-100 group-focus-visible:max-h-24 transition-opacity duration-150">
                          <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                            {tool.desc}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
