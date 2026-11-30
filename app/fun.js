"use client";
// Ilustraciones y animaciones de Everest Training (SVG en línea + CSS).
import { useEffect, useRef, useState } from "react";

const BODY = "M34.17,17.03c2.14-8.8-11.7-11.71-14.78-3.25L13.92,28.81c-3.42,9.4,13.83,14.62,16.31,4.88";

/** Mosquetón. open = gatillo abierto. anim = "snap" | "swing" | null */
export function Carabiner({ open = false, color, anim = null, size = 20, className = "" }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`ico carabiner ${anim ? "anim-" + anim : ""} ${className}`} aria-hidden="true">
      <path d={BODY} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path className={`gate ${open ? "open" : ""}`} d="M34.17,17.03L30.23,33.69" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function XMark({ anim = false, size = 20 }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`ico xmark ${anim ? "anim-shake" : ""}`} aria-hidden="true">
      <path d="M13,13L35,35M35,13L13,35" fill="none" stroke="#c0392b" strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  );
}

export const YesIcon = (p) => <Carabiner color="#2f7d4a" {...p} />;
export const MaybeIcon = (p) => <Carabiner color="#b07a00" open {...p} />;

/** 2. Logo: escalador que trepa por una pared al cargar */
export function ClimberLogo() {
  return (
    <svg viewBox="0 0 40 48" width="34" height="41" className="logo" aria-hidden="true">
      <rect x="4" y="2" width="32" height="44" rx="6" fill="var(--wall)" />
      <circle cx="12" cy="12" r="2.6" fill="#e0703a" />
      <circle cx="28" cy="18" r="2.4" fill="#2f7d4a" />
      <circle cx="14" cy="28" r="2.6" fill="#3b6fb6" />
      <circle cx="27" cy="36" r="2.4" fill="#b07a00" />
      <circle cx="18" cy="41" r="2" fill="#c0392b" />
      <g className="climber">
        <circle cx="20" cy="13" r="3.2" fill="var(--ink)" />
        <path d="M20 16.5 L20 26" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
        <path className="arm-l" d="M20 18 L14 12" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
        <path className="arm-r" d="M20 18 L26 14" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
        <path className="leg-l" d="M20 26 L15 31" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
        <path className="leg-r" d="M20 26 L25 32" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** 3. Pared con cuerda que sube según cuánta gente va; bandera al llegar al grupo */
export const GROUP_SIZE = 6;
export function RopeWall({ count }) {
  const pct = Math.min(count / GROUP_SIZE, 1);
  const top = 8, bottom = 70;
  const y = bottom - (bottom - top) * pct;
  const done = count >= GROUP_SIZE;
  return (
    <div className="ropewall" title={done ? "¡Hay grupo!" : `Faltan ${GROUP_SIZE - count} para hacer grupo`}>
      <svg viewBox="0 0 36 78" width="34" height="74" aria-hidden="true">
        <rect x="6" y="6" width="24" height="68" rx="5" fill="var(--wall)" />
        <circle cx="12" cy="62" r="2" fill="#3b6fb6" />
        <circle cx="24" cy="48" r="2" fill="#e0703a" />
        <circle cx="12" cy="33" r="2" fill="#2f7d4a" />
        <circle cx="24" cy="19" r="2" fill="#b07a00" />
        <line x1="18" y1={bottom} x2="18" y2={top} stroke="var(--line)" strokeWidth="2" strokeDasharray="2 3" />
        <line className="rope" x1="18" y1={bottom} x2="18" y2={y} stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        <circle className="rope-tip" cx="18" cy={y} r="3.2" fill="var(--accent)" />
        <g className={`flag ${done ? "up" : ""}`}>
          <line x1="18" y1="8" x2="18" y2="-6" stroke="var(--ink)" strokeWidth="1.6" />
          <path d="M18 -6 L30 -2 L18 2 Z" fill="#c0392b" />
        </g>
      </svg>
      <span>{done ? "¡Grupo!" : `${Math.min(count, GROUP_SIZE)}/${GROUP_SIZE}`}</span>
    </div>
  );
}

/** 4. Confeti de presas y tiza */
const HOLD_COLORS = ["#e0703a", "#2f7d4a", "#3b6fb6", "#b07a00", "#c0392b", "#8e5bb5"];
export function Confetti({ burst }) {
  const [pieces, setPieces] = useState([]);
  useEffect(() => {
    if (!burst) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const list = Array.from({ length: 46 }, (_, i) => ({
      id: `${burst}-${i}`,
      left: Math.random() * 100,
      delay: Math.random() * 0.5,
      dur: 1.6 + Math.random() * 1.2,
      rot: Math.random() * 720 - 360,
      drift: Math.random() * 120 - 60,
      size: 8 + Math.random() * 10,
      chalk: i % 4 === 0,
      color: HOLD_COLORS[i % HOLD_COLORS.length],
      shape: i % 3,
    }));
    setPieces(list);
    const t = setTimeout(() => setPieces([]), 3400);
    return () => clearTimeout(t);
  }, [burst]);
  if (!pieces.length) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p) => (
        <span key={p.id} style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, "--rot": `${p.rot}deg`, "--drift": `${p.drift}px` }}>
          {p.chalk ? (
            <svg width={p.size} height={p.size} viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#fff" opacity="0.85" /></svg>
          ) : (
            <svg width={p.size * 1.4} height={p.size * 1.4} viewBox="0 0 20 20">
              <path d={["M3 12 C2 5 10 1 15 4 C19 7 18 15 12 17 C7 19 4 16 3 12 Z", "M2 14 L8 3 L18 8 L14 17 Z", "M10 2 C16 2 18 8 16 13 C14 18 6 18 4 13 C2 8 5 2 10 2 Z"][p.shape]} fill={p.color} />
              <circle cx="10" cy="10" r="2" fill="rgba(0,0,0,.35)" />
            </svg>
          )}
        </span>
      ))}
      <div className="confetti-msg">¡Ya sois {GROUP_SIZE}! 🎉</div>
    </div>
  );
}

/** 5. Solecito que late junto a "Hoy" */
export function TodaySun() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" className="sun" aria-hidden="true">
      <g className="rays" stroke="#e0a43a" strokeWidth="2" strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1="12" y1="2" x2="12" y2="4.5" transform={`rotate(${a} 12 12)`} />
        ))}
      </g>
      <circle className="core" cx="12" cy="12" r="5" fill="#f2b43c" />
    </svg>
  );
}

/** 6. Día vacío: escalador colgado bostezando */
export function SleepyClimber() {
  return (
    <div className="sleepy">
      <svg viewBox="0 0 60 64" width="46" height="49" aria-hidden="true">
        <line x1="30" y1="0" x2="30" y2="14" stroke="var(--accent)" strokeWidth="2" />
        <g className="hang">
          <line x1="30" y1="0" x2="30" y2="16" stroke="var(--accent)" strokeWidth="2" />
          <path d="M24 16 Q30 22 36 16" fill="none" stroke="var(--muted)" strokeWidth="2" />
          <circle cx="30" cy="27" r="6" fill="var(--card)" stroke="var(--ink)" strokeWidth="2" />
          <path d="M27 26 L29 26 M31 26 L33 26" stroke="var(--ink)" strokeWidth="1.4" strokeLinecap="round" />
          <ellipse className="yawn" cx="30" cy="30" rx="1.6" ry="1.2" fill="var(--ink)" />
          <path d="M30 33 L30 47 M30 37 L23 43 M30 37 L37 43 M30 47 L25 58 M30 47 L35 58" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </g>
        <text className="zz z1" x="42" y="22" fontSize="8" fill="var(--muted)">z</text>
        <text className="zz z2" x="47" y="14" fontSize="10" fill="var(--muted)">z</text>
      </svg>
      <span>¿Nadie trepa hoy?</span>
    </div>
  );
}

/** 7. Cresta de montaña que se dibuja al entrar en pantalla */
export function Ridge() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <svg ref={ref} className={`ridge ${seen ? "drawn" : ""}`} viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true">
      <path pathLength="1" d="M0 22 L28 16 L44 19 L70 6 L84 12 L98 9 L122 20 L150 14 L166 17 L190 2 L204 10 L216 7 L240 18 L262 13 L280 19 L300 15" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path className="snow" d="M182 6 L190 2 L197 6 L193 5 L190 7 L186 5 Z" fill="var(--accent)" />
    </svg>
  );
}

/** 8. Mosquetón girando mientras carga */
export function Loader({ text = "Cargando…" }) {
  return (
    <div className="loader" role="status">
      <Carabiner color="var(--accent)" size={30} className="spin" />
      <span>{text}</span>
    </div>
  );
}

/** 9. Los viernes: jarra de cerveza con burbujas y espuma */
export function FridayBeer() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" className="beer" aria-label="¡Viernes!" role="img">
      <g className="mug">
        <path d="M17 9.5h1.6a2.4 2.4 0 0 1 0 4.8H17" fill="none" stroke="#b07a00" strokeWidth="1.8" />
        <rect x="5" y="7.5" width="12" height="13.5" rx="2" fill="#f2b43c" stroke="#b07a00" strokeWidth="1.4" />
        <path d="M8.5 11v7M13.5 11v7" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round" />
        <circle className="bub b1" cx="8" cy="18" r=".9" fill="#fff" />
        <circle className="bub b2" cx="11" cy="19" r=".7" fill="#fff" />
        <circle className="bub b3" cx="14" cy="18.5" r=".8" fill="#fff" />
        <g className="foam" fill="#fffaf0" stroke="#e6dcc8" strokeWidth=".6">
          <circle cx="7" cy="7" r="2.6" /><circle cx="10.5" cy="5.8" r="3" /><circle cx="14.5" cy="6.6" r="2.7" />
          <path d="M14 8.5 Q15.6 9 15.3 11.2 Q14.6 12 14.2 11 Z" />
        </g>
      </g>
    </svg>
  );
}

/** 10. Reloj analógico con las agujas en la hora del evento */
export function EventClock({ time, size = 44 }) {
  const [h, m] = time.split(":").map(Number);
  const hourA = ((h % 12) + m / 60) * 30, minA = m * 6;
  return (
    <div className="evclock">
      <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden="true">
        <circle cx="22" cy="22" r="19" fill="var(--card)" stroke="var(--ink)" strokeWidth="2" />
        {[0, 90, 180, 270].map((r) => <line key={r} x1="22" y1="5" x2="22" y2="8" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" transform={`rotate(${r} 22 22)`} />)}
        <line className="hand-h" x1="22" y1="22" x2="22" y2="12.5" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" style={{ "--a": `${hourA}deg` }} />
        <line className="hand-m" x1="22" y1="22" x2="22" y2="8" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" style={{ "--a": `${minA}deg` }} />
        <circle cx="22" cy="22" r="2" fill="var(--ink)" />
      </svg>
      <b>{time}</b>
    </div>
  );
}

/** 11. Scroll de rapel: cuerda a la derecha y escalador de perfil que baja por la pared */
export function RappelScroll() {
  const fig = useRef(null), done = useRef(null), track = useRef(null);
  useEffect(() => {
    let idle;
    const update = () => {
      const t = track.current, f = fig.current;
      if (!t || !f) return;
      const H = t.clientHeight, max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / max)), y = p * (H - 46);
      f.style.transform = `translateY(${y}px)`;
      if (done.current) done.current.style.height = `${y + 20}px`;
    };
    const onScroll = () => {
      update();
      fig.current?.classList.add("moving");
      clearTimeout(idle);
      idle = setTimeout(() => fig.current?.classList.remove("moving"), 160);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);
    const ro = new ResizeObserver(update); ro.observe(document.body);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", update); ro.disconnect(); clearTimeout(idle); };
  }, []);
  const S = { stroke: "var(--ink)", strokeLinecap: "round", fill: "none", strokeWidth: 3 };
  return (
    <div className="rappel" ref={track} aria-hidden="true">
      <div className="rappel-rope" /><div className="rappel-done" ref={done} />
      <div className="rappel-fig" ref={fig}>
        <svg viewBox="0 0 48 60" width="34" height="42">
          <g className="r-body">
            <g {...S}><path className="r-legA" d="M22 34 L40 38" /><path className="r-legB" d="M22 34 L39 46" /><path d="M20 16 L22 34" /><path d="M21 21 L24 8" /></g>
            <circle cx="17" cy="13" r="5.5" fill="#f5cba7" stroke="var(--ink)" strokeWidth="1.5" />
            <path d="M11.5 12 Q16 4.5 22.5 11 Z" fill="var(--accent)" stroke="var(--ink)" strokeWidth="1.2" />
            <rect x="18" y="28" width="8" height="5" rx="2" fill="var(--accent)" transform="rotate(10 22 30)" />
            <path d="M10 20 Q6 26 10 31 L16 30 L15 20Z" fill="#3b6fb6" />
          </g>
        </svg>
      </div>
    </div>
  );
}

/** 12. Tarjeta en directo: magnesio (0-15 min), cordada (15 min - 2 h) y cervezas (después) */
const lvRot = (a, b, cx, cy, dur, delay = 0) => (
  <animateTransform attributeName="transform" type="rotate" values={`${a} ${cx} ${cy};${b} ${cx} ${cy};${a} ${cx} ${cy}`} keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur={`${dur}s`} begin={`${delay}s`} repeatCount="indefinite" />
);
const LV_HOLDS = [[18, 20, "#e0703a"], [52, 14, "#3b6fb6"], [84, 24, "#2f7d4a"], [30, 50, "#b07a00"], [86, 50, "#8e5bb5"], [16, 80, "#c0392b"], [50, 74, "#e0703a"], [88, 84, "#3b6fb6"]];
export function LiveArt({ phase }) {
  if (phase === "chalk") return (
    <svg viewBox="0 0 104 104" className="lv-art lv-chalk" aria-hidden="true">
      <rect width="104" height="104" fill="var(--wall)" />
      <circle className="lv-puff" cx="44" cy="52" r="7" fill="#fff" />
      <circle className="lv-puff p2" cx="58" cy="50" r="8" fill="#fff" />
      <circle className="lv-puff p3" cx="51" cy="44" r="6" fill="#fff" />
      <g className="lv-hand">
        <path d="M45 -10 L45 24 L59 24 L59 -10Z" fill="#f2d3b3" stroke="var(--ink)" strokeWidth="2" />
        <path d="M41 24 Q41 20 45 20 L60 20 Q64 20 64 24 L64 34 L41 34Z" fill="#f2d3b3" stroke="var(--ink)" strokeWidth="2" />
        <path d="M42 33 L42 44 Q42 47 44.5 47 Q47 47 47 44 L47 33 M47 33 L47 46 Q47 49 49.5 49 Q52 49 52 46 L52 33 M52 33 L52 46 Q52 49 54.5 49 Q57 49 57 46 L57 33 M57 33 L57 43 Q57 46 59.5 46 Q62 46 62 43 L62 33" fill="#f2d3b3" stroke="var(--ink)" strokeWidth="1.8" />
        <path d="M42 42 L62 42" stroke="#fff" strokeWidth="5" opacity=".85" />
      </g>
      <path d="M32 58 Q32 52 38 52 L66 52 Q72 52 72 58 L70 92 Q70 98 64 98 L40 98 Q34 98 34 92Z" fill="var(--accent)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M32 58 L72 58" stroke="var(--ink)" strokeWidth="2" />
      <rect x="47" y="72" width="10" height="10" rx="2" fill="none" stroke="var(--card)" strokeWidth="2" />
    </svg>
  );
  if (phase === "rope") return (
    <svg viewBox="0 0 104 104" className="lv-art lv-rope" aria-hidden="true">
      <rect width="104" height="104" fill="var(--wall)" />
      {LV_HOLDS.map(([x, y, c]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="4.5" ry="3.2" fill={c} />)}
      <rect y="92" width="104" height="12" fill="var(--rock)" />
      <circle cx="70" cy="10" r="3" fill="none" stroke="var(--muted)" strokeWidth="2" />
      <path d="M70 10 L30 80" stroke="var(--accent)" strokeWidth="2" fill="none" />
      <line className="lv-line" x1="70" y1="13" x2="70" y2="74" stroke="var(--accent)" strokeWidth="2" />
      <g transform="translate(70 82)">
        <g className="lv-climb">
          <g transform="scale(1.1)" className="lv-fig">
            <circle cx="0" cy="-17" r="4.2" fill="var(--accent)" />
            <path d="M0 -12 L0 0" />
            <path d="M0 -10 L-7 -18">{lvRot(-22, 18, 0, -10, .8)}</path>
            <path d="M0 -10 L7 -18">{lvRot(18, -22, 0, -10, .8)}</path>
            <path d="M0 0 L-6 9">{lvRot(18, -14, 0, 0, .8)}</path>
            <path d="M0 0 L6 9">{lvRot(-14, 18, 0, 0, .8)}</path>
          </g>
        </g>
      </g>
      <g transform="translate(30 82)">
        <g className="lv-fig">
          {lvRot(0, -6, 0, 10, .8)}
          <circle cx="0" cy="-17" r="4.2" fill="var(--accent)" />
          <path d="M0 -12 L0 0 M0 -9 L6 -4 M0 0 L-5 10 M0 0 L5 10" />
        </g>
      </g>
    </svg>
  );
  const mug = (
    <g>
      <path d="M26 14h5a6 6 0 0 1 0 12h-5" fill="none" stroke="#b07a00" strokeWidth="3" />
      <rect x="0" y="6" width="26" height="32" rx="4" fill="#f2b43c" stroke="#b07a00" strokeWidth="2.2" />
      <path d="M7 13v18M19 13v18" stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
      <g fill="#fffaf0" stroke="#e6dcc8" strokeWidth="1"><circle cx="5" cy="6" r="5" /><circle cx="13" cy="3.5" r="6" /><circle cx="21" cy="6" r="5" /></g>
    </g>
  );
  return (
    <svg viewBox="0 0 104 104" className="lv-art lv-beer" aria-hidden="true">
      <rect width="104" height="104" fill="var(--wall)" />
      <rect y="86" width="104" height="18" fill="var(--rock)" />
      <g className="lv-spark" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M52 22 L52 14" /><path d="M42 26 L37 20" /><path d="M62 26 L67 20" />
      </g>
      <circle className="lv-drop d1" cx="50" cy="34" r="2.2" fill="#fffaf0" />
      <circle className="lv-drop d2" cx="55" cy="34" r="1.8" fill="#fffaf0" />
      <g transform="translate(14 46)"><g className="lv-mug-l">{mug}</g></g>
      <g transform="translate(90 46) scale(-1 1)"><g className="lv-mug-r">{mug}</g></g>
    </svg>
  );
}
