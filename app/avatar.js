"use client";
import { useId } from "react";
// Avatares minimalistas: cada usuario combina fondo, piel, pelo, ojos, boca, accesorio y camiseta.

export const BG = ["#f2c6a0", "#bfe0c6", "#c4d7f2", "#f3d98b", "#e8b9b4", "#d6c8ef", "#cfe8e8", "#e6e0d3", "#3c4a5c", "#e0703a"];
export const SKIN = ["#fde0c8", "#f5cba7", "#e8b48a", "#d29a6c", "#c08552", "#a0673f", "#85532f", "#6e4428", "#ffdcd2", "#f7c5b8", "#efb2a3", "#e39f8f"];
export const HAIR_COLOR = ["#1f1a17", "#4b3020", "#8a5a32", "#c98a3e", "#e8c46a", "#b9b6b0", "#c2531f", "#3b6fb6"];
export const SHIRT = ["#c2531f", "#2f7d4a", "#3b6fb6", "#b07a00", "#8e5bb5", "#c0392b", "#1f2420", "#5aa5a5", "#d9a1b3", "#7a8b6f"];

export const OPTIONS = {
  bg: { label: "Fondo", n: BG.length, colors: BG },
  skin: { label: "Piel", n: SKIN.length, colors: SKIN },
  hair: { label: "Pelo", n: 12, names: ["Calvo", "Corto", "Largo", "Moño", "Rizos", "Cresta", "Flequillo", "Coleta", "Afro", "Trenzas", "Corto liso", "Cresta punk"] },
  hairColor: { label: "Color de pelo", n: HAIR_COLOR.length, colors: HAIR_COLOR },
  eyes: { label: "Ojos", n: 6, names: ["Puntos", "Felices", "Guiño", "Dormidos", "Grandes", "Decididos"] },
  mouth: { label: "Boca", n: 10, names: ["Sonrisa", "Risa", "Seria", "Sorpresa", "Lengua", "Media sonrisa", "Barba", "Perilla", "Barba y bigote", "Bigote"] },
  acc: { label: "Accesorio", n: 11, names: ["Nada", "Gafas", "Casco", "Cinta", "Gorro", "Gafas de sol", "Pendientes", "Collar", "Auriculares", "Gafas estrella", "Gafas corazón"] },
  shirt: { label: "Camiseta", n: SHIRT.length, colors: SHIRT },
};
export const KEYS = Object.keys(OPTIONS);

// Avatar inicial "aleatorio" pero estable para cada usuario
export function seedAvatar(seed = "") {
  let h = 2166136261;
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const out = {};
  for (const k of KEYS) { out[k] = h % OPTIONS[k].n; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; }
  out.acc = 0;
  return out;
}
export function randomAvatar() {
  const out = {};
  for (const k of KEYS) out[k] = Math.floor(Math.random() * OPTIONS[k].n);
  return out;
}
export function cleanAvatar(a) {
  if (!a || typeof a !== "object") return null;
  const out = {};
  for (const k of KEYS) { const v = Number(a[k]); out[k] = Number.isInteger(v) && v >= 0 && v < OPTIONS[k].n ? v : 0; }
  return out;
}

const INK = "#1f2420";
const BEARD = "M16.6 35 Q17 50 32 51.5 Q47 50 47.4 35 Q45 41 39 42.6 Q35 39.4 32 39.6 Q29 39.4 25 42.6 Q19 41 16.6 35 Z";
const MOUSTACHE_S = "M26.5 40.6 Q28.5 37.6 32 38.8 Q35.5 37.6 37.5 40.6 Q35 39.6 32 40.4 Q29 39.6 26.5 40.6 Z";
const star = (cx, cy, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`; }).join(" ");
const heart = (cx, cy, k) => `M${cx} ${cy + 3.6 * k} C${cx - 6 * k} ${cy - 0.5 * k} ${cx - 3.4 * k} ${cy - 5 * k} ${cx} ${cy - 2 * k} C${cx + 3.4 * k} ${cy - 5 * k} ${cx + 6 * k} ${cy - 0.5 * k} ${cx} ${cy + 3.6 * k} Z`;

function Hair({ style, color, back }) {
  // back = capa que va detrás de la cabeza
  if (back) {
    if (style === 2) return <path d="M15 33 C15 18 49 18 49 33 L50 52 Q32 57 14 52 Z" fill={color} />;
    if (style === 7) return <path d="M46 30 Q56 36 52 50 Q49 44 45 40 Z" fill={color} />;
    if (style === 8) return <circle cx="32" cy="27" r="22" fill={color} />;
    if (style === 9) return <g fill={color}>{[[15.5, 0], [48.5, 1]].map(([x, k]) => <g key={k}>{[40, 46.5, 53].map((y) => <ellipse key={y} cx={x} cy={y} rx="3.6" ry="3.8" />)}<path d={`M${x - 1.5} 56 L${x} 61 L${x + 1.5} 56 Z`} /></g>)}</g>;
    return null;
  }
  switch (style) {
    case 1: return <path d="M16.5 31 C16 18 48 18 47.5 31 Q41 25 32 25 Q23 25 16.5 31 Z" fill={color} />;
    case 2: return <path d="M16 33 C15 17 49 17 48 33 Q44 25 34 24 Q26 27 20 26 Q17 29 16 33 Z" fill={color} />;
    case 3: return <><circle cx="32" cy="14" r="6" fill={color} /><path d="M16.5 31 C16 18 48 18 47.5 31 Q41 25 32 25 Q23 25 16.5 31 Z" fill={color} /></>;
    case 4: return <g fill={color}>{[[18, 28], [21, 22], [26, 18.5], [32, 17], [38, 18.5], [43, 22], [46, 28]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" />)}</g>;
    case 5: return <path d="M26 24 L28 12 L31 22 L33 9 L35 22 L38 12 L39 24 Q32 22 26 24 Z" fill={color} />;
    case 6: return <path d="M16.5 32 C15 17 49 17 47.5 32 Q46 27 44 25 Q38 31 26 30 Q21 29 19 26 Q17 28 16.5 32 Z" fill={color} />;
    case 7: return <path d="M16.5 31 C16 18 48 18 47.5 31 Q41 25 32 25 Q23 25 16.5 31 Z" fill={color} />;
    case 8: return <path d="M17 31 C16 20 24 15 32 15 C40 15 48 20 47 31 Q44 24 38 23 Q32 26 26 23 Q20 24 17 31 Z" fill={color} />;
    case 10: return <path d="M16.2 30 C15.5 16 48.5 16 47.8 30 L47.8 28.5 L16.2 28.5 Z" fill={color} />;
    case 11: return <path d="M27.5 27 L25 7 L29.5 14 L32 3 L34.5 14 L39 7 L36.5 27 Q32 25 27.5 27 Z" fill={color} />;
    case 9: return <g fill={color}><path d="M16 36 C14 18 31 17 31.3 18.5 Q26 22 22 25 Q18 29 17.5 36 Z" /><path d="M48 36 C50 18 33 17 32.7 18.5 Q38 22 42 25 Q46 29 46.5 36 Z" /></g>;
    default: return null;
  }
}

function Eyes({ style }) {
  const s = { stroke: INK, strokeWidth: 2, strokeLinecap: "round", fill: "none" };
  switch (style) {
    case 1: return <><path d="M24 34 Q26.5 31 29 34" {...s} /><path d="M35 34 Q37.5 31 40 34" {...s} /></>;
    case 2: return <><circle cx="26.5" cy="33.5" r="1.9" fill={INK} /><path d="M35 34 Q37.5 31.5 40 34" {...s} /></>;
    case 3: return <><path d="M24 34 L29 34" {...s} /><path d="M35 34 L40 34" {...s} /></>;
    case 4: return <><circle cx="26.5" cy="33.5" r="3.4" fill="#fff" stroke={INK} strokeWidth="1.2" /><circle cx="27" cy="34" r="1.7" fill={INK} /><circle cx="37.5" cy="33.5" r="3.4" fill="#fff" stroke={INK} strokeWidth="1.2" /><circle cx="38" cy="34" r="1.7" fill={INK} /></>;
    case 5: return <><circle cx="26.5" cy="34.5" r="1.8" fill={INK} /><circle cx="37.5" cy="34.5" r="1.8" fill={INK} /><path d="M23.5 30.5 L29 32" {...s} /><path d="M40.5 30.5 L35 32" {...s} /></>;
    default: return <><circle cx="26.5" cy="33.5" r="1.9" fill={INK} /><circle cx="37.5" cy="33.5" r="1.9" fill={INK} /></>;
  }
}

function Mouth({ style, hair = INK, skin = "#f5cba7" }) {
  const s = { stroke: INK, strokeWidth: 2, strokeLinecap: "round", fill: "none" };
  switch (style) {
    case 1: return <path d="M27 40 Q32 47 37 40 Z" fill={INK} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />;
    case 2: return <path d="M28 41.5 L36 41.5" {...s} />;
    case 3: return <ellipse cx="32" cy="42" rx="2.2" ry="2.8" fill={INK} />;
    case 4: return <><path d="M27.5 40 Q32 44.5 36.5 40" {...s} /><path d="M31 42.6 Q32.5 46.5 34.5 42.2" fill="#e07a7a" stroke={INK} strokeWidth="1" /></>;
    case 5: return <path d="M28 41.5 Q33 43.5 37 39.5" {...s} />;
    case 6: return <><path d={BEARD} fill={hair} /><ellipse cx="32" cy="41.6" rx="5" ry="2.6" fill={skin} /><path d="M28.5 41 Q32 44 35.5 41" {...s} strokeWidth="1.6" /></>;
    case 7: return <><path d="M28.2 43 Q32 51 35.8 43 Q32 44.6 28.2 43 Z" fill={hair} /><path d={MOUSTACHE_S} fill={hair} /><path d="M28.5 41.6 Q32 43.6 35.5 41.6" {...s} strokeWidth="1.6" /></>;
    case 8: return <><path d={BEARD} fill={hair} /><ellipse cx="32" cy="42.2" rx="4.6" ry="2.2" fill={skin} /><path d={MOUSTACHE_S} fill={hair} /><path d="M29 42.4 L35 42.4" {...s} strokeWidth="1.6" /></>;
    case 9: return <><path d="M24 41.5 Q24.5 37.2 28.5 37.8 Q31 38 32 39.2 Q33 38 35.5 37.8 Q39.5 37.2 40 41.5 Q38.5 39.6 36 40 Q33.5 40.6 32 40.2 Q30.5 40.6 28 40 Q25.5 39.6 24 41.5 Z" fill={hair} /><path d="M28.5 42.6 Q32 45 35.5 42.6" {...s} strokeWidth="1.6" /></>;
    default: return <path d="M27.5 40 Q32 44.5 36.5 40" {...s} />;
  }
}

function Accessory({ style, hair }) {
  switch (style) {
    case 1: return <g fill="none" stroke={INK} strokeWidth="1.6"><circle cx="26.5" cy="33.5" r="4.2" /><circle cx="37.5" cy="33.5" r="4.2" /><path d="M30.7 33.2 L33.3 33.2 M22.3 32.5 L17 31 M41.7 32.5 L47 31" /></g>;
    case 2: return <g><path d="M15 29 C15 13 49 13 49 29 Q32 24 15 29 Z" fill="#e0703a" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" /><path d="M24 19 L26 26 M32 16 L32 24.5 M40 19 L38 26" stroke="#fff" strokeOpacity=".7" strokeWidth="1.4" strokeLinecap="round" /><path d="M17 30 Q18 40 22 44 M47 30 Q46 40 42 44" fill="none" stroke={INK} strokeWidth="1.2" /></g>;
    case 3: return <path d="M16.6 28 Q32 21 47.4 28 L47.8 32 Q32 25 16.2 32 Z" fill="#c0392b" />;
    case 4: return <g><path d="M15.5 30 C15 14 49 14 48.5 30 Z" fill="#3b6fb6" /><rect x="14.5" y="27" width="35" height="5" rx="2.5" fill="#2c5590" /><circle cx="32" cy="13" r="3.5" fill="#f2b43c" /></g>;
    case 6: return <g fill="#f2b43c" stroke="#b07a00" strokeWidth=".6"><circle cx="16.4" cy="38.8" r="1.7" /><circle cx="47.6" cy="38.8" r="1.7" /></g>;
    case 7: return <g><path d="M24.5 50.8 Q32 58.5 39.5 50.8" fill="none" stroke="#f2b43c" strokeWidth="1.5" /><circle cx="32" cy="55.6" r="2.2" fill="#e0703a" stroke="#f2b43c" strokeWidth="1" /></g>;
    case 8: return <g><path d="M14.8 34 C13.5 11 50.5 11 49.2 34" fill="none" stroke={INK} strokeWidth="3" /><rect x="11.5" y="29" width="7" height="12" rx="3.5" fill="#c0392b" stroke={INK} strokeWidth="1.2" /><rect x="45.5" y="29" width="7" height="12" rx="3.5" fill="#c0392b" stroke={INK} strokeWidth="1.2" /></g>;
    case 9: return <g><polygon points={star(26.5, 33.5, 6)} fill="#f2b43c" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" /><polygon points={star(37.5, 33.5, 6)} fill="#f2b43c" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" /><path d="M30.8 33 L33.2 33 M20.8 32 L16.5 30.5 M43.2 32 L47.5 30.5" stroke={INK} strokeWidth="1.4" /></g>;
    case 10: return <g><path d={heart(26.3, 33.8, 1.1)} fill="#e0567a" stroke={INK} strokeWidth="1.1" /><path d={heart(37.7, 33.8, 1.1)} fill="#e0567a" stroke={INK} strokeWidth="1.1" /><path d="M31.3 32.4 L32.7 32.4 M20 32 L16.5 30.5 M44 32 L47.5 30.5" stroke={INK} strokeWidth="1.4" /></g>;
    case 5: return <g><path d="M21.5 31 L31 31 L30 36.5 Q26 38.5 22.5 36.5 Z M33 31 L42.5 31 L41.5 36.5 Q38 38.5 34 36.5 Z" fill={INK} /><path d="M31 32 L33 32 M21.5 31.5 L16.5 30 M42.5 31.5 L47.5 30" stroke={INK} strokeWidth="1.5" /></g>;
    default: return null;
  }
}

export function Avatar({ avatar, size = 24, title, className = "", crop = false }) {
  const a = cleanAvatar(avatar) || seedAvatar(title || "");
  const hc = HAIR_COLOR[a.hairColor];
  const hidden = a.acc === 2 || a.acc === 4; // casco o gorro tapan el pelo de arriba
  const clip = "av" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox={crop ? "11 8 42 42" : "0 0 64 64"} width={size} height={size} className={`avatar-svg ${className}`} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : "true"}>
      {title && <title>{title}</title>}
      <clipPath id={clip}><circle cx="32" cy="32" r="32" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="64" height="64" fill={BG[a.bg]} />
        <Hair style={a.hair} color={hc} back />
        <path d="M10 66 Q10 50 32 50 Q54 50 54 66 Z" fill={SHIRT[a.shirt]} />
        <rect x="28" y="44" width="8" height="8" rx="3" fill={SKIN[a.skin]} />
        <circle cx="32" cy="34" r="15.5" fill={SKIN[a.skin]} />
        <circle cx="16.8" cy="35" r="2.6" fill={SKIN[a.skin]} />
        <circle cx="47.2" cy="35" r="2.6" fill={SKIN[a.skin]} />
        {!hidden && <Hair style={a.hair} color={hc} />}
        <Eyes style={a.eyes} />
        <Mouth style={a.mouth} hair={hc} skin={SKIN[a.skin]} />
        <Accessory style={a.acc} hair={a.hair} />
      </g>
    </svg>
  );
}

/** Editor: vista previa grande + selectores por categoría */
export function AvatarEditor({ value, onChange, preview = true }) {
  const a = cleanAvatar(value) || seedAvatar("");
  const set = (k, v) => onChange({ ...a, [k]: v });
  return (
    <div className="av-editor">
      {preview && <div className="av-preview">
        <Avatar avatar={a} size={112} />
        <button type="button" className="btn small" onClick={() => onChange(randomAvatar())}>🎲 Sorpréndeme</button>
      </div>}
      <div className="av-opts">
        {KEYS.map((k) => {
          const o = OPTIONS[k];
          return (
            <div key={k} className="av-row">
              <span className="av-label">{o.label}</span>
              <div className="av-choices" role="radiogroup" aria-label={o.label}>
                {Array.from({ length: o.n }, (_, i) => (
                  <button
                    type="button" key={i} role="radio" aria-checked={a[k] === i}
                    className={`av-choice${a[k] === i ? " on" : ""}${o.colors ? " swatch" : ""}`}
                    title={o.names?.[i]} aria-label={o.names?.[i] || `${o.label} ${i + 1}`}
                    onClick={() => set(k, i)}
                    style={o.colors ? { background: o.colors[i] } : undefined}
                  >
                    {!o.colors && <Avatar avatar={{ ...a, [k]: i, ...(k === "hair" ? { acc: 0 } : {}) }} size={38} crop />}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
