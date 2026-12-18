'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { getFeaturedSlides } from '@/lib/featured-slides';

const AUTO_ADVANCE_MS = 6000;
const SWIPE_THRESHOLD_PX = 45;

function SlideArtwork({ toolId }: { toolId: string }) {
  switch (toolId) {
    case 'edit-pdf':
      return (
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
          <div className="w-28 h-36 sm:w-32 sm:h-40 rounded-lg bg-pure-white text-ink p-3.5 sm:p-4 flex flex-col justify-between border border-pure-white/20 shadow-xl">
            <div className="space-y-2">
              <div className="h-2.5 w-16 rounded-full bg-ink" />
              <div className="h-2 w-20 sm:w-24 rounded-full bg-ink/25" />
              <div className="h-2 w-16 sm:w-20 rounded-full bg-ink/25" />
            </div>
            <div className="anim-edit px-2.5 py-1.5 rounded bg-brand-red text-pure-white font-mono text-xs flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit_document</span>
              <span>Edit</span>
            </div>
          </div>
        </div>
      );
    case 'merge-pdf':
      return (
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
          <div className="anim-merge-l absolute left-2 sm:left-4 w-16 h-24 sm:w-20 sm:h-28 rounded-md bg-pure-white/90 text-ink p-2.5 border border-ink/10">
            <div className="h-2 w-8 sm:w-10 rounded bg-ink/30 mb-2" />
            <div className="h-2 w-12 sm:w-14 rounded bg-ink/15" />
          </div>
          <div className="anim-merge-r absolute right-2 sm:right-4 w-16 h-24 sm:w-20 sm:h-28 rounded-md bg-pure-white text-ink p-2.5 border-2 border-brand-red">
            <div className="h-2 w-8 sm:w-10 rounded bg-brand-red mb-2" />
            <div className="h-2 w-12 sm:w-14 rounded bg-ink/20" />
          </div>
          <div className="relative z-10 w-10 h-10 rounded-full bg-brand-red text-pure-white flex items-center justify-center shadow-lg">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">call_merge</span>
          </div>
        </div>
      );
    case 'compress-pdf':
      return (
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
          <div className="anim-compress w-28 h-28 sm:w-32 sm:h-32 rounded-xl bg-pure-white text-ink flex flex-col items-center justify-center gap-2 border-2 border-brand-red shadow-xl">
            <span className="material-symbols-outlined text-[34px] text-brand-red" aria-hidden="true">compress</span>
            <span className="font-mono text-xs text-ink font-semibold">-68% size</span>
          </div>
        </div>
      );
    case 'sign-pdf':
      return (
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
          <div className="w-32 h-28 sm:w-36 sm:h-32 rounded-lg bg-pure-white text-ink p-4 flex flex-col justify-between shadow-xl">
            <div className="h-2 w-20 rounded bg-ink/25" />
            <div className="border-b-2 border-ink/30 pb-2 flex items-center justify-between">
              <span className="font-display text-base sm:text-lg text-brand-red italic">A. Rivera</span>
              <span className="anim-sign material-symbols-outlined text-[22px] text-ink" aria-hidden="true">draw</span>
            </div>
          </div>
        </div>
      );
    case 'pdf-to-word':
    case 'word-to-pdf':
    case 'powerpoint-to-pdf':
      return (
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center gap-2">
          <div className="w-12 h-16 sm:w-14 sm:h-20 rounded-md bg-brand-red text-pure-white flex items-center justify-center font-mono text-xs font-bold shadow-lg">
            {toolId === 'word-to-pdf' ? 'DOCX' : toolId === 'powerpoint-to-pdf' ? 'PPTX' : 'PDF'}
          </div>
          <span className="anim-convert material-symbols-outlined text-[24px] text-pure-white" aria-hidden="true">
            arrow_forward
          </span>
          <div className="w-12 h-16 sm:w-14 sm:h-20 rounded-md bg-pure-white text-ink flex items-center justify-center font-mono text-xs font-bold shadow-lg">
            {toolId === 'pdf-to-word' ? 'DOCX' : 'PDF'}
          </div>
        </div>
      );
    case 'split-pdf':
      return (
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center gap-2">
          <div className="anim-merge-l w-14 h-20 rounded-md bg-pure-white text-ink p-2 border-2 border-brand-red flex flex-col justify-between">
            <span className="font-mono text-[10px] font-bold text-brand-red">P.1</span>
            <div className="h-1.5 w-8 bg-ink/30 rounded" />
          </div>
          <span className="material-symbols-outlined text-[22px] text-brand-red" aria-hidden="true">content_cut</span>
          <div className="anim-merge-r w-14 h-20 rounded-md bg-pure-white text-ink p-2 border border-ink/15 flex flex-col justify-between">
            <span className="font-mono text-[10px] font-bold text-ink">P.2</span>
            <div className="h-1.5 w-8 bg-ink/30 rounded" />
          </div>
        </div>
      );
    case 'ocr-pdf':
      return (
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
          <div className="w-32 h-32 rounded-xl bg-pure-white text-ink p-4 flex flex-col justify-between border-2 border-brand-red shadow-xl">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-brand-red">OCR</span>
              <span className="anim-edit material-symbols-outlined text-[20px] text-brand-red" aria-hidden="true">
                document_scanner
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded bg-ink" />
              <div className="h-2 w-4/5 rounded bg-ink/35" />
            </div>
          </div>
        </div>
      );
    default:
      return (
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
          <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-xl bg-pure-white text-ink p-4 flex flex-col justify-between shadow-xl">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-brand-red font-bold">SUMMARY</span>
              <span className="anim-ai material-symbols-outlined text-[20px] text-brand-red" aria-hidden="true">
                auto_awesome
              </span>
            </div>
            <div className="space-y-2">
              <div className="h-2 w-full rounded bg-ink" />
              <div className="h-2 w-5/6 rounded bg-ink/40" />
              <div className="h-2 w-2/3 rounded bg-ink/25" />
            </div>
          </div>
        </div>
      );
  }
}

/**
 * Stitch-styled Local-First Document Studio spotlight carousel with animated illustrations,
 * hover-only desktop arrows, mobile swipe controls, and progress indicator.
 */
export function FeaturedCarousel() {
  const slides = useMemo(() => getFeaturedSlides(), []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0, scale: 1 });
  const sectionRef = useRef<HTMLElement>(null);
  const touchStartX = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  const slideCount = slides.length;

  const goTo = useCallback(
    (index: number) => {
      if (slideCount === 0) return;
      setActiveIndex(((index % slideCount) + slideCount) % slideCount);
    },
    [slideCount],
  );

  const goNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const goPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  useEffect(() => {
    if (isPaused || slideCount <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, slideCount]);

  if (slideCount === 0) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!sectionRef.current) return;
    const rect = sectionRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 10;
    setParallax({ x: Number(nx.toFixed(1)), y: Number(ny.toFixed(1)), scale: 1.03 });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    didSwipeRef.current = false;
    setIsPaused(true);
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    setIsPaused(false);
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < SWIPE_THRESHOLD_PX) return;
    didSwipeRef.current = true;
    if (delta < 0) goNext();
    else goPrev();
  };

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label="Featured PDFMaxx Tools"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        setIsPaused(false);
        setParallax({ x: 0, y: 0, scale: 1 });
      }}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`group relative rounded-2xl overflow-hidden bg-ink border border-light-outline-variant dark:border-dark-outline-variant text-pure-white focus:outline-none ${
        isPaused ? 'carousel-paused' : ''
      }`}
    >
      {/* Sliding Track */}
      <div
        className="carousel-track flex"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <Link
              key={slide.tool.id}
              href={`/tools/${slide.tool.id}`}
              tabIndex={isActive ? 0 : -1}
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${slideCount}: ${slide.headline}`}
              aria-hidden={!isActive}
              onClick={(e) => {
                if (didSwipeRef.current) {
                  e.preventDefault();
                  didSwipeRef.current = false;
                }
              }}
              className="carousel-slide w-full shrink-0 px-5 sm:px-14 pt-6 pb-4 sm:py-10 min-h-[230px] sm:min-h-[280px] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 sm:gap-8 cursor-pointer focus:outline-none"
            >
              <div className="carousel-slide-content flex-1 max-w-xl space-y-3 sm:space-y-4">
                <div className="flex items-center justify-between sm:justify-start gap-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-brand-red text-pure-white font-label text-[11px] font-semibold uppercase tracking-wider">
                      {slide.badge}
                    </span>
                    <span className="hidden sm:inline font-mono text-xs text-pure-white/75">
                      0 B uploaded · Local
                    </span>
                  </div>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-pure-white tracking-tight">
                  {slide.headline}
                </h2>

                <p className="font-body text-sm sm:text-base text-pure-white/85 leading-relaxed line-clamp-2">
                  {slide.summary}
                </p>

                <div className="pt-1">
                  <span className="pressable w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 rounded-xl bg-brand-red hover:opacity-95 text-pure-white font-label text-sm font-semibold">
                    <span>{slide.ctaLabel}</span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </span>
                </div>
              </div>

              <div
                className="carousel-illustration hidden sm:flex shrink-0 pr-4 items-center justify-center"
                aria-hidden="true"
                style={
                  {
                    '--px': `${isActive ? parallax.x : 0}px`,
                    '--py': `${isActive ? parallax.y : 0}px`,
                    '--ps': isActive ? parallax.scale : 1,
                  } as React.CSSProperties
                }
              >
                <SlideArtwork toolId={slide.tool.id} />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Desktop Hover-Only Left / Right Arrows */}
      {slideCount > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous featured tool"
            className="pressable hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-ink/80 hover:bg-brand-red text-pure-white border border-pure-white/25 items-center justify-center opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-opacity duration-150 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chevron_left</span>
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next featured tool"
            className="pressable hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-ink/80 hover:bg-brand-red text-pure-white border border-pure-white/25 items-center justify-center opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-opacity duration-150 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chevron_right</span>
          </button>

          {/* Desktop Bottom Dots */}
          <div
            className="hidden sm:flex absolute bottom-4 left-14 z-20 items-center gap-2"
            role="tablist"
            aria-label="Choose a featured tool slide"
          >
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={slide.tool.id}
                  type="button"
                  role="tab"
                  onClick={() => goTo(idx)}
                  aria-label={`Go to slide ${idx + 1}: ${slide.headline}`}
                  aria-selected={isActive}
                  className={`h-2 rounded-full transition-[width,opacity] duration-150 cursor-pointer ${
                    isActive ? 'w-7 bg-brand-red' : 'w-2 bg-pure-white/40 hover:bg-pure-white/70'
                  }`}
                />
              );
            })}
          </div>

          {/* Mobile Controls Row */}
          <div className="relative z-20 flex sm:hidden items-center justify-between px-4 pb-4 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous featured tool"
                className="pressable w-8 h-8 rounded-full bg-pure-white/10 hover:bg-brand-red text-pure-white border border-pure-white/20 flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_left</span>
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next featured tool"
                className="pressable w-8 h-8 rounded-full bg-pure-white/10 hover:bg-brand-red text-pure-white border border-pure-white/20 flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {slides.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={slide.tool.id}
                    type="button"
                    onClick={() => goTo(idx)}
                    aria-label={`Go to slide ${idx + 1}: ${slide.headline}`}
                    className={`h-1.5 rounded-full transition-all ${
                      isActive ? 'w-5 bg-brand-red' : 'w-1.5 bg-pure-white/40'
                    }`}
                  />
                );
              })}
            </div>

            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-pure-white/75" aria-hidden="true">
              <span className="material-symbols-outlined text-[14px]">swipe</span>
              <span>Swipe</span>
            </span>
          </div>

          {/* Thin Slide Progress Bar */}
          <div aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-1 bg-pure-white/15">
            <div key={activeIndex} className="h-full w-full bg-brand-red carousel-progress-fill" />
          </div>
        </>
      )}
    </section>
  );
}
