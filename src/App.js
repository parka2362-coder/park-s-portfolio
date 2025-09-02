import { useEffect, useRef, useState } from 'react';
import './App.css';
import project01Img04 from './project-01.png';
import project01Img05 from './project-01-05.png';
import project01Img06 from './project-01-06.png';
import project01Img07 from './project-01-07.png';

function App() {
  // Simple in-app routing between '/' and '/next'
  const [route, setRoute] = useState(() => window.location.pathname || '/');
  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Transition layer that simulates scroll-like motion between pages
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionDir, setTransitionDir] = useState('forward'); // 'forward' | 'back'
  const [transitionActive, setTransitionActive] = useState(false); // toggles CSS transform
  // Project open transition (expanding white band)
  const [isProjectTransitioning, setIsProjectTransitioning] = useState(false);
  const [projectBand, setProjectBand] = useState({ top: 0, height: 0, bottom: 0 });
  const [projectBandActive, setProjectBandActive] = useState(false);
  const [projectTarget, setProjectTarget] = useState(null);
  const projectNavDoneRef = useRef(false);

  const titleRef = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [phase, setPhase] = useState('free'); // 'free' | 'merging' | 'burst'
  const [isHover, setIsHover] = useState(false);
  const [glowSpeed, setGlowSpeed] = useState('fast'); // 'fast' | 'slow'
  // Cursor color control via CSS variable --cursor (h s l)
  const DEFAULT_CURSOR = '190 100% 60%';
  const rootRef = useRef(null);
  const colorTweenRef = useRef({
    raf: 0,
    start: 0,
    duration: 1400, // ms per transition while hovering
    hover: false,
    from: { h: 190, s: 100, l: 60 },
    to: { h: 190, s: 100, l: 60 },
    current: { h: 190, s: 100, l: 60 },
  });
  const scrollLockedRef = useRef(true);
  const [showScrollButton, setShowScrollButton] = useState(true);
  // Only used on home route; next page is a simple static page
  const lockTopBoundaryRef = useRef(null);
  // Project registry and simple navigator
  const projects = [
    { slug: '01', title: 'Project 01', label: 'Project 01', description: '프로젝트 01에 대한 설명입니다.' },
    { slug: '02', title: 'Project 02', label: 'Project 02', description: '프로젝트 02에 대한 설명입니다.' },
    { slug: '03', title: 'Project 03', label: 'Project 03', description: '프로젝트 03에 대한 설명입니다.' },
    { slug: '04', title: 'Project 04', label: 'Project 04', description: '프로젝트 04에 대한 설명입니다.' },
    { slug: '05', title: 'Project 05', label: 'Project 05', description: '프로젝트 05에 대한 설명입니다.' },
  ];
  const projectsNormalized = projects.map((p) => {
    if (p.slug === '01') return { ...p, title: '이음을 위한 공유', label: '이음을 위한 공유' };
    if (p.slug === '02') return { ...p, title: 'Arte Kids Park 제주', label: 'Arte Kids Park 제주' };
    if (p.slug === '03') return { ...p, title: ' Arte Museum Gangneung, Yeosu  <Garden>', label: ' Arte Museum Gangneung, Yeosu  <Garden>' };
    return p;
  });
  // Display mapping to normalize names across index/detail
  const projectsDisplay = projects.map((p) => {
    if (p.slug === '01') return { ...p, title: '이음을 위한 공유', label: '이음을 위한 공유', description: '' };
    if (p.slug === '02') return { ...p, title: 'Arte Kids Park 제주', label: 'Arte Kids Park 제주' };
    if (p.slug === '03') return { ...p, title: ' Arte Museum Gangneung, Yeosu  <Garden>', label: ' Arte Museum Gangneung, Yeosu  <Garden>' };
    return p;
  });
  const goTo = (path) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
  };

  const handleOpenProject = (slug, evt) => {
    projectNavDoneRef.current = false;
    try {
      const el = evt && evt.currentTarget ? evt.currentTarget : null;
      if (el) {
        const rect = el.getBoundingClientRect();
        const bottom = Math.max(0, window.innerHeight - (rect.top + rect.height));
        setProjectBand({ top: rect.top, height: rect.height, bottom });
      } else {
        const top = Math.max(0, window.innerHeight / 2 - 20);
        const height = 40;
        const bottom = Math.max(0, window.innerHeight - (top + height));
        setProjectBand({ top, height, bottom });
      }
    } catch (_e) {
      const top = Math.max(0, window.innerHeight / 2 - 20);
      const height = 40;
      const bottom = Math.max(0, window.innerHeight - (top + height));
      setProjectBand({ top, height, bottom });
    }
    setProjectTarget(slug);
    setIsProjectTransitioning(true);
    requestAnimationFrame(() => setProjectBandActive(true));
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  };
  const correctingRef = useRef(false);
  // Dynamic trail density based on cursor speed
  const MIN_TRAIL = 24;
  const MAX_TRAIL = 72;
  const [trailCount, setTrailCount] = useState(28);
  const trailCountRef = useRef(trailCount);
  const trailRefs = useRef([]);
  const trailPositions = useRef(Array.from({ length: 28 }, () => ({ x: 0, y: 0 })));
  const rafRef = useRef(0);
  const posRef = useRef(pos);
  const phaseRef = useRef(phase);
  const trailVisibleRef = useRef(true);
  const lastMoveRef = useRef(null);
  const speedEmaRef = useRef(0);
  const lastCountUpdateRef = useRef(0);

  useEffect(() => {
    trailCountRef.current = trailCount;
  }, [trailCount]);

  useEffect(() => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    setPos({ x: cx, y: cy });
    // Reset all trail points to center with current count
    trailPositions.current = Array.from({ length: trailCountRef.current }, () => ({ x: cx, y: cy }));

    // Start RAF loop for trailing ghosts
    const step = () => {
      const target = posRef.current; // main sphere target
      const arr = trailPositions.current;

      for (let i = 0; i < arr.length; i++) {
        const prev = i === 0 ? target : arr[i - 1];
        const p = arr[i];
        const total = arr.length || 1;
        const t = total > 1 ? i / (total - 1) : 0; // 0..1
        const follow = Math.max(0.2, 0.42 - (0.42 - 0.2) * t); // distribute evenly across count
        p.x += (prev.x - p.x) * follow;
        p.y += (prev.y - p.y) * follow;

        const el = trailRefs.current[i];
        if (el) {
          const baseSize = 14;
          const offset = baseSize / 2;
          const depth = total > 1 ? i / (total - 1) : 0;
          const fade = 0.95 * (1 - Math.pow(depth, 0.82));
          const ph = phaseRef.current;
          const mergeScale = ph === 'merging' ? 0.01 : ph === 'burst' ? 0.25 : 1;
          const scale = mergeScale * (0.85 - depth * 0.6);
          el.style.transform = `translate3d(${p.x - offset}px, ${p.y - offset}px, 0) scale(${scale})`;
          const visible = trailVisibleRef.current ? 1 : 0;
          el.style.opacity = String(visible * fade * (ph === 'merging' ? 0.5 : 1));
        }
      }

      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);

    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  // Lock native scrolling on the home route only
  useEffect(() => {
    if (route !== '/') return;
    scrollLockedRef.current = true;
    const prevent = (e) => {
      if (scrollLockedRef.current) {
        e.preventDefault();
        return false;
      }
    };
    const onKey = (e) => {
      if (!scrollLockedRef.current) return;
      const keys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
      if (keys.includes(e.key)) {
        e.preventDefault();
      }
    };
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    window.addEventListener('wheel', prevent, { passive: false });
    window.addEventListener('touchmove', prevent, { passive: false });
    window.addEventListener('keydown', onKey, { passive: false });
    return () => {
      window.removeEventListener('wheel', prevent);
      window.removeEventListener('touchmove', prevent);
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [route]);
  // No native scroll sections anymore; next page is a new route.

  // Prevent scrolling on the index ("/next") route as well
  useEffect(() => {
    if (route !== '/next') return;
    const prevent = (e) => { e.preventDefault(); return false; };
    const onKey = (e) => {
      const keys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
      if (keys.includes(e.key)) e.preventDefault();
    };
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    window.addEventListener('wheel', prevent, { passive: false });
    window.addEventListener('touchmove', prevent, { passive: false });
    window.addEventListener('keydown', onKey, { passive: false });
    return () => {
      window.removeEventListener('wheel', prevent);
      window.removeEventListener('touchmove', prevent);
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    };
  }, [route]);

  // Allow scrolling on project routes
  const scrollbarSuppressRef = useRef({ until: 0 });
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  useEffect(() => {
    if (!/^\/project\//.test(route)) return;
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    // Ensure project pages start at the very top to avoid visual jump
    // and suppress the auto-scroll-induced scrollbar flash.
    scrollbarSuppressRef.current.until = nowMs() + 300;
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });
    return () => {};
  }, [route]);

  // Inject images for project 01 to avoid cropping and enable stacking with scroll
  useEffect(() => {
    if (false && route === '/project/01') {
      const container = document.querySelector('.project-page .project-content');
      if (container) {
        // If we've already injected, skip
        const already = container.querySelector('img.project-image');
        if (!already) {
          while (container.firstChild) container.removeChild(container.firstChild);
          const img1 = new Image();
          img1.src = project01Img04;
          img1.alt = '이음을 위한 공유';
          img1.className = 'project-image';
          container.appendChild(img1);
          const img2 = new Image();
          img2.src = project01Img05;
          img2.alt = '페이지 05';
          img2.className = 'project-image';
          container.appendChild(img2);
        }
      }
    }
  }, [route]);

  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Helpers for HSL tweening
  const formatHsl = ({ h, s, l }) => `${Math.round((h % 360 + 360) % 360)} ${Math.round(s)}% ${Math.round(l)}%`;
  const parseHsl = (str) => {
    const [h, s, l] = String(str).split(/\s+/);
    return { h: parseFloat(h) || 0, s: parseFloat(s) || 0, l: parseFloat(l) || 0 };
  };
  const easeInOut = (t) => t * t * (3 - 2 * t); // smoothstep
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpHue = (a, b, t) => {
    let d = ((b - a + 540) % 360) - 180; // shortest path
    return (a + d * t + 360) % 360;
  };
  const setCursorVar = (hslObj) => {
    const el = rootRef.current;
    if (el) el.style.setProperty('--cursor', formatHsl(hslObj));
  };

  // Initialize CSS var to default on mount
  useEffect(() => {
    setCursorVar(parseHsl(DEFAULT_CURSOR));
    colorTweenRef.current.from = parseHsl(DEFAULT_CURSOR);
    colorTweenRef.current.to = parseHsl(DEFAULT_CURSOR);
    colorTweenRef.current.current = parseHsl(DEFAULT_CURSOR);
    return () => {
      if (colorTweenRef.current.raf) cancelAnimationFrame(colorTweenRef.current.raf);
    };
  }, []);

  // Start/stop smooth color tweening on hover
  const randomTarget = () => ({
    h: Math.floor(Math.random() * 360),
    s: 88 + Math.floor(Math.random() * 12),
    l: 52 + Math.floor(Math.random() * 12),
  });

  useEffect(() => {
    const tween = colorTweenRef.current;
    const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

    const step = () => {
      const now = nowMs();
      let t = (now - tween.start) / tween.duration;
      if (t >= 1) {
        // Snap to target, then decide next
        tween.current = tween.to;
        setCursorVar(tween.current);
        if (tween.hover) {
          tween.from = tween.current;
          tween.to = randomTarget();
          tween.start = now;
          // keep duration constant while hovering
          tween.duration = 1400;
        } else {
          // Finished easing back to default; stop
          tween.raf = 0;
          return;
        }
      } else {
        const c = {
          h: lerpHue(tween.from.h, tween.to.h, easeInOut(t)),
          s: lerp(tween.from.s, tween.to.s, easeInOut(t)),
          l: lerp(tween.from.l, tween.to.l, easeInOut(t)),
        };
        tween.current = c;
        setCursorVar(c);
      }
      tween.raf = requestAnimationFrame(step);
    };

    if (isHover) {
      // Begin continuous color morphing between random targets
      tween.hover = true;
      // Seed a fresh random start color on every hover enter
      const startColor = randomTarget();
      tween.current = startColor;
      setCursorVar(startColor);
      tween.from = startColor;
      tween.to = randomTarget();
      tween.start = nowMs();
      tween.duration = 1400; // match perceived speed, but smoothly tween
      if (!tween.raf) tween.raf = requestAnimationFrame(step);
    } else {
      // Ease back to default and stop
      tween.hover = false;
      tween.from = tween.current || parseHsl(DEFAULT_CURSOR);
      tween.to = parseHsl(DEFAULT_CURSOR);
      tween.start = nowMs();
      tween.duration = 1200; // gentle return
      if (!tween.raf) tween.raf = requestAnimationFrame(step);
    }

    return () => {
      // no-op; cleanup handled on unmount
    };
  }, [isHover]);

  const computeExitPoint = (rect, cx, cy, x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const left = rect.left;
    const right = rect.right;
    const top = rect.top;
    const bottom = rect.bottom;

    const tToRight = dx > 0 ? (right - cx) / dx : Infinity;
    const tToLeft = dx < 0 ? (left - cx) / dx : Infinity;
    const tToBottom = dy > 0 ? (bottom - cy) / dy : Infinity;
    const tToTop = dy < 0 ? (top - cy) / dy : Infinity;

    const t = Math.min(tToRight, tToLeft, tToBottom, tToTop);
    const ex = cx + dx * t;
    const ey = cy + dy * t;
    return { x: ex, y: ey };
  };

  const handleMove = (e) => {
    if (phase !== 'merging') {
      setPos({ x: e.clientX, y: e.clientY });
    }

    // If we just left hover and move now, re-enable trail and reset its positions
    if (!isHover && !trailVisibleRef.current && phaseRef.current !== 'merging') {
      trailPositions.current = trailPositions.current.map(() => ({ x: e.clientX, y: e.clientY }));
      trailVisibleRef.current = true;
    }

    if (titleRef.current) {
      const rect = titleRef.current.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      titleRef.current.style.setProperty('--mx', `${mx}px`);
      titleRef.current.style.setProperty('--my', `${my}px`);
    }

    // Measure speed and adapt trail density
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = lastMoveRef.current;
    if (last) {
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      const dt = Math.max(1, now - last.t);
      const speed = Math.hypot(dx, dy) / dt; // px per ms
      const g = 0.18; // smoothing gain
      speedEmaRef.current = speedEmaRef.current === 0 ? speed : speedEmaRef.current + g * (speed - speedEmaRef.current);

      // Map speed to desired count (0.05..2.0 px/ms -> MIN..MAX)
      const s0 = 0.05;
      const s1 = 2.0;
      const s = Math.min(Math.max(speedEmaRef.current, s0), s1);
      const k = (s - s0) / (s1 - s0); // 0..1
      const desired = Math.round(MIN_TRAIL + k * (MAX_TRAIL - MIN_TRAIL));

      // Throttle updates and avoid tiny oscillations
      if (Math.abs(desired - trailCountRef.current) >= 2 && now - lastCountUpdateRef.current > 80) {
        const currLen = trailPositions.current.length;
        if (desired > currLen) {
          const addN = desired - currLen;
          const px = posRef.current.x;
          const py = posRef.current.y;
          trailPositions.current = trailPositions.current.concat(
            Array.from({ length: addN }, () => ({ x: px, y: py }))
          );
        } else if (desired < currLen) {
          trailPositions.current = trailPositions.current.slice(0, desired);
        }
        trailCountRef.current = desired;
        setTrailCount(desired);
        lastCountUpdateRef.current = now;
      }
    }
    lastMoveRef.current = { x: e.clientX, y: e.clientY, t: now };
  };

  const handleEnter = () => {
    setGlowSpeed('fast');
    setIsHover(true);
    // Immediately hide the trail on hover
    trailVisibleRef.current = false;
    if (titleRef.current) {
      const rect = titleRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      setPos({ x: cx, y: cy });
      setPhase('merging');
    }
  };

  const handleLeave = (e) => {
    setGlowSpeed('slow');
    setIsHover(false);
    // Keep the trail hidden until the next mouse move
    trailVisibleRef.current = false;
    if (!titleRef.current || !e) {
      setPhase('free');
      if (e) setPos({ x: e.clientX, y: e.clientY });
      return;
    }

    const rect = titleRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const exitPoint = computeExitPoint(rect, cx, cy, e.clientX, e.clientY);

    // 1) Reappear at the edge near the pointer, slightly small
    setPhase('burst');
    setPos(exitPoint);

    // 2) On next frame, animate to the actual pointer position and return to free state
    requestAnimationFrame(() => {
      setPos({ x: e.clientX, y: e.clientY });
      setPhase('free');
    });
  };

  const sphereClass = `cursor-sphere${phase === 'merging' ? ' merge' : ''}`;
  const titleClass = `glow-title ${glowSpeed}${isHover ? ' hovering' : ''}`;

  const scale = phase === 'merging' ? 0.01 : phase === 'burst' ? 0.3 : 1;
  const sphereStyle = {
    transform: `translate3d(${pos.x - 10}px, ${pos.y - 10}px, 0) scale(${scale})`,
  };

  const startRouteTransition = (dir) => {
    // During transition, show the overlay stack and animate
    setTransitionDir(dir);
    setIsTransitioning(true);
    // allow next tick so initial transform applies before activating
    requestAnimationFrame(() => setTransitionActive(true));
    // Keep scroll locked during transition to prevent flicker
    scrollLockedRef.current = true;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  };

  const handleGoNext = () => {
    setShowScrollButton(false);
    startRouteTransition('forward');
  };

  const handleGoBack = () => {
    startRouteTransition('back');
  };

  // Helper components used in normal render and transition layer
  const HeroContent = (
    <section className="app-fullscreen hero">
      <h1
        ref={titleRef}
        className={titleClass}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
      >
        GRAPHIC DESIGNER<br />
        PORTFOLIO
      </h1>
    </section>
  );

  // Static version for transition overlay (no refs or handlers)
  const HeroStatic = (
    <section className="app-fullscreen hero">
      <h1 className="glow-title">
        GRAPHIC DESIGNER<br />
        PORTFOLIO
      </h1>
    </section>
  );

  // Repeat label track for hover marquee
  const renderMarqueeTrack = (text) => (
    <span className="flow-track">
      <span>{text}</span><span>{text}</span><span>{text}</span><span>{text}</span>
      <span>{text}</span><span>{text}</span><span>{text}</span><span>{text}</span>
      <span>{text}</span><span>{text}</span><span>{text}</span><span>{text}</span>
    </span>
  );

  // Override index labels where needed without changing underlying data
  const projectsForIndex = projects.map((p) =>
    p.slug === '01' ? { ...p, label: '이음을 위한 공유' } : p
  );

  const renderIndexTitle = (text, spacingMap = {}) => (
    <h2 className="index-title" aria-label={text}>
      {text.split('').map((ch, i) => (
        <span
          key={i}
          className="index-char"
          style={spacingMap[i] ? { ['--char-space']: spacingMap[i] } : undefined}
        >
          {ch}
        </span>
      ))}
    </h2>
  );
  const indexTitleSpacing = {1:'0.05em', 2:'0.05em'};

  const NextPage = (
    <section className="app-fullscreen next-page">
      <button type="button" className="back-button" aria-label="Back to home" onClick={handleGoBack}>
        ?댁쟾 ?섏씠吏濡??뚯븘媛湲?      </button>
      <div className="index-page" role="region" aria-label="Project index">
        {renderIndexTitle('INDEX', indexTitleSpacing)}
        <nav className="flow-menu" aria-label="Projects">
          <button className="flow-item" type="button">
  <span className="flow-static">이음의 공유</span>
  <span className="flow-label" aria-hidden="true">
    <span className="flow-track">
      <span>이음의 공유</span><span>이음의 공유</span><span>이음의 공유</span><span>이음의 공유</span>
      <span>이음의 공유</span><span>이음의 공유</span><span>이음의 공유</span><span>이음의 공유</span>
      <span>이음의 공유</span><span>이음의 공유</span><span>이음의 공유</span><span>이음의 공유</span>
    </span>
  </span>
</button>
          <button className="flow-item" type="button">
            <span className="flow-static">Project 02</span>
            <span className="flow-label" aria-hidden="true">
              <span className="flow-track">
                <span>Project 02</span><span>Project 02</span><span>Project 02</span><span>Project 02</span>
                <span>Project 02</span><span>Project 02</span><span>Project 02</span><span>Project 02</span>
                <span>Project 02</span><span>Project 02</span><span>Project 02</span><span>Project 02</span>
              </span>
            </span>
          </button>
          <button className="flow-item" type="button">
            <span className="flow-static">Project 03</span>
            <span className="flow-label" aria-hidden="true">
              <span className="flow-track">
                <span>Project 03</span><span>Project 03</span><span>Project 03</span><span>Project 03</span>
                <span>Project 03</span><span>Project 03</span><span>Project 03</span><span>Project 03</span>
                <span>Project 03</span><span>Project 03</span><span>Project 03</span><span>Project 03</span>
              </span>
            </span>
          </button>
          <button className="flow-item" type="button">
            <span className="flow-static">Project 04</span>
            <span className="flow-label" aria-hidden="true">
              <span className="flow-track">
                <span>Project 04</span><span>Project 04</span><span>Project 04</span><span>Project 04</span>
                <span>Project 04</span><span>Project 04</span><span>Project 04</span><span>Project 04</span>
                <span>Project 04</span><span>Project 04</span><span>Project 04</span><span>Project 04</span>
              </span>
            </span>
          </button>
          <button className="flow-item" type="button">
            <span className="flow-static">Project 05</span>
            <span className="flow-label" aria-hidden="true">
              <span className="flow-track">
                <span>Project 05</span><span>Project 05</span><span>Project 05</span><span>Project 05</span>
                <span>Project 05</span><span>Project 05</span><span>Project 05</span><span>Project 05</span>
                <span>Project 05</span><span>Project 05</span><span>Project 05</span><span>Project 05</span>
              </span>
            </span>
          </button>
        </nav>
      </div>
    </section>
  );

  // New index page view with clickable projects
  const NextPageView = (
    <section className="app-fullscreen next-page">
      <button type="button" className="back-button" aria-label="Back to home" onClick={handleGoBack}></button>
      <div className="index-page" role="region" aria-label="Project index">
        {renderIndexTitle('INDEX', indexTitleSpacing)}
        <nav className="flow-menu" aria-label="Projects">
          {projectsDisplay.map((p) => (
            <button
              key={p.slug}
              className="flow-item"
              type="button"
              aria-label={`${p.title} 열기`}
              onClick={(e) => handleOpenProject(p.slug, e)}
            >
              <span className="flow-static">{p.label}</span>
              <span className="flow-label" aria-hidden="true">{renderMarqueeTrack(p.label)}</span>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );

  // Resolve project and render project page
  const currentProject = (() => {
    const m = route.match(/^\/project\/([^/]+)$/);
    if (!m) return null;
    const slug = decodeURIComponent(m[1]);
    return projectsDisplay.find((p) => p.slug === slug) || { slug, title: slug, label: slug, description: '' };
  })();

  // Project page view with image stack for slug-01
  const ProjectPage2 = currentProject && (
    <section className={`app-fullscreen project-page slug-${currentProject.slug}`}>
      <button type="button" className="back-button" aria-label="Back to index" onClick={() => goTo('/next')}></button>
      <div className="project-content" role="region" aria-label={`${currentProject.title} 상세`}>
        {currentProject.slug === '01' ? (
          <>
            <img className="project-image" src={project01Img04} alt={currentProject.title} />
            <img className="project-image" src={project01Img05} alt="페이지 05" />
            <img className="project-image" src={project01Img06} alt="페이지 06" />
            <img className="project-image" src={project01Img07} alt="페이지 07" />
          </>
        ) : (
          <>
            <h2 className="project-title">{currentProject.title}</h2>
            <p className="project-desc">{currentProject.description || '프로젝트 상세 내용이 준비 중입니다.'}</p>
          </>
        )}
      </div>
    </section>
  );

  const ProjectPage = currentProject && (
    <section className={`app-fullscreen project-page ${currentProject ? `slug-${currentProject.slug}` : ''}`}>
      <button type="button" className="back-button" aria-label="Back to index" onClick={() => goTo('/next')}></button>
      <div className="project-content" role="region" aria-label={`${currentProject.title} 세부 페이지`}>
        <h2 className="project-title">{currentProject.title}</h2>
        <p className="project-desc">{currentProject.description || '프로젝트 상세 내용이 준비 중입니다.'}</p>
      </div>
    </section>
  );

  // Lightweight custom scrollbar shown on project pages
  const Scrollbar = ({ suppressRef }) => {
    const trackRef = useRef(null);
    const [thumb, setThumb] = useState({ top: 0, height: 40, ready: false });
    const rafRef = useRef(0);
    const hideTimerRef = useRef(0);
    const [active, setActive] = useState(false);
    const hoveringRef = useRef(false);
    const draggingRef = useRef(false);
    const dragOffsetRef = useRef(0);

    useEffect(() => {
      const measure = () => {
        const track = trackRef.current;
        if (!track) return;
        const trackH = track.clientHeight;
        const doc = document.documentElement;
        const body = document.body;
        const scrollTop = doc.scrollTop || body.scrollTop || 0;
        const scrollHeight = Math.max(doc.scrollHeight, body.scrollHeight || 0);
        const viewport = window.innerHeight || trackH;
        const content = Math.max(1, scrollHeight - viewport);
        const ratio = scrollHeight > 0 ? viewport / scrollHeight : 1;
        const th = Math.max(40, Math.min(trackH, Math.round(trackH * ratio)));
        const prog = content > 0 ? scrollTop / content : 0;
        const top = Math.round((trackH - th) * prog);
        setThumb({ top, height: th, ready: content > 1 });
      };

      const onScroll = () => {
        if (rafRef.current) return;
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = 0;
          measure();
          // show while user is scrolling, unless suppressed (e.g., route-entry snap)
          const sup = suppressRef && suppressRef.current ? suppressRef.current.until : 0;
          if (!sup || nowMs() > sup) {
            setActive(true);
            if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
            hideTimerRef.current = setTimeout(() => setActive(false), 1000);
          }
        });
      };
      const onResize = onScroll;
      measure();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize);
      const t = setTimeout(measure, 0);
      return () => {
        clearTimeout(t);
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onResize);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = 0;
      };
    }, []);

    const scheduleHide = () => {
      if (draggingRef.current || hoveringRef.current) return;
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => setActive(false), 1000);
    };

    const handleEnter = () => {
      hoveringRef.current = true;
      setActive(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };

    const handleLeave = () => {
      hoveringRef.current = false;
      scheduleHide();
    };

    const handleClick = (e) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const trackH = rect.height;
      const top = Math.max(0, Math.min(trackH - thumb.height, y - thumb.height / 2));
      const prog = trackH > thumb.height ? top / (trackH - thumb.height) : 0;
      const doc = document.documentElement;
      const body = document.body;
      const scrollHeight = Math.max(doc.scrollHeight, body.scrollHeight || 0);
      const viewport = window.innerHeight;
      const content = Math.max(1, scrollHeight - viewport);
      window.scrollTo({ top: prog * content, behavior: 'smooth' });
      setActive(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      scheduleHide();
    };

    const handleThumbMouseDown = (e) => {
      e.preventDefault();
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const y = e.clientY - rect.top;
      dragOffsetRef.current = y - thumb.top;
      draggingRef.current = true;
      setActive(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);

      const onMove = (ev) => {
        const tr = trackRef.current;
        if (!tr) return;
        const r = tr.getBoundingClientRect();
        const trackH = r.height;
        const y2 = ev.clientY - r.top;
        const newTop = Math.max(0, Math.min(trackH - thumb.height, y2 - dragOffsetRef.current));
        const prog = trackH > thumb.height ? newTop / (trackH - thumb.height) : 0;
        const doc = document.documentElement;
        const body = document.body;
        const scrollHeight = Math.max(doc.scrollHeight, body.scrollHeight || 0);
        const viewport = window.innerHeight;
        const content = Math.max(1, scrollHeight - viewport);
        window.scrollTo({ top: prog * content, behavior: 'auto' });
        // update visual immediately to reduce perceived lag
        setThumb((t) => ({ ...t, top: Math.round(newTop) }));
      };

      const onUp = () => {
        draggingRef.current = false;
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        scheduleHide();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    };

    return (
      <div className={`scrollbar ${thumb.ready && active ? 'visible' : 'hidden'}`} role="presentation" onMouseEnter={handleEnter} onMouseLeave={handleLeave}>
        <div className="scrollbar-track" ref={trackRef} onClick={handleClick}>
          <div className="scrollbar-thumb" onMouseDown={handleThumbMouseDown} style={{ height: `${thumb.height}px`, transform: `translateY(${thumb.top}px)` }} />
        </div>
      </div>
    );
  };

  // Root with route class for cursor behavior
  const routeType = route === '/' ? 'home' : route === '/next' ? 'next' : 'project';
  const rootClass = `app-root ${routeType}${(isTransitioning ? ' transitioning' : '') + (isProjectTransitioning ? ' transitioning-project' : '')}`;

  return (
    <div
      className={rootClass}
      ref={rootRef}
      onMouseMove={route === '/' ? handleMove : undefined}
    >
      {route === '/' && (
        <>
          {/* Trailing ghosts (fixed) */}
          {Array.from({ length: trailCount }).map((_, i) => (
            <div
              key={i}
              className="cursor-trail"
              ref={(el) => (trailRefs.current[i] = el)}
            />
          ))}
          {/* Main cursor sphere (fixed) */}
          <div className={sphereClass} style={sphereStyle} />
        </>
      )}

      {/* Route content */}
      {route === '/' ? (
        <>
          {HeroContent}
          {showScrollButton && (
            <button
              type="button"
              className="scroll-button"
              aria-label="Go to next page"
              onClick={handleGoNext}
            >
              <svg className="arrow-v" width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
                <path d="M12 20 L28 36 L44 20" fill="none" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </>
      ) : route === '/next' ? (
        NextPageView
      ) : (
        ProjectPage2
      )}

      {/* Custom right-side scrollbar (project pages only) */}
      {/^\/project\//.test(route) && (
        <Scrollbar suppressRef={scrollbarSuppressRef} />
      )}

      {/* Transition overlay simulating scroll between pages */}
      {isTransitioning && (
        <div className="route-layer" aria-hidden="true">
          <div
            className={`route-stack ${transitionDir} ${transitionActive ? 'active' : ''}`}
            onTransitionEnd={() => {
              // finalize route when animation completes
              const target = transitionDir === 'forward' ? '/next' : '/';
              if (window.location.pathname !== target) {
                window.history.pushState({}, '', target);
              }
              setRoute(target);
              setTransitionActive(false);
              setIsTransitioning(false);
              // Reset/enable home-only states
              if (target === '/') {
                setShowScrollButton(true);
                scrollLockedRef.current = true;
                document.documentElement.style.overflow = 'hidden';
                document.body.style.overflow = 'hidden';
              } else {
                // Keep index page non-scrollable as well
                scrollLockedRef.current = false;
                document.documentElement.style.overflow = 'hidden';
                document.body.style.overflow = 'hidden';
              }
            }}
          >
            {/* Top: hero (static), Bottom: next page layout */}
            <div className="route-page">{HeroStatic}</div>
            <div className="route-page">{NextPageView}</div>
          </div>
        </div>
      )}

      {/* Project transition overlay: expanding white band */}
      {isProjectTransitioning && (
        <div className="project-layer" aria-hidden="true">
          <div
            className={`project-reveal ${projectBandActive ? 'active' : ''} ${projectTarget ? `slug-${projectTarget}` : ''}`}
            style={{ ['--clip-top']: `${projectBand.top}px`, ['--clip-bottom']: `${projectBand.bottom}px` }}
            onTransitionEnd={() => {
              // If we haven't navigated yet (fallback), do it once
              if (!projectNavDoneRef.current && projectTarget) {
                projectNavDoneRef.current = true;
                const target = `/project/${projectTarget}`;
                if (window.location.pathname !== target) {
                  window.history.pushState({}, '', target);
                }
                setRoute(target);
              }
              // Always clear the overlay states
              setProjectBandActive(false);
              setIsProjectTransitioning(false);
              // Enable scrolling on project pages
              document.documentElement.style.overflow = '';
              document.body.style.overflow = '';
            }}
          >
            {projectTarget && (
              (() => {
                const op = projectsDisplay.find((p) => p.slug === projectTarget) || { title: '', description: '' };
                return (
                  <div className="project-reveal-content">
                    <h2 className="project-title">{op.title}</h2>
                    <p className="project-desc">{op.description || '프로젝트 상세 내용이 준비 중입니다.'}</p>
                    {op.slug === '01' && (
                      <>
                        <img className="project-image" src={project01Img04} alt={op.title} />
                        <img className="project-image" src={project01Img05} alt="페이지 05" />
                        <img className="project-image" src={project01Img06} alt="페이지 06" />
                        <img className="project-image" src={project01Img07} alt="페이지 07" />
                      </>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;



