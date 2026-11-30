"use client";
import { Fragment, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { supabase, fetchEvents, friendlyError } from "@/lib/supabase";
import { YesIcon, MaybeIcon, XMark, ClimberLogo, RopeWall, Confetti, TodaySun, SleepyClimber, Ridge, Loader, GROUP_SIZE } from "./fun";

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = (d) => d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });

export default function Home() {
  const [session, setSession] = useState(undefined); // undefined = comprobando
  const [profile, setProfile] = useState(null);
  const me = session?.user?.id || null;
  const name = profile?.name || "";
  const [dayCount, setDayCount] = useState(28);
  const sentinel = useRef(null);
  const [events, setEvents] = useState(null);
  const [tap, setTap] = useState(null); // último botón pulsado, para animarlo
  const [burst, setBurst] = useState(0);
  const prevCounts = useRef(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const dlg = useRef(null);

  // Sesión de Google (Supabase Auth)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!me) { setProfile(null); return; }
    supabase.from("profiles").select("name, avatar_url").eq("id", me).single()
      .then(({ data }) => setProfile(data || { name: session.user.user_metadata?.full_name || "Escalador" }));
  }, [me]);

  const load = useCallback(async () => {
    if (!me) return;
    try {
      setEvents(await fetchEvents(me));
      setError("");
    } catch { setError("No se pudieron cargar los eventos."); }
  }, [me]);
  useEffect(() => { if (!me) return; load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load, me]);

  const signIn = () => supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
  const signOut = async () => { await supabase.auth.signOut(); setEvents(null); };

  // Confeti cuando un evento llega a GROUP_SIZE personas
  useEffect(() => {
    if (!events) return;
    const counts = Object.fromEntries(events.map((e) => [e.id, e.going.length]));
    const prev = prevCounts.current;
    if (prev && events.some((e) => prev[e.id] !== undefined && prev[e.id] < GROUP_SIZE && e.going.length >= GROUP_SIZE)) {
      setBurst(Date.now());
    }
    prevCounts.current = counts;
  }, [events]);

  // La fecha de hoy se calcula en el navegador (no en el build) para que siempre sea la real
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(new Date()); }, []);
  const todayKey = now ? iso(now) : "";
  const days = useMemo(() => {
    if (!now) return [];
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Array.from({ length: dayCount }, (_, i) => {
      const d = new Date(start); d.setDate(d.getDate() + i);
      return { label: DAYS[(d.getDay() + 6) % 7], date: d, key: iso(d) };
    });
  }, [dayCount, now]);

  // Scroll infinito: carga 2 semanas más al llegar al final
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) setDayCount((n) => n + 14);
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [now, me]);

  function openForm(date) {
    setForm({ date, time: "18:00", title: "Rocódromo", place: "", err: "" });
    setTimeout(() => dlg.current?.showModal(), 0);
  }

  async function submit(e) {
    e.preventDefault();
    const clash = (events || []).filter((ev) => ev.date === form.date && ev.time === form.time);
    if (clash.length && !form.confirmed) {
      setForm({ ...form, confirmed: true, err: "", warn: clash.map((ev) => `"${ev.title}" de ${ev.createdBy}`).join(", ") });
      return;
    }
    const { error: err } = await supabase.from("events").insert({
      title: form.title.trim().slice(0, 80) || "Rocódromo",
      date: form.date, time: form.time,
      notes: form.place.trim().slice(0, 200),
      created_by: me, created_by_name: name || "Escalador",
    }).select("id").single().then(async (r) => {
      if (!r.error) await supabase.from("rsvps").insert({ event_id: r.data.id, user_id: me, name: name || "Escalador", status: "yes" });
      return r;
    });
    if (err) { setForm({ ...form, err: friendlyError(err) }); return; }
    dlg.current?.close(); setForm(null); load();
  }

  async function rsvp(id, status) {
    setTap({ id, status, n: Date.now() });
    setEvents((evs) => evs.map((ev) => ev.id !== id ? ev : {
      ...ev, mine: status,
      going: status === "yes" ? [...new Set([...ev.going, name])] : ev.going.filter((n) => n !== name),
      maybe: status === "maybe" ? [...new Set([...ev.maybe, name])] : ev.maybe.filter((n) => n !== name),
      notGoing: status === "no" ? [...new Set([...ev.notGoing, name])] : ev.notGoing.filter((n) => n !== name),
    }));
    const { error: err } = await supabase.from("rsvps")
      .upsert({ event_id: id, user_id: me, name: name || "Escalador", status }, { onConflict: "event_id,user_id" });
    if (err) setError(friendlyError(err));
    load();
  }

  async function remove(id) {
    setEvents((evs) => evs.filter((e) => e.id !== id));
    const { error: err } = await supabase.from("events").delete().eq("id", id);
    if (err) setError(friendlyError(err));
    load();
  }

  function weekLabel(d) {
    const end = new Date(d); end.setDate(end.getDate() + 6);
    return `Semana del ${fmt(d)} al ${fmt(end)}`;
  }

  return (
    <div className="wrap">
      <header>
        <h1><ClimberLogo /> Everest <span>Training</span></h1>
        {session && (
          <div className="who">
            {profile?.avatar_url && <img className="avatar" src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />}
            Hola, <strong style={{ color: "var(--ink)" }}>{name || "…"}</strong>
            <button className="btn small" onClick={signOut}>Salir</button>
          </div>
        )}
      </header>

      {session === undefined && <Loader text="Comprobando sesión…" />}
      {session === null && (
        <div className="login">
          <SleepyClimber />
          <p>Entra con tu cuenta de Google para ver los eventos del grupo y apuntarte.</p>
          <button className="btn primary google" onClick={signIn}>
            <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Entrar con Google
          </button>
        </div>
      )}

      {error && <p className="err">{error}</p>}

      <Confetti burst={burst} />
      {session && events === null && !error && <Loader text="Buscando eventos…" />}
      {session && <div className="days">
        {days.map((d, i) => {
          const list = (events || []).filter((e) => e.date === d.key);
          const isMonday = d.date.getDay() === 1;
          return (
            <Fragment key={d.key}>
            {(i === 0 || isMonday) && (
              <div className="sep"><span>{i === 0 && !isMonday ? `Esta semana · hasta el ${fmt(new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate() + ((7 - d.date.getDay()) % 7)))}` : weekLabel(d.date)}</span><Ridge /></div>
            )}
            <section className={`day${d.key === todayKey ? " today" : ""}`}>
              <h2><span className="dname">{d.key === todayKey && <><TodaySun />Hoy · </>}{d.label}</span> <small>{fmt(d.date)}</small></h2>
              {list.length === 0 && events !== null && <SleepyClimber />}
              {list.map((ev) => {
                const mine = ev.mine;
                return (
                  <div key={ev.id} className="ev">
                    <RopeWall count={ev.going.length} />
                    <div className="t">{ev.time} · {ev.title}</div>
                    <div className="meta">{ev.place ? `${ev.place} · ` : ""}propuesto por {ev.createdBy}</div>
                    <div className="ppl">
                      <div className="y"><YesIcon />Van ({ev.going.length}): {ev.going.join(", ") || "nadie aún"}</div>
                      {ev.maybe.length > 0 && <div className="m"><MaybeIcon />Puede que sí ({ev.maybe.length}): {ev.maybe.join(", ")}</div>}
                      {ev.notGoing.length > 0 && <div className="n"><XMark />No van ({ev.notGoing.length}): {ev.notGoing.join(", ")}</div>}
                    </div>
                    {me && (
                      <div className="row">
                        <button className={`btn small yes${mine === "yes" ? " on" : ""}`} onClick={() => rsvp(ev.id, "yes")}>{(() => { const a = tap?.id === ev.id && tap.status === "yes"; return <YesIcon key={a ? tap.n : "s"} anim={a ? "snap" : null} />; })()}Voy</button>
                        <button className={`btn small maybe${mine === "maybe" ? " on" : ""}`} onClick={() => rsvp(ev.id, "maybe")}>{(() => { const a = tap?.id === ev.id && tap.status === "maybe"; return <MaybeIcon key={a ? tap.n : "s"} anim={a ? "swing" : null} />; })()}Puede que sí</button>
                        <button className={`btn small no${mine === "no" ? " on" : ""}`} onClick={() => rsvp(ev.id, "no")}>{(() => { const a = tap?.id === ev.id && tap.status === "no"; return <XMark key={a ? tap.n : "s"} anim={a} />; })()}No voy</button>
                        {ev.createdById === me && <button className="btn small" onClick={() => remove(ev.id)}>Borrar</button>}
                      </div>
                    )}
                  </div>
                );
              })}
              {me && <button className="btn small add" onClick={() => openForm(d.key)}>+ Proponer evento</button>}
            </section>
            </Fragment>
          );
        })}
        <div ref={sentinel}><Loader text="Cargando más días…" /></div>
      </div>}

      <dialog ref={dlg} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={submit}>
            <strong>Nuevo evento</strong>
            <label>Título<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <div className="dt">
              <label>Día<input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value, confirmed: false, warn: "" })} /></label>
              <label>Hora<input type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value, confirmed: false, warn: "" })} /></label>
            </div>
            <label>Notas:<input value={form.place} placeholder="Opcional" onChange={(e) => setForm({ ...form, place: e.target.value })} /></label>
            {form.warn && (
              <div className="warn">
                ⚠️ Ya hay un evento ese día a las {form.time}: {form.warn}. ¿Seguro que quieres añadir otro a la misma hora?
              </div>
            )}
            {form.err && <span className="err">{form.err}</span>}
            <div className="row" style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn" onClick={() => dlg.current?.close()}>Cancelar</button>
              <button className="btn primary">{form.warn ? "Sí, añadirlo" : "Crear"}</button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
