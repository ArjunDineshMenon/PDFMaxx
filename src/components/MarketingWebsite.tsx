'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { TOOLS } from '@/lib/tools-config';

const WINDOWS_DOWNLOAD_URL = 'https://github.com/ArjunDineshMenon/PDFMaxx/releases/latest/download/pdfmaxx.exe';
const ANDROID_DOWNLOAD_URL = 'https://github.com/ArjunDineshMenon/PDFMaxx/releases/latest/download/pdfmaxx.apk';
const ALL_RELEASES_URL = 'https://github.com/ArjunDineshMenon/PDFMaxx/releases/latest';

const WEBSITE_CATEGORIES = [
  'All Tools',
  'Organize',
  'Optimize',
  'Convert to PDF',
  'Convert from PDF',
  'Edit & Annotate',
  'PDF Security',
  'AI & Smart',
] as const;

const HIGHLIGHT_IDS = new Set(['merge-pdf', 'compress-pdf', 'edit-pdf', 'sign-pdf', 'ocr-pdf']);

const DEFAULT_INVOICE = {
  title: 'Invoice #0042',
  desc: 'Website design for Studio Example',
  amount: '₹12,000',
  due: 'Due on 30 December',
};

export function MarketingWebsite() {
  // 1. Interactive invoice editor
  const [invoice, setInvoice] = useState(DEFAULT_INVOICE);
  const invoiceDirty =
    invoice.title !== DEFAULT_INVOICE.title ||
    invoice.desc !== DEFAULT_INVOICE.desc ||
    invoice.amount !== DEFAULT_INVOICE.amount ||
    invoice.due !== DEFAULT_INVOICE.due;

  // 3. Comparison Race
  const raceGridRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const startedRef = useRef(false);
  const [racing, setRacing] = useState(false);
  const [raceLabel, setRaceLabel] = useState('Start the race');
  const [maxState, setMaxState] = useState({
    pct: 0,
    time: '0.0 s',
    status: 'Ready. Already on your device.',
    done: false,
  });
  const [cloudState, setCloudState] = useState({
    pct: 0,
    time: '0.0 s',
    status: 'Ready. Your contract is nervous.',
  });
  const [liveText, setLiveText] = useState('');

  const startRace = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    startedRef.current = true;
    setRacing(true);
    setRaceLabel('Racing…');
    setMaxState({ pct: 0, time: '0.0 s', status: 'Editing on your device…', done: false });
    setCloudState({ pct: 0, time: '0.0 s', status: 'Uploading your contract to a stranger’s server…' });

    const t0 = Date.now();
    let maxDone = false;
    let cloudDone = false;

    timerRef.current = window.setInterval(() => {
      const e = Date.now() - t0;

      if (!maxDone) {
        if (e >= 600) {
          maxDone = true;
          setMaxState({
            pct: 100,
            time: '0.6 s',
            status: 'Done. 0 B uploaded.',
            done: true,
          });
          setLiveText('PDFMaxx finished in 0.6 seconds with nothing uploaded.');
        } else {
          setMaxState({
            pct: Math.round((e / 600) * 100),
            time: `${(e / 1000).toFixed(1)} s`,
            status: 'Editing on your device…',
            done: false,
          });
        }
      }

      if (e < 2000) {
        setCloudState({
          pct: Math.round((e / 2000) * 60),
          time: `${(e / 1000).toFixed(1)} s`,
          status: 'Uploading your contract to a stranger’s server…',
        });
      } else if (e < 4200) {
        const q = 47 - Math.floor(((e - 2000) / 2200) * 38);
        setCloudState({
          pct: Math.round(60 + ((e - 2000) / 2200) * 10),
          time: `${(e / 1000).toFixed(1)} s`,
          status: `Waiting in queue… you are #${q}`,
        });
      } else if (e < 5700) {
        setCloudState({
          pct: Math.round(70 + ((e - 4200) / 1500) * 20),
          time: `${(e / 1000).toFixed(1)} s`,
          status: 'Free limit reached. Please come back in an hour.',
        });
      } else if (e < 7200) {
        setCloudState({
          pct: Math.round(90 + ((e - 5700) / 1500) * 7),
          time: `${(e / 1000).toFixed(1)} s`,
          status: 'Create an account to continue.',
        });
      } else {
        setCloudState({
          pct: 99,
          time: e > 20000 ? '∞' : `${(e / 1000).toFixed(1)} s`,
          status: 'Go Pro to download. Almost there… (99%)',
        });
        if (!cloudDone) {
          cloudDone = true;
          setRacing(false);
          setRaceLabel('Race again');
          setLiveText('PDFMaxx finished in 0.6 seconds. The cloud site is still asking you to go Pro.');
        }
      }

      if (e > 20000 && timerRef.current) {
        window.clearInterval(timerRef.current);
      }
    }, 100);
  };

  useEffect(() => {
    const el = raceGridRef.current;
    if (!el || typeof window === 'undefined') return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !startedRef.current) {
          startRace();
          io.disconnect();
        }
      },
      { threshold: 0.45 },
    );
    io.observe(el);

    return () => {
      io.disconnect();
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  // 4. 33-tool typographic directory
  const [activeCat, setActiveCat] = useState<(typeof WEBSITE_CATEGORIES)[number]>('All Tools');
  const [toolSearch, setToolSearch] = useState('');
  const [showAllTools, setShowAllTools] = useState(false);

  const isFiltered = toolSearch.trim().length > 0 || activeCat !== 'All Tools';

  const visibleTools = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    const filtered = TOOLS.filter((t) => {
      const matchCat = activeCat === 'All Tools' || t.category === activeCat;
      const matchQ =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
    if (showAllTools || isFiltered) return filtered;
    return filtered.filter((t) => HIGHLIGHT_IDS.has(t.id));
  }, [activeCat, toolSearch, showAllTools, isFiltered]);

  return (
    <div className="bg-pure-white text-ink font-display antialiased selection:bg-ink selection:text-pure-white">
      {/* 1. RED HERO SECTION */}
      <section className="bg-brand-red text-pure-white">
        <div className="max-w-5xl mx-auto px-6 sm:px-10 pt-7 pb-16 sm:pb-24">
          {/* Minimal Top Nav */}
          <header className="flex flex-wrap items-center justify-between gap-4 pb-12 sm:pb-16">
            <a
              href="#"
              className="inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-pure-white rounded"
            >
              <span
                className="w-7 h-7 rounded-lg bg-pure-white text-brand-red flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </span>
              <span>PDFMaxx</span>
            </a>

            <nav className="flex flex-wrap items-center gap-4 sm:gap-7" aria-label="Primary navigation">
              <a href="#compare" className="text-xs sm:text-sm font-medium text-pure-white/90 hover:text-pure-white">
                Compare
              </a>
              <a href="#faq" className="text-xs sm:text-sm font-medium text-pure-white/90 hover:text-pure-white">
                FAQ
              </a>
              <a
                href="#download"
                className="inline-flex items-center px-4 py-1.5 rounded-full bg-pure-white text-ink text-xs sm:text-sm font-bold hover:bg-pure-white/90 transition-colors"
              >
                Download
              </a>
            </nav>
          </header>

          {/* Massive Headline */}
          <h1 className="font-display text-5xl sm:text-7xl lg:text-[88px] font-extrabold leading-[0.94] tracking-[-0.04em] text-pure-white max-w-4xl">
            Your PDF isn’t going anywhere.
          </h1>

          {/* 2-Column Hero Copy + Cloud-Bounce Animation */}
          <div className="mt-10 sm:mt-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left: Subcopy + Windows & Android Download CTAs */}
            <div className="lg:col-span-6 flex flex-col gap-6">
              <p className="font-body text-base sm:text-xl text-pure-white/95 max-w-md leading-relaxed">
                Download PDFMaxx for Windows or Android and run all 33 tools—edit, merge, compress, OCR, and sign—100%
                locally on your device. Free, offline, no account.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={WINDOWS_DOWNLOAD_URL}
                  className="inline-flex items-center justify-center px-6 sm:px-7 py-3.5 rounded-full bg-pure-white text-ink font-display text-sm sm:text-base font-extrabold hover:bg-ink hover:text-pure-white transition-colors"
                >
                  Download for Windows
                </a>
                <a
                  href={ANDROID_DOWNLOAD_URL}
                  className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3.5 rounded-full bg-ink text-pure-white font-display text-sm sm:text-base font-extrabold hover:bg-pure-white hover:text-ink transition-colors"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24a11.463 11.463 0 00-8.94 0L5.65 5.67c-.19-.29-.54-.38-.83-.22-.3.16-.42.54-.26.85l1.84 3.18C4.83 10.9 3.63 12.83 3.4 15h17.2c-.23-2.17-1.43-4.1-3-5.52zM8.5 13c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm7 0c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z" />
                  </svg>
                  <span>Download for Android</span>
                </a>
                <a
                  href="#compare"
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-full border-2 border-pure-white/75 text-pure-white font-display text-sm sm:text-base font-bold hover:bg-pure-white hover:text-ink transition-colors"
                >
                  Why Local Only?
                </a>
              </div>
            </div>

            {/* Right: Ink Stage — PDF Bouncing Off Wall Before Cloud */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl bg-ink text-pure-white p-6 sm:p-7 flex flex-col justify-between min-h-[220px]">
                <div className="relative flex items-center justify-between h-32 px-2 sm:px-4 overflow-hidden">
                  <div className="animate-pdf-bounce relative z-10 w-24 sm:w-28 bg-pure-white text-ink rounded-md p-3 shrink-0">
                    <div className="text-xs sm:text-sm font-extrabold tracking-tight text-ink mb-2">tax.pdf</div>
                    <div className="flex flex-col gap-1.5">
                      <div className="h-1.5 w-full rounded-full bg-ink/15" />
                      <div className="h-1.5 w-4/5 rounded-full bg-ink/15" />
                      <div className="h-1.5 w-3/5 rounded-full bg-ink/15" />
                    </div>
                  </div>

                  <div
                    className="animate-wall-impact relative z-20 w-1 h-28 bg-brand-red rounded-full shrink-0"
                    aria-hidden="true"
                  />

                  <div className="relative z-10 flex flex-col items-center gap-1 pr-2 sm:pr-4 text-pure-white/65">
                    <svg
                      className="w-8 h-8 text-pure-white/40"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6.5 19h11a4.5 4.5 0 00.9-8.9A5.5 5.5 0 007.8 8.3 4 4 0 006.5 19z"
                      />
                    </svg>
                    <span className="font-body text-xs text-pure-white/75">cloud</span>
                  </div>
                </div>

                <div className="pt-4 font-display text-lg font-extrabold tracking-tight text-pure-white tabular-nums">
                  0 B uploaded
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. WHITE INTERACTIVE INVOICE SECTION */}
      <section id="try-it" className="bg-pure-white text-ink py-20 sm:py-28">
        <div className="max-w-5xl mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 flex flex-col gap-5">
              <h2 className="font-display text-4xl sm:text-6xl font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
                Go on. Change the number.
              </h2>
              <p className="font-body text-sm sm:text-base text-ink/75 max-w-sm">
                Click any line on this invoice and type. That’s how editing feels in PDFMaxx.
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="border-2 border-ink bg-pure-white p-7 sm:p-10 shadow-[8px_8px_0_#141217]">
                <div className="flex flex-col gap-3">
                  <input
                    type="text"
                    value={invoice.title}
                    onChange={(e) => setInvoice((p) => ({ ...p, title: e.target.value }))}
                    aria-label="Editable invoice title"
                    className="w-full bg-transparent border-0 p-1.5 -mx-1.5 rounded font-display text-lg sm:text-2xl font-extrabold text-ink hover:bg-ink/5 focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-brand-red transition-colors cursor-text"
                  />
                  <input
                    type="text"
                    value={invoice.desc}
                    onChange={(e) => setInvoice((p) => ({ ...p, desc: e.target.value }))}
                    aria-label="Editable invoice description"
                    className="w-full bg-transparent border-0 p-1.5 -mx-1.5 rounded font-body text-sm sm:text-base text-ink/80 hover:bg-ink/5 focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-brand-red transition-colors cursor-text"
                  />
                  <input
                    type="text"
                    value={invoice.amount}
                    onChange={(e) => setInvoice((p) => ({ ...p, amount: e.target.value }))}
                    aria-label="Editable invoice amount"
                    className="w-full bg-transparent border-0 p-1.5 -mx-1.5 rounded font-display text-2xl sm:text-4xl font-extrabold text-brand-red tabular-nums hover:bg-ink/5 focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-brand-red transition-colors cursor-text"
                  />
                  <input
                    type="text"
                    value={invoice.due}
                    onChange={(e) => setInvoice((p) => ({ ...p, due: e.target.value }))}
                    aria-label="Editable invoice due date"
                    className="w-full bg-transparent border-0 p-1.5 -mx-1.5 rounded font-body text-xs sm:text-sm text-ink/70 hover:bg-ink/5 focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-brand-red transition-colors cursor-text"
                  />
                </div>
                <div className="mt-4 pt-3 border-t border-ink/15 flex items-center justify-between gap-4 text-xs sm:text-sm text-ink/60">
                  <span>{invoiceDirty ? 'Edited locally — 0 B uploaded' : 'Click any line above to edit'}</span>
                  {invoiceDirty && (
                    <button
                      type="button"
                      onClick={() => setInvoice(DEFAULT_INVOICE)}
                      className="font-bold text-ink underline underline-offset-4 hover:text-brand-red cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2b. RED COMPARISON RACE */}
      <section id="compare" className="bg-brand-red text-pure-white py-20 sm:py-28">
        <div className="max-w-5xl mx-auto px-6 sm:px-10 flex flex-col gap-12">
          <div className="flex flex-col gap-5 max-w-3xl">
            <h2 className="font-display text-4xl sm:text-6xl font-extrabold leading-[0.98] tracking-[-0.03em] text-pure-white">
              Edit one PDF. Race you.
            </h2>
            <p className="font-body text-sm sm:text-lg text-pure-white/90 max-w-xl">
              Same file. Same finish line. One of these is a cloud PDF site, and one of them isn’t.
            </p>
            <div>
              <button
                type="button"
                disabled={racing}
                onClick={startRace}
                className="inline-flex items-center px-7 py-3.5 rounded-full bg-pure-white text-ink font-display text-sm sm:text-base font-extrabold hover:bg-ink hover:text-pure-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {raceLabel}
              </button>
            </div>
          </div>

          <div ref={raceGridRef} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-ink text-pure-white p-6 sm:p-8 flex flex-col gap-4 min-h-[240px]">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-display text-2xl font-extrabold">Typical cloud site</span>
                <span className="font-body text-xs sm:text-sm tabular-nums text-pure-white/70">{cloudState.time}</span>
              </div>
              <div className="h-3 bg-pure-white/20">
                <div className="race-bar h-full bg-pure-white" style={{ width: `${cloudState.pct}%` }} />
              </div>
              <p className="font-body text-sm sm:text-base text-pure-white/85 min-h-[3em]">{cloudState.status}</p>
              <p className="font-display text-4xl font-extrabold tabular-nums mt-auto">{cloudState.pct}%</p>
            </div>

            <div className="relative bg-pure-white text-ink p-6 sm:p-8 flex flex-col gap-4 min-h-[240px] shadow-[8px_8px_0_#141217]">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-display text-2xl font-extrabold">
                  PDF<span className="text-brand-red">Maxx</span>
                </span>
                <span className="font-body text-xs sm:text-sm tabular-nums text-ink/70">{maxState.time}</span>
              </div>
              <div className="h-3 bg-ink/15">
                <div className="race-bar h-full bg-brand-red" style={{ width: `${maxState.pct}%` }} />
              </div>
              <p className="font-body text-sm sm:text-base text-ink/85 min-h-[3em]">{maxState.status}</p>
              <p className="font-display text-4xl font-extrabold tabular-nums mt-auto">{maxState.pct}%</p>
              <div
                className={`absolute right-4 bottom-4 border-4 border-brand-red text-brand-red px-3 py-1 font-display text-2xl font-extrabold uppercase ${
                  maxState.done ? 'stamp-on' : 'opacity-0'
                }`}
                aria-hidden="true"
              >
                Winner
              </div>
            </div>
          </div>
          <p className="sr-only" aria-live="polite">
            {liveText}
          </p>

          <div>
            <div className="hidden sm:grid grid-cols-12 gap-4 pb-3 border-b-2 border-pure-white font-body text-xs font-bold uppercase tracking-wide">
              <span className="col-span-3" />
              <span className="col-span-4 text-pure-white/80">Cloud PDF sites</span>
              <span className="col-span-5">PDFMaxx</span>
            </div>
            <div className="divide-y divide-pure-white/40 border-b border-pure-white/40 sm:border-b-0">
              {[
                ['Your file', 'Goes on a little trip', 'Stays home'],
                ['Waiting', '“You are #47 in line”', 'Instant'],
                ['Free limit', 'Come back in an hour', 'No artificial limits'],
                ['Account', '“Sign up to continue”', 'Not needed'],
                ['Wi-Fi', 'Please don’t leave', 'Pull the plug'],
                ['Price to edit', 'Often “Go Pro”', '$0'],
              ].map(([label, cloud, local]) => (
                <div key={label} className="grid grid-cols-2 sm:grid-cols-12 gap-x-4 gap-y-1 py-4">
                  <span className="col-span-2 sm:col-span-3 font-body text-xs font-bold uppercase tracking-wide text-pure-white/80">
                    {label}
                  </span>
                  <span className="sm:col-span-4 font-body text-sm sm:text-base text-pure-white/80">{cloud}</span>
                  <span className="sm:col-span-5 font-display text-base sm:text-lg font-extrabold">{local}</span>
                </div>
              ))}
            </div>
            <p className="pt-5 font-body text-xs sm:text-sm text-pure-white/80 max-w-2xl">
              Illustrative. Many online PDF sites upload your files, queue free users or limit daily tasks, and the exact
              rules differ from site to site.
            </p>
          </div>
        </div>
      </section>

      {/* 3. INK OFFLINE / ZERO-COST BAND */}
      <section className="bg-ink text-pure-white py-20 sm:py-24">
        <div className="max-w-5xl mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <h2 className="font-display text-4xl sm:text-6xl font-extrabold leading-[0.98] tracking-[-0.03em] text-pure-white">
                Pull the plug. It still works.
              </h2>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-5">
              <p className="font-body text-sm sm:text-lg text-pure-white/85 max-w-md">
                Turn off Wi-Fi, then compress a file, add page numbers and lock it with a password, all in one go.
              </p>
              <div className="font-display text-2xl sm:text-4xl font-extrabold text-brand-red">
                $0. No watermark.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHITE 33 TOOLS + SEARCH SECTION */}
      <section id="tools" className="bg-pure-white text-ink py-20 sm:py-28">
        <div className="max-w-5xl mx-auto px-6 sm:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <h2 className="font-display text-4xl sm:text-6xl font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
              33 tools. Start with one.
            </h2>

            <div className="w-full md:w-72">
              <label htmlFor="website-tool-search" className="sr-only">
                Search 33 tools
              </label>
              <input
                id="website-tool-search"
                type="text"
                value={toolSearch}
                onChange={(e) => setToolSearch(e.target.value)}
                placeholder="Search 33 tools (OCR, Merge...)"
                className="w-full px-4 py-2.5 rounded-none border-2 border-ink bg-pure-white text-sm sm:text-base text-ink placeholder:text-ink/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-red"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pb-8">
            {WEBSITE_CATEGORIES.map((cat) => {
              const active = activeCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveCat(cat);
                    if (cat !== 'All Tools') setShowAllTools(true);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm transition-colors cursor-pointer ${
                    active
                      ? 'font-bold bg-ink text-pure-white'
                      : 'font-medium bg-pure-white text-ink border border-ink/25 hover:border-ink'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {visibleTools.length === 0 ? (
            <div className="py-12 text-center border-y-2 border-ink">
              <p className="font-body text-sm sm:text-base text-ink/70">
                No tools matched your search. Try another keyword.
              </p>
            </div>
          ) : (
            <div className="border-t-2 border-ink divide-y-2 divide-ink">
              {visibleTools.map((tool) => (
                <a
                  key={tool.id}
                  href="#download"
                  className="group py-4 sm:py-5 flex items-baseline justify-between gap-4 hover:text-brand-red transition-colors"
                >
                  <span className="font-display text-2xl sm:text-4xl font-extrabold text-ink group-hover:text-brand-red transition-colors">
                    {tool.title}
                  </span>
                  <span className="font-body text-xs sm:text-base text-ink/70 text-right line-clamp-1 max-w-md">
                    {tool.desc}
                  </span>
                </a>
              ))}
            </div>
          )}

          <div className="pt-6 flex items-center justify-between gap-4">
            {!isFiltered && (
              <button
                type="button"
                onClick={() => setShowAllTools((v) => !v)}
                className="font-display text-sm sm:text-base font-bold text-ink underline underline-offset-4 hover:text-brand-red transition-colors cursor-pointer"
              >
                {showAllTools ? 'Collapse to highlights' : 'All 33 — See the full list'}
              </button>
            )}
            <span className="font-body text-xs sm:text-sm text-ink/70 ml-auto">
              {isFiltered
                ? `${visibleTools.length} matching tools`
                : showAllTools
                  ? `Showing all ${visibleTools.length} tools`
                  : `Showing 5 highlights of ${TOOLS.length}`}
            </span>
          </div>
        </div>
      </section>

      {/* 5. WHITE FAQ SECTION */}
      <section id="faq" className="bg-pure-white text-ink pb-20 sm:pb-28">
        <div className="max-w-5xl mx-auto px-6 sm:px-10">
          <h2 className="font-display text-4xl sm:text-6xl font-extrabold leading-[0.98] tracking-[-0.03em] text-ink mb-10">
            Questions &amp; answers.
          </h2>

          <div className="border-t-2 border-ink divide-y-2 divide-ink">
            {[
              [
                'Are my files really never uploaded?',
                'Yes. Every conversion, OCR pass, Visual Studio edit, and encryption job executes locally inside your browser or Tauri desktop WebView2 using WebAssembly and Web Workers. A live network monitor verifies 0 B uploaded in real time.',
                true,
              ],
              [
                'Does PDFMaxx work without an internet connection?',
                'Yes. Both the Windows desktop app, Android app, and local bundle include all workers, cmaps, standard fonts, and processing engines so you can run PDFMaxx completely air-gapped.',
                false,
              ],
              [
                'Is there a file size, page count, or daily task limit?',
                'No artificial limits. Because your own hardware performs the work instead of a metered cloud server, there are no hourly task walls, forced watermarks, or paywalls.',
                false,
              ],
              [
                'How does Visual Studio edit existing text offline?',
                'Visual Studio extracts text runs directly, samples the surrounding background pixel color to mask the original text, and opens an inline editor. On export, edits, ink, shapes, and stamps are written back into a clean PDF locally.',
                false,
              ],
              [
                'What is the Local Privacy Vault and how do I clear it?',
                'The vault uses your browser’s on-device IndexedDB to store up to 10 recent processed outputs for instant re-download or tool chaining. You can clear individual files or wipe the entire vault in one click inside the app.',
                false,
              ],
            ].map(([q, a, openByDefault]) => (
              <details key={String(q)} className="group py-5" open={Boolean(openByDefault)}>
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none">
                  <span className="font-display text-base sm:text-2xl font-bold text-ink">{q}</span>
                  <span className="font-display text-2xl font-bold text-ink group-open:hidden" aria-hidden="true">
                    +
                  </span>
                  <span
                    className="font-display text-2xl font-bold text-brand-red hidden group-open:inline"
                    aria-hidden="true"
                  >
                    −
                  </span>
                </summary>
                <p className="pt-3 pr-8 font-body text-sm sm:text-base text-ink/80 max-w-3xl">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 6. RED FINAL DOWNLOAD CTA & LEGAL FOOTER */}
      <footer id="download" className="bg-brand-red text-pure-white py-20 sm:py-24">
        <div className="max-w-5xl mx-auto px-6 sm:px-10 flex flex-col gap-10">
          <h2 className="font-display text-5xl sm:text-7xl lg:text-[84px] font-extrabold leading-[0.94] tracking-[-0.04em] text-pure-white max-w-2xl">
            Keep your files home.
          </h2>

          <div className="flex flex-wrap items-center gap-4">
            <a
              href={WINDOWS_DOWNLOAD_URL}
              className="inline-flex items-center justify-center px-7 py-3.5 rounded-full bg-pure-white text-ink font-display text-sm sm:text-base font-extrabold hover:bg-ink hover:text-pure-white transition-colors"
            >
              Download for Windows
            </a>
            <a
              href={ANDROID_DOWNLOAD_URL}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-ink text-pure-white font-display text-sm sm:text-base font-extrabold hover:bg-pure-white hover:text-ink transition-colors"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24a11.463 11.463 0 00-8.94 0L5.65 5.67c-.19-.29-.54-.38-.83-.22-.3.16-.42.54-.26.85l1.84 3.18C4.83 10.9 3.63 12.83 3.4 15h17.2c-.23-2.17-1.43-4.1-3-5.52zM8.5 13c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm7 0c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z" />
              </svg>
              <span>Download for Android</span>
            </a>
            <a
              href={ALL_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center px-7 py-3.5 rounded-full border-2 border-pure-white/75 text-pure-white font-display text-sm sm:text-base font-bold hover:bg-pure-white hover:text-ink transition-colors"
            >
              All GitHub Releases
            </a>
          </div>

          <div className="pt-6 border-t border-pure-white/25 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm text-pure-white/85">
            <span>© 2026 Arjun Dinesh Menon</span>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/support" className="hover:text-pure-white underline underline-offset-4">
                Support &amp; Donate
              </Link>
              <Link href="/privacy" className="hover:text-pure-white underline underline-offset-4">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-pure-white underline underline-offset-4">
                Terms of Service
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
