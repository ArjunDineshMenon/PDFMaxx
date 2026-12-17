'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { getFeaturedSlides } from '@/lib/featured-slides';

const AUTO_ADVANCE_MS = 5500;
const SWIPE_THRESHOLD_PX = 45;

/**
 * Microsoft Store-style hero spotlight carousel highlighting PDFMaxx's most popular tools.
 */
export function FeaturedCarousel() {
  const slides = useMemo(() => getFeaturedSlides(), []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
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

  const goNext = useCallback(() => {
    goTo(activeIndex + 1);
  }, [activeIndex, goTo]);

  const goPrev = useCallback(() => {
    goTo(activeIndex - 1);
  }, [activeIndex, goTo]);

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

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    didSwipeRef.current = false;
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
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
      aria-roledescription="carousel"
      aria-label="Featured PDFMaxx Tools"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="group relative rounded-3xl overflow-hidden shadow-xl shadow-slate-900/15 dark:shadow-black/50 ring-1 ring-black/5 dark:ring-white/10 focus:outline-none"
    >
      {/* Sliding Horizontal Track */}
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {slides.map((slide, idx) => (
          <Link
            key={slide.tool.id}
            href={`/tools/${slide.tool.id}`}
            tabIndex={idx === activeIndex ? 0 : -1}
            role="group"
            aria-roledescription="slide"
            aria-label={`${idx + 1} of ${slideCount}: ${slide.headline} — Open tool`}
            aria-hidden={idx !== activeIndex}
            onClick={(e) => {
              if (didSwipeRef.current) {
                e.preventDefault();
                didSwipeRef.current = false;
              }
            }}
            className={`group/slide relative w-full shrink-0 bg-gradient-to-br ${slide.gradientClass} text-white px-10 sm:px-14 lg:px-16 py-7 sm:py-9 lg:py-10 min-h-[250px] sm:min-h-[285px] flex items-center cursor-pointer focus:outline-none`}
          >
            {/* Subtle Ambient Radial Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-white/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/3 -bottom-20 w-72 h-72 rounded-full bg-black/20 blur-3xl"
            />

            <div className="relative z-10 w-full flex flex-col-reverse sm:flex-row items-center justify-between gap-6 sm:gap-10">
              {/* Left Column: Title, Short Explanation & CTA */}
              <div className="flex-1 text-center sm:text-left space-y-3 sm:space-y-4 max-w-xl">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/20 backdrop-blur-sm border border-white/25 text-white">
                    {slide.badge}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-black/20 text-white/90">
                    {slide.tool.category}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-white">
                  {slide.headline}
                </h2>

                <p className="text-sm sm:text-base text-white/90 leading-relaxed line-clamp-2">
                  {slide.summary}
                </p>

                <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                  <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-white text-slate-900 group-hover/slide:bg-white/90 shadow-lg shadow-black/20 transition-all group-hover/slide:scale-[1.02] group-active/slide:scale-[0.99]">
                    <span>{slide.ctaLabel}</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </span>
                </div>
              </div>

              {/* Right Column: Microsoft Store-style Squircle App Icon Showcase */}
              <div className="shrink-0 flex items-center justify-center sm:pr-4">
                <div
                  aria-hidden="true"
                  className={`relative w-24 h-24 sm:w-36 sm:h-36 lg:w-44 lg:h-44 rounded-[1.75rem] sm:rounded-[2.4rem] bg-gradient-to-br ${slide.iconBgClass} p-6 sm:p-9 shadow-2xl shadow-black/35 ring-1 ring-white/35 flex items-center justify-center transition-transform duration-300 group-hover/slide:scale-105`}
                >
                  <div className="absolute inset-0 rounded-[inherit] bg-gradient-to-t from-black/15 via-transparent to-white/25 pointer-events-none" />
                  <svg
                    className="relative w-full h-full text-white drop-shadow-md"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    viewBox="0 0 24 24"
                    dangerouslySetInnerHTML={{ __html: slide.tool.icon }}
                  />
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Left / Right Circular Arrow Controls (visible on carousel hover or focus) */}
      {slideCount > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous featured tool"
            className="absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-950/50 hover:bg-slate-950/80 text-white backdrop-blur-md border border-white/25 flex items-center justify-center opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-all duration-200 hover:scale-105 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next featured tool"
            className="absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-950/50 hover:bg-slate-950/80 text-white backdrop-blur-md border border-white/25 flex items-center justify-center opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-all duration-200 hover:scale-105 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>

          {/* Bottom Indicator Pills */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-md">
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={slide.tool.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`Go to slide ${idx + 1}: ${slide.headline}`}
                  aria-current={isActive ? 'true' : undefined}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    isActive ? 'w-6 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
