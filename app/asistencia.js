"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Avatar } from "./avatar";

const PERIODS = [["week", "Esta semana"], ["month", "Este mes"], ["year", "Este año"]];
const TZ = "Europe/Madrid";

function periodLabel(p) {
  const now = new Date();
  if (p === "year") return `Año ${now.toLocaleDateString("es-ES", { timeZone: TZ, year: "numeric" })}`;
  if (p === "month") return now.toLocaleDateString("es-ES", { timeZone: TZ, month: "long", year: "numeric" });
  // Lunes a domingo de la semana actual en Madrid
  const [y, m, d] = now.toLocaleDateString("en-CA", { timeZone: TZ }).split("-").map(Number);
  const today = new Date(Date.UTC(y, m - 1, d));
  const mon = new Date(today); mon.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  const sun = new Date(mon); sun.setUTCDate(mon.getUTCDate() + 6);
  const f = (x) => x.toLocaleDateString("es-ES", { timeZone: "UTC", day: "numeric", month: "short" });
  return `Del lunes ${f(mon)} al domingo ${f(sun)}`;
}

export default function AsistenciaPage({ onBack }) {
  const [period, setPeriod] = useState("week");
  const [rows, setRows] = useState(null);
  const [people, setPeople] = useState([]);
  const [err, setErr] = useState("");

  async function load(p = period) {
    setErr(""); setRows(null);
    const [{ data, error }, { data: ps }] = await Promise.all([
      supabase.rpc("attendance_counts", { p_period: p }),
      supabase.from("profiles").select("id, name, avatar"),
    ]);
    if (error) { setErr("No se pudo cargar la asistencia."); setRows([]); return; }
    setPeople(ps || []);
    setRows(data || []);
  }
  useEffect(() => { load(period); }, [period]);

  // Todos los usuarios aparecen, aunque no hayan ido a ninguno
  const byId = Object.fromEntries((rows || []).map((r) => [r.user_id, r]));
  const list = [
    ...people.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, attended: byId[p.id]?.attended || 0, upcoming: byId[p.id]?.upcoming || 0 })),
    ...(rows || []).filter((r) => !people.some((p) => p.id === r.user_id))
      .map((r) => ({ id: r.user_id, name: r.name, avatar: null, attended: r.attended, upcoming: r.upcoming })),
  ].sort((a, b) => b.attended - a.attended || b.upcoming - a.upcoming || (a.name || "").localeCompare(b.name || "", "es"));
  const max = Math.max(1, ...list.map((u) => u.attended));
  const total = list.reduce((s, u) => s + u.attended, 0);

  return (
    <div className="ppage adm asis">
      <div className="ppage-bar">
        <button type="button" className="back" onClick={onBack} aria-label="Volver">←</button>
        <strong>Asistencia</strong>
        <button type="button" className="btn" onClick={() => load()}>↻ Actualizar</button>
      </div>
      <p className="ppage-hi">Cuántas veces ha ido cada uno a un evento: cuenta los eventos ya pasados en los que su respuesta era «Voy», sin contar los cancelados. Solo tú puedes ver esta página.</p>

      <div className="adm-kinds" role="group" aria-label="Periodo">
        {PERIODS.map(([k, l]) => <button key={k} className={period === k ? "on" : ""} onClick={() => setPeriod(k)}>{l}</button>)}
      </div>
      <p className="asis-range">{periodLabel(period)}{rows && !err ? ` · ${total} ${total === 1 ? "asistencia" : "asistencias"}` : ""}</p>

      {err && <span className="err">{err}</span>}
      {rows === null && <p className="ppage-hi">Cargando asistencia…</p>}

      {rows && !err && (
        <ol className="asis-list">
          {list.map((u, i) => (
            <li key={u.id} className={u.attended ? "" : "zero"}>
              <span className="asis-pos">{u.attended ? i + 1 : ""}</span>
              <Avatar avatar={u.avatar} title={u.name} size={30} />
              <span className="asis-name">
                <b>{u.name || "Usuario borrado"}</b>
                <span className="asis-bar" aria-hidden="true"><span style={{ width: `${(u.attended / max) * 100}%` }} /></span>
                {u.upcoming > 0 && <small>+{u.upcoming} {u.upcoming === 1 ? "apuntado" : "apuntados"} por venir</small>}
              </span>
              <span className="asis-n" aria-label={`${u.attended} veces`}>{u.attended}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
