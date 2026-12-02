"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Avatar } from "./avatar";

const WD = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const STATUS = { yes: "Voy", maybe: "Puede que sí", no: "No voy" };
const ICON = {
  signup: "🆕", login: "🔑", avatar_created: "🎨", avatar_changed: "🎨", name_changed: "✏️",
  event_created: "📅", event_cancelled: "🚫", event_deleted: "🗑️", rsvp: "🙋", rsvp_removed: "↩️",
};
const KINDS = [
  ["all", "Todo"], ["events", "Eventos"], ["rsvp", "Respuestas"], ["users", "Usuarios"], ["login", "Inicios de sesión"],
];
const kindOf = (a) => a.startsWith("event_") ? "events" : a.startsWith("rsvp") ? "rsvp" : a === "login" ? "login" : "users";

function evLabel(d) {
  if (!d?.title) return "un evento ya borrado";
  const dt = d.date ? new Date(d.date + "T00:00") : null;
  const when = dt ? `${WD[dt.getDay()]} ${dt.toLocaleDateString("es-ES", { day: "numeric", month: "short" })}${d.time ? `, ${d.time}` : ""}` : "";
  return <>«{d.title}»{when && <span className="adm-when"> ({when})</span>}</>;
}

function describe(r) {
  const d = r.details || {};
  switch (r.action) {
    case "signup": return "se dio de alta en la app";
    case "login": return d.note ? "inició sesión (último inicio conocido)" : "inició sesión";
    case "avatar_created": return "creó su avatar";
    case "avatar_changed": return "cambió su avatar";
    case "name_changed": return <>cambió su nombre de «{d.from}» a «{d.to}»</>;
    case "event_created": return <>creó el evento {evLabel(d)}{d.notes ? <span className="adm-when"> · {d.notes}</span> : null}</>;
    case "event_cancelled": return <>canceló el evento {evLabel(d)}</>;
    case "event_deleted": return <>borró el evento {evLabel(d)}</>;
    case "rsvp": return <>respondió <b className={`adm-st ${d.status}`}>{STATUS[d.status] || d.status}</b> a {evLabel(d)}{d.previous ? <span className="adm-when"> (antes: {STATUS[d.previous] || d.previous})</span> : null}</>;
    case "rsvp_removed": return <>quitó su respuesta a {evLabel(d)}</>;
    default: return r.action;
  }
}

export default function AdminPage({ onBack }) {
  const [rows, setRows] = useState(null);
  const [people, setPeople] = useState({});
  const [err, setErr] = useState("");
  const [who, setWho] = useState("all");
  const [kind, setKind] = useState("all");

  async function load() {
    setErr("");
    const [{ data, error }, { data: ps }] = await Promise.all([
      supabase.from("activity_log").select("id, at, user_id, user_name, action, event_id, details, reconstructed")
        .order("at", { ascending: false }).order("id", { ascending: false }).limit(2000),
      supabase.from("profiles").select("id, name, avatar, created_at"),
    ]);
    if (error) { setErr("No se pudo cargar el registro."); setRows([]); return; }
    setPeople(Object.fromEntries((ps || []).map((p) => [p.id, p])));
    setRows(data);
  }
  useEffect(() => { load(); }, []);

  const users = useMemo(() => {
    const m = {};
    for (const r of rows || []) {
      if (!r.user_id) continue;
      m[r.user_id] ??= { id: r.user_id, n: 0, last: r.at };
      m[r.user_id].n++;
    }
    return Object.values(m).sort((a, b) => b.last.localeCompare(a.last));
  }, [rows]);

  const shown = (rows || []).filter((r) => (who === "all" || r.user_id === who) && (kind === "all" || kindOf(r.action) === kind));
  const groups = [];
  for (const r of shown) {
    const day = new Date(r.at).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] });
    groups.at(-1).items.push(r);
  }
  const nameOf = (r) => people[r.user_id]?.name || r.user_name || "Usuario borrado";

  return (
    <div className="ppage adm">
      <div className="ppage-bar">
        <button type="button" className="back" onClick={onBack} aria-label="Volver">←</button>
        <strong>Administración</strong>
        <button type="button" className="btn" onClick={load}>↻ Actualizar</button>
      </div>
      <p className="ppage-hi">Registro de todo lo que hace cada usuario: altas, inicios de sesión, cambios de perfil, eventos creados o cancelados y respuestas. Solo tú puedes ver esta página.</p>

      {users.length > 0 && (
        <div className="adm-users" role="group" aria-label="Filtrar por usuario">
          <button className={who === "all" ? "on" : ""} onClick={() => setWho("all")}>Todos <small>{rows.length}</small></button>
          {users.map((u) => {
            const p = people[u.id];
            return (
              <button key={u.id} className={who === u.id ? "on" : ""} onClick={() => setWho(u.id)}>
                <Avatar avatar={p?.avatar} title={p?.name} size={22} />{p?.name || "Usuario borrado"} <small>{u.n}</small>
              </button>
            );
          })}
        </div>
      )}
      <div className="adm-kinds" role="group" aria-label="Filtrar por tipo">
        {KINDS.map(([k, l]) => <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>{l}</button>)}
      </div>

      {err && <span className="err">{err}</span>}
      {rows === null && <p className="ppage-hi">Cargando registro…</p>}
      {rows && shown.length === 0 && !err && <p className="ppage-hi">No hay nada con estos filtros.</p>}

      {groups.map((g) => (
        <section key={g.day} className="adm-day">
          <h3>{g.day}</h3>
          <ul>
            {g.items.map((r) => (
              <li key={r.id}>
                <span className="adm-ic" aria-hidden="true">{ICON[r.action] || "•"}</span>
                <span className="adm-time">{new Date(r.at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</span>
                <Avatar avatar={people[r.user_id]?.avatar} title={nameOf(r)} size={22} />
                <span className="adm-txt"><b>{nameOf(r)}</b> {describe(r)}
                  {r.reconstructed && <span className="adm-rec" title="Reconstruido a partir de los datos que ya existían antes de activar el registro">reconstruido</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
