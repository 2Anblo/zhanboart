"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from "react";
import Link from "next/link";
import type Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { navigationConfig } from "@/config";
import { useTheme } from "@/components/ThemeProvider";
import ThemeToggle from "@/components/ThemeToggle";
import { heroStills, homeReels, tableStills } from "@/data/homeStills";
import "@/screening.css";
import type { HomeStill } from "@/data/homeStills";

gsap.registerPlugin(ScrollTrigger);

export interface HomeJournalEntry {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
}

interface ScreeningRoomProps {
  journal?: HomeJournalEntry;
  noteCount: number;
  lenisRef: RefObject<Lenis | null>;
}

const HERO_INTERVAL = 6500;

const dot = (date: string) => date.replaceAll("-", ".");
const pad = (n: number) => String(n).padStart(2, "0");

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/* ------------------------------------------------------------------ */
/* 0 · 放映                                                            */
/* ------------------------------------------------------------------ */

function Hero({ onEnter }: { onEnter: () => void }) {
  const { theme } = useTheme();
  const heroRef = useRef<HTMLElement>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);
  const current = heroStills[active];

  // Slow cycle through frames, only while the hero is on screen and the tab is visible.
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero || prefersReducedMotion()) return;
    let visible = true;
    let timer = 0;
    const schedule = () => {
      window.clearInterval(timer);
      if (visible && !document.hidden) {
        timer = window.setInterval(() => setActive((i) => (i + 1) % heroStills.length), HERO_INTERVAL);
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      hero.classList.toggle("is-offscreen", !visible);
      schedule();
    });
    observer.observe(hero);
    document.addEventListener("visibilitychange", schedule);
    schedule();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      window.clearInterval(timer);
    };
  }, []);

  // The pointer is the projector beam; the screen leans toward it. Eased, written straight to CSS vars.
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const reduce = prefersReducedMotion();
    const target = { x: 0.5, y: 0.42 };
    const now = { x: 0.5, y: 0.42 };
    let frame = 0;
    const started = performance.now();
    const onMove = (event: PointerEvent) => {
      const rect = hero.getBoundingClientRect();
      target.x = (event.clientX - rect.left) / rect.width;
      target.y = (event.clientY - rect.top) / rect.height;
    };
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (hero.classList.contains("is-offscreen")) return;
      const ease = reduce ? 1 : 0.07;
      now.x += (target.x - now.x) * ease;
      now.y += (target.y - now.y) * ease;
      hero.style.setProperty("--mx", now.x.toFixed(4));
      hero.style.setProperty("--my", now.y.toFixed(4));
      if (timecodeRef.current && !reduce) {
        const t = (time - started) / 1000;
        const f = Math.floor((t % 1) * 24);
        const s = Math.floor(t) % 60;
        const m = Math.floor(t / 60) % 60;
        const h = Math.floor(t / 3600);
        timecodeRef.current.textContent = `${pad(h)}:${pad(m)}:${pad(s)}:${pad(f)}`;
      }
    };
    hero.addEventListener("pointermove", onMove);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <section ref={heroRef} className="sr-hero" aria-label="放映">
      <div className="sr-bleed" aria-hidden="true">
        {heroStills.map((still, i) => (
          <img key={still.id} className={i === active ? "is-on" : ""} src={still.small} alt=""
            width={still.width} height={still.height} loading={i === 0 ? "eager" : "lazy"} decoding="async" />
        ))}
      </div>
      <div className="sr-beam" aria-hidden="true" />

      <div className="sr-screen-wrap">
        <figure className="sr-screen">
          <div className="sr-screen__frames">
            {heroStills.map((still, i) => (
              <img key={still.id} className={i === active ? "is-on" : ""} src={still.src} alt={i === active ? still.line : ""}
                aria-hidden={i === active ? undefined : true} width={still.width} height={still.height}
                loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : "auto"} decoding="async" />
            ))}
          </div>
          <figcaption className="sr-screen__caption" aria-live="off">
            <time dateTime={current.date}>{dot(current.date)}</time>
            <span key={current.id}>{current.line}</span>
          </figcaption>
        </figure>
      </div>

      <div className="sr-hero__copy">
        <p className="sr-kicker">zhanbo.art · 深夜放映室</p>
        <h1 className="sr-hero__title">
          {theme === "light" ? (<><span>窗帘拉开，</span><span>光落在墙上。</span></>) : (<><span>屏幕亮着，</span><span>房间没有开灯。</span></>)}
        </h1>
      </div>

      <div className="sr-hero__foot">
        <span className="sr-rec" aria-hidden="true"><i />REC <span ref={timecodeRef}>00:00:00:00</span></span>
        <span className="sr-hero__count" aria-hidden="true">{pad(active + 1)} / {pad(heroStills.length)}</span>
        <button type="button" className="sr-enter" onClick={onEnter}>
          入场 <span aria-hidden="true">↓</span>
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 1 · 胶片                                                            */
/* ------------------------------------------------------------------ */

type FilmCell =
  | { kind: "leader"; key: string; reel: number }
  | { kind: "frame"; key: string; reel: number; still: HomeStill; number: number };

// One continuous film: each reel opens with a leader, then its frames, numbered like a print's edge.
const FILM: FilmCell[] = (() => {
  const cells: FilmCell[] = [];
  let number = 0;
  homeReels.forEach((reel, r) => {
    cells.push({ kind: "leader", key: `leader-${reel.key}`, reel: r });
    reel.frames.forEach((still) => {
      number += 1;
      cells.push({ kind: "frame", key: still.id, reel: r, still, number });
    });
  });
  return cells;
})();

const edgeNumber = (n: number) => `${Math.ceil(n / 2) + 10}${n % 2 ? "" : "A"}`;

function Reels() {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const [reel, setReel] = useState(0);
  const [gate, setGate] = useState<HomeStill>(homeReels[0].frames[0]);
  const current = homeReels[reel];

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    const track = trackRef.current;
    const strip = stripRef.current;
    if (!section || !pin || !track || !strip) return;
    const cells = Array.from(strip.querySelectorAll<HTMLElement>(".sr-cell"));
    let gateIndex = -1;

    // Each cell knows how far it is from the gate (the middle of the screen):
    // --off is signed, --dist unsigned, --dev is how "developed" (lit, in colour) it is.
    let pending = 0;
    const measure = () => {
      pending = 0;
      const mid = window.innerWidth / 2;
      const reach = Math.max(window.innerWidth * 0.62, 480);
      let nearest = -1;
      let nearestDist = Infinity;
      cells.forEach((cell, i) => {
        // The cell box itself is never transformed (its inner body is), so this reads true layout.
        const rect = cell.getBoundingClientRect();
        const centre = rect.left + rect.width / 2;
        const off = (centre - mid) / reach;
        const dist = Math.min(1.4, Math.abs(off));
        const v = Math.max(0, 1 - dist);
        cell.style.setProperty("--off", Math.max(-1.4, Math.min(1.4, off)).toFixed(4));
        cell.style.setProperty("--dist", dist.toFixed(4));
        cell.style.setProperty("--dev", (v * v * (3 - 2 * v)).toFixed(3));
        if (Math.abs(centre - mid) < nearestDist) {
          nearestDist = Math.abs(centre - mid);
          nearest = i;
        }
      });
      if (nearest !== gateIndex && nearest >= 0) {
        cells[gateIndex]?.classList.remove("is-gate");
        cells[nearest].classList.add("is-gate");
        gateIndex = nearest;
        const cell = FILM[nearest];
        setReel(cell.reel);
        if (cell.kind === "frame") setGate(cell.still);
      }
    };
    const requestMeasure = () => {
      if (!pending) pending = requestAnimationFrame(measure);
    };

    const mm = gsap.matchMedia();
    mm.add("(min-width: 720px) and (prefers-reduced-motion: no-preference)", () => {
      section.classList.add("is-pinned");
      // Fast scrolling drags the film: it skews with speed and settles when the scroll stops.
      const skewTo = gsap.quickTo(track, "skewX", { duration: 0.5, ease: "power3.out" });
      const distance = () => Math.max(0, strip.scrollWidth - window.innerWidth);
      const tween = gsap.to(strip, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          pin,
          start: "top top",
          // Sideways travel runs a little faster than the scroll that drives it.
          end: () => `+=${Math.round(distance() * 0.7)}`,
          scrub: 0.9,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (progressRef.current) progressRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`;
            skewTo(gsap.utils.clamp(-7, 7, self.getVelocity() / -380));
          },
          onScrubComplete: () => skewTo(0),
        },
      });
      gsap.ticker.add(requestMeasure);
      return () => {
        gsap.ticker.remove(requestMeasure);
        tween.scrollTrigger?.kill();
        tween.kill();
        gsap.set([strip, track], { clearProps: "transform" });
        section.classList.remove("is-pinned");
      };
    });

    // Without pinning the strip is a native horizontal scroller.
    strip.addEventListener("scroll", requestMeasure, { passive: true });
    window.addEventListener("scroll", requestMeasure, { passive: true });
    window.addEventListener("resize", requestMeasure);
    requestMeasure();
    return () => {
      mm.revert();
      cancelAnimationFrame(pending);
      strip.removeEventListener("scroll", requestMeasure);
      window.removeEventListener("scroll", requestMeasure);
      window.removeEventListener("resize", requestMeasure);
    };
  }, []);

  return (
    <section ref={sectionRef} id="reels" className="sr-reels" aria-labelledby="reels-title">
      <div ref={pinRef} className="sr-reels__pin">
        {/* The frame in the gate, thrown large and soft onto the wall behind the film. */}
        <div className="sr-projection" aria-hidden="true">
          <img key={gate.id} src={gate.src} alt="" width={gate.width} height={gate.height} decoding="async" />
        </div>

        <header className="sr-reels__head">
          <p className="sr-kicker">01 · 胶片</p>
          <h2 id="reels-title" className="sr-section-title">有些夜晚，<br />只是看完了一部电影。</h2>
          <p className="sr-reels__counter" aria-hidden="true">
            <span>REEL</span> <strong>{pad(reel + 1)}</strong> <span>/ {pad(homeReels.length)}</span>
          </p>
        </header>

        <div ref={trackRef} className="sr-track">
          <div className="sr-gate" aria-hidden="true"><i /><i /><i /><i /></div>
          <div ref={stripRef} className="sr-strip" aria-hidden="true">
            {FILM.map((cell) => {
              const note = homeReels[cell.reel];
              return (
                <Link key={cell.key} href={`/notes/${note.slug}`} tabIndex={-1}
                  className={`sr-cell sr-cell--${cell.kind}`}>
                  <span className="sr-cell__body">
                  <span className="sr-edge sr-edge--top">
                    {cell.kind === "leader" ? `REEL ${pad(cell.reel + 1)}` : "ZHANBO 2026"}
                    <span>{cell.kind === "frame" ? "◂" : "▬▬"}</span>
                  </span>
                  {cell.kind === "leader" ? (
                    <span className="sr-leader">
                      <svg viewBox="0 0 100 100" aria-hidden="true">
                        <circle cx="50" cy="50" r="40" />
                        <circle cx="50" cy="50" r="32" />
                        <path d="M50 2v96M2 50h96" />
                      </svg>
                      <strong>{pad(cell.reel + 1)}</strong>
                      <small>{dot(note.date)}</small>
                    </span>
                  ) : (
                    <span className="sr-frame">
                      <img src={cell.still.src} alt="" width={cell.still.width} height={cell.still.height}
                        loading="lazy" decoding="async" draggable={false}
                        style={{ aspectRatio: `${cell.still.width} / ${cell.still.height}` }} />
                    </span>
                  )}
                  <span className="sr-edge sr-edge--bottom">
                    {cell.kind === "frame" ? `▸ ${edgeNumber(cell.number)}` : "LEADER"}
                  </span>
                  </span>
                </Link>
              );
            })}
            <span className="sr-strip__tail">END OF REELS</span>
          </div>
        </div>

        <div className="sr-subtitle">
          <p className="sr-subtitle__meta" aria-hidden="true">
            REEL {pad(reel + 1)} — {dot(current.date)}
          </p>
          <Link key={current.key} href={`/notes/${current.slug}`} className="sr-subtitle__line">
            {current.line}
            <span className="sr-subtitle__go" aria-hidden="true">看这条动态 ↗</span>
          </Link>
        </div>

        <div className="sr-reels__progress" aria-hidden="true"><span ref={progressRef} /></div>

        <ol className="sr-visually-hidden" aria-label="胶片里的动态">
          {homeReels.map((item, r) => (
            <li key={item.key}>
              <Link href={`/notes/${item.slug}`}>第 {r + 1} 卷，{dot(item.date)}：{item.line}</Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2 · 灯箱                                                            */
/* ------------------------------------------------------------------ */

type Placement = { fx: number; fy: number; r: number };

// Deterministic scatter: a loose grid with jitter, so server and client agree.
// Narrow screens show only the first NARROW_PRINTS prints (see screening.css), in two columns.
const NARROW_PRINTS = 8;
const narrowQuery = "(max-width: 720px)";

function scatter(count: number, cols = 5, visible = count): Placement[] {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const rows = Math.ceil(visible / cols);
  return Array.from({ length: count }, (_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return {
      fx: Math.min(1, Math.max(0, (col + 0.15 + rand() * 0.7) / cols * 1.04 - 0.02)),
      fy: Math.min(1, Math.max(0, (row + 0.1 + rand() * 0.8) / rows)),
      r: (rand() - 0.5) * 16,
    };
  });
}

function placeStyle(p: Placement): CSSProperties {
  return {
    left: `calc(${p.fx.toFixed(4)} * (100% - var(--pw)))`,
    top: `calc(${p.fy.toFixed(4)} * (100% - var(--ph)))`,
    "--r": `${p.r.toFixed(2)}deg`,
  } as CSSProperties;
}

const INITIAL_PLACES = scatter(tableStills.length);
const layoutFor = (narrow: boolean) =>
  narrow ? scatter(tableStills.length, 2, NARROW_PRINTS) : scatter(tableStills.length);

function LightTable() {
  const boardRef = useRef<HTMLDivElement>(null);
  const places = useRef<Placement[]>(INITIAL_PLACES.map((p) => ({ ...p })));
  const z = useRef(tableStills.length + 1);
  const drag = useRef<{ el: HTMLElement; index: number; startX: number; startY: number; fx: number; fy: number; moved: boolean } | null>(null);
  const [touched, setTouched] = useState(false);

  const apply = (el: HTMLElement, p: Placement) => {
    const style = placeStyle(p);
    el.style.left = String(style.left);
    el.style.top = String(style.top);
  };

  const lift = (el: HTMLElement) => {
    z.current += 1;
    el.style.zIndex = String(z.current);
  };

  const onPointerDown = (index: number) => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    lift(el);
    el.classList.add("is-held");
    drag.current = { el, index, startX: event.clientX, startY: event.clientY, fx: places.current[index].fx, fy: places.current[index].fy, moved: false };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current;
    const board = boardRef.current;
    if (!state || !board) return;
    const rangeX = board.clientWidth - state.el.offsetWidth;
    const rangeY = board.clientHeight - state.el.offsetHeight;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) state.moved = true;
    const p = places.current[state.index];
    p.fx = Math.min(1, Math.max(0, state.fx + (rangeX > 0 ? dx / rangeX : 0)));
    p.fy = Math.min(1, Math.max(0, state.fy + (rangeY > 0 ? dy / rangeY : 0)));
    apply(state.el, p);
    if (state.moved && !touched) setTouched(true);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (!state) return;
    state.el.classList.remove("is-held");
    if (state.el.hasPointerCapture(event.pointerId)) state.el.releasePointerCapture(event.pointerId);
    drag.current = null;
  };

  const onKeyDown = (index: number) => (event: ReactKeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? 0.08 : 0.025;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const p = places.current[index];
    p.fx = Math.min(1, Math.max(0, p.fx + move[0]));
    p.fy = Math.min(1, Math.max(0, p.fy + move[1]));
    lift(event.currentTarget);
    apply(event.currentTarget, p);
    setTouched(true);
  };

  // Deal the prints back into the scattered layout for the current screen width.
  const deal = useCallback((animate: boolean) => {
    const board = boardRef.current;
    if (!board) return;
    places.current = layoutFor(window.matchMedia(narrowQuery).matches);
    if (animate) board.classList.add("is-tidying");
    board.querySelectorAll<HTMLElement>(".sr-print").forEach((el, i) => {
      apply(el, places.current[i]);
      el.style.zIndex = String(i + 1);
    });
    z.current = tableStills.length + 1;
    if (animate) window.setTimeout(() => board.classList.remove("is-tidying"), 700);
    setTouched(false);
  }, []);

  // Re-deal when switching between the wide and narrow layouts.
  useEffect(() => {
    const query = window.matchMedia(narrowQuery);
    const onChange = () => deal(false);
    if (query.matches) deal(false);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [deal]);

  return (
    <section id="table" className="sr-table" aria-labelledby="table-title">
      <header className="sr-table__head">
        <p className="sr-kicker">02 · 灯箱</p>
        <h2 id="table-title" className="sr-section-title">把画面摊在桌上，<br />像在找某一帧。</h2>
        <p className="sr-table__hint">拖动照片，把喜欢的那张放到最上面。</p>
        <button type="button" className="sr-tidy" onClick={() => deal(true)} disabled={!touched}>整理桌面</button>
      </header>
      <div ref={boardRef} className="sr-board">
        {tableStills.map((still: HomeStill, i) => (
          <figure key={still.id} className="sr-print" tabIndex={0}
            aria-label={`${still.line}（${dot(still.date)}）。可用方向键移动`}
            style={{ ...placeStyle(INITIAL_PLACES[i]), zIndex: i + 1 }}
            onPointerDown={onPointerDown(i)} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown(i)} onFocus={(event) => lift(event.currentTarget)}>
            <img src={still.small} alt="" width={still.width} height={still.height} loading="lazy" decoding="async" draggable={false}
              style={{ aspectRatio: `${still.width} / ${still.height}` }} />
            <figcaption>
              <time dateTime={still.date}>{dot(still.date)}</time>
              <span>{still.line}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3 · 片尾                                                            */
/* ------------------------------------------------------------------ */

function Credits({ journal, noteCount }: { journal?: HomeJournalEntry; noteCount: number }) {
  const sectionRef = useRef<HTMLElement>(null);
  const rollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const roll = rollRef.current;
    if (!section || !roll) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      section.classList.add("is-rolling");
      const tween = gsap.fromTo(roll, { yPercent: 0, y: () => window.innerHeight * 0.85 }, {
        yPercent: -100,
        y: () => window.innerHeight * 0.3,
        ease: "none",
        scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: 0.6, invalidateOnRefresh: true },
      });
      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
        gsap.set(roll, { clearProps: "transform" });
        section.classList.remove("is-rolling");
      };
    });
    return () => mm.revert();
  }, []);

  const links = [
    { role: "动态", name: `${noteCount} 条碎片`, href: "/notes" },
    { role: "照片", name: "光停留过的地方", href: "/photos" },
    { role: "音乐", name: "深夜循环的歌", href: "/music" },
    { role: "想法", name: "还没想完的事", href: "/thoughts" },
    { role: "归档", name: "按年份排好的一切", href: "/archive" },
  ];

  return (
    <section ref={sectionRef} id="credits" className="sr-credits" aria-labelledby="credits-title">
      <div className="sr-credits__viewport">
        <div ref={rollRef} className="sr-credits__roll">
          <p className="sr-kicker">03 · 片尾</p>
          <h2 id="credits-title" className="sr-credits__title">深夜放映室</h2>
          <p className="sr-credits__presented">A private screening by zhanbo.art</p>

          <dl className="sr-credits__list">
            <div>
              <dt>日志</dt>
              <dd>
                {journal ? (
                  <Link href={`/journal/${journal.slug}`}>
                    {journal.title}
                    <small>{dot(journal.date)}</small>
                  </Link>
                ) : (
                  <Link href="/journal">写下来，是为了不再遗忘</Link>
                )}
              </dd>
            </div>
            {links.map((link) => (
              <div key={link.href}>
                <dt>{link.role}</dt>
                <dd><Link href={link.href}>{link.name}</Link></dd>
              </div>
            ))}
          </dl>

          <p className="sr-credits__note">
            画面来自某些深夜看过的电影，<br />片名和当时的想法都留在<Link href="/notes">动态</Link>里。
          </p>
          <p className="sr-credits__end">完</p>
          <p className="sr-credits__sign">zhanbo.art · 2026</p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

export default function ScreeningRoom({ journal, noteCount, lenisRef }: ScreeningRoomProps) {
  const scrollTo = (selector: string) => {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) return;
    const lenis = lenisRef.current;
    if (lenis && !prefersReducedMotion()) lenis.scrollTo(target, { duration: 1.6 });
    else target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  return (
    <div className="sr" id="top">
      <Hero onEnter={() => scrollTo("#reels")} />
      <Reels />
      <LightTable />
      <Credits journal={journal} noteCount={noteCount} />

      <div className="sr-grain" aria-hidden="true" />
      <header className="sr-chrome">
        <a className="sr-mark" href="#top" aria-label="回到顶部" onClick={(event) => { event.preventDefault(); scrollTo("#top"); }}>
          z<i>.</i>
        </a>
        <nav className="sr-chapters" aria-label="章节">
          <a href="#reels" onClick={(event) => { event.preventDefault(); scrollTo("#reels"); }}>胶片</a>
          <a href="#table" onClick={(event) => { event.preventDefault(); scrollTo("#table"); }}>灯箱</a>
          <a href="#credits" onClick={(event) => { event.preventDefault(); scrollTo("#credits"); }}>片尾</a>
        </nav>
        <div className="sr-chrome__actions">
          <ThemeToggle variant="minimal" />
          <Link className="sr-menu" href="/menu">{navigationConfig.menuLabel}</Link>
        </div>
      </header>
    </div>
  );
}
