'use client';

import { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { FeaturedCarousel } from '@/components/FeaturedCarousel';
import { getRecommendedTools, matchesToolQuery } from '@/lib/featured-slides';
import { CATEGORIES, TOOLS } from '@/lib/tools-config';
import { useAppStore } from '@/store/useAppStore';

export function ToolDirectory() {
  const searchQuery = useAppStore((s) => s.searchQuery);
  const selectedCategory = useAppStore((s) => s.selectedCategory);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setSelectedCategory = useAppStore((s) => s.setSelectedCategory);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (
        e.key === '/' &&
        document.activeElement !== searchInputRef.current &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag || '')
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const trimmedQuery = searchQuery.trim();
  const isSearching = trimmedQuery.length > 0;

  const recommendedTools = useMemo(() => {
    if (!isSearching) return [];
    return getRecommendedTools(trimmedQuery, 4);
  }, [isSearching, trimmedQuery]);

  const filteredTools = useMemo(() => {
    return TOOLS.filter((t) => {
      const matchesCat = selectedCategory === 'all' || t.category === selectedCategory;
      if (!matchesCat) return false;
      return matchesToolQuery(t, trimmedQuery);
    });
  }, [trimmedQuery, selectedCategory]);

  return (
    <section className="space-y-6">
      {/* 1. Topmost Search Bar */}
      <div className="max-w-3xl mx-auto">
        <div className="relative flex items-center bg-white dark:bg-gray-900 rounded-2xl border-2 border-slate-200 dark:border-gray-700 focus-within:border-rose-500 dark:focus-within:border-rose-500 shadow-lg shadow-slate-200/50 dark:shadow-black/40 transition-all">
          <div className="pl-4 pr-2 text-slate-400 dark:text-slate-500 pointer-events-none">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            ref={searchInputRef}
            id="toolSearchInput"
            type="text"
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search any PDF tool or task (e.g., PDF to Word, PowerPoint, Merge, Compress, Edit...)"
            className="w-full py-3.5 pr-24 bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
          />
          <div className="absolute right-3 flex items-center gap-1.5">
            {isSearching && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-gray-700 transition-colors"
              >
                Clear
              </button>
            )}
            <kbd className="hidden sm:inline-block px-2 py-1 text-[11px] font-mono font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-gray-800 rounded-md border border-slate-200 dark:border-gray-700">
              /
            </kbd>
          </div>
        </div>
      </div>

      {/* 2. Conditional Spotlight Carousel (hidden while searching) OR Live Recommendations */}
      {!isSearching ? (
        <>
          <FeaturedCarousel />

          <div className="text-center max-w-3xl mx-auto space-y-3 pt-1">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-semibold bg-white dark:bg-gray-800/90 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-gray-700 shadow-sm">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
              <span>Every PDF &amp; File Utility You Need — Color-Coded &amp; Instant</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              Every tool you need to work with{' '}
              <span className="bg-gradient-to-r from-rose-600 via-orange-500 to-violet-600 bg-clip-text text-transparent">
                PDFs &amp; Documents
              </span>
            </h1>

            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
              Merge, split, compress, convert, edit, sign, OCR, redact, fill forms, summarize with AI, translate, or
              convert to Markdown.
            </p>
          </div>
        </>
      ) : (
        <div
          aria-label="Recommended tools for your search"
          className="rounded-2xl bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-800 p-4 sm:p-5 shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recommended for &ldquo;{trimmedQuery}&rdquo;
              </h2>
            </div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Click a recommendation to launch immediately
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recommendedTools.map(({ tool, reason }) => (
              <Link
                key={tool.id}
                href={`/tools/${tool.id}`}
                className="group flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-800/50 hover:bg-white dark:hover:bg-gray-800 hover:border-slate-300 dark:hover:border-gray-600 hover:shadow-md transition-all"
              >
                <div
                  className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center transition-transform group-hover:scale-105"
                  style={{
                    backgroundColor: tool.badgeBg,
                    color: tool.color,
                    border: `1px solid ${tool.color}33`,
                  }}
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    dangerouslySetInnerHTML={{ __html: tool.icon }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{tool.title}</span>
                    <svg
                      className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:translate-x-0.5 transition-transform"
                      style={{ color: tool.color }}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                  <p className="text-[11px] font-medium truncate" style={{ color: tool.color }}>
                    {reason}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 3. Category Filter Chips */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                active
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm scale-[1.02]'
                  : 'bg-white dark:bg-gray-800/90 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-gray-700 hover:border-slate-400'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
        <Link
          href="/recipes"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm hover:opacity-95 transition-opacity"
        >
          <span>⚡</span>
          <span>Workflow Recipes Builder</span>
        </Link>
      </div>

      {/* 4. Tool Cards Grid */}
      {filteredTools.length === 0 ? (
        <div className="text-center py-14 px-4 rounded-3xl bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-800 max-w-xl mx-auto space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">No matching tools found</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Try searching for keywords like{' '}
            <span className="font-semibold">
              compress, image, merge, split, word, powerpoint, sign, watermark, ocr, crop, forms, summarize, translate
            </span>
            , or <span className="font-semibold">markdown</span>, or pick one of the popular tools above.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors"
          >
            Show All {TOOLS.length} Tools
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {filteredTools.map((tool) => (
            <Link
              key={tool.id}
              href={`/tools/${tool.id}`}
              style={
                {
                  '--card-color': tool.color,
                  '--card-shadow': tool.badgeBg,
                } as React.CSSProperties
              }
              className="tool-card group text-left bg-white dark:bg-gray-900 rounded-2xl p-5 border border-slate-200/90 dark:border-gray-800 flex flex-col justify-between gap-4 focus:outline-none focus:ring-2 focus:ring-offset-2"
            >
              <div className="space-y-3.5 w-full">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 shadow-sm"
                    style={{
                      backgroundColor: tool.badgeBg,
                      color: tool.color,
                      border: `1px solid ${tool.color}33`,
                    }}
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                      dangerouslySetInnerHTML={{ __html: tool.icon }}
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {tool.isNew && (
                      <span className="badge-new px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500 text-white shadow-sm">
                        New!
                      </span>
                    )}
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide"
                      style={{ backgroundColor: tool.badgeBg, color: tool.color }}
                    >
                      {tool.category}
                    </span>
                  </div>
                </div>

                <div>
                  <h2 className="font-bold text-base text-slate-900 dark:text-white group-hover:opacity-90 transition-colors">
                    {tool.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-3 leading-relaxed">
                    {tool.desc}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-gray-800/80 w-full text-xs font-semibold">
                <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate max-w-[140px]">
                  {tool.accept}
                </span>
                <span className="inline-flex items-center gap-1 transition-transform group-hover:translate-x-1" style={{ color: tool.color }}>
                  <span>Open tool</span>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
