"use client";
import { Fragment, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { supabase, fetchEvents, friendlyError } from "@/lib/supabase";
import { HOLIDAYS } from "@/lib/holidays";
import AdminPage from "./admin";
import AsistenciaPage from "./asistencia";
import { Avatar, AvatarEditor, seedAvatar, cleanAvatar, randomAvatar } from "./avatar";
import { YesIcon, MaybeIcon, XMark, ClimberLogo, RopeWall, Confetti, TodaySun, FridayBeer, EventClock, RappelScroll, LiveArt, SleepyClimber, Ridge, Loader, GROUP_SIZE } from "./fun";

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
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false); // página de perfil abierta
  const [adminOpen, setAdminOpen] = useState(false); // página de administración abierta
  const [isAdmin, setIsAdmin] = useState(false);
  const [asisOpen, setAsisOpen] = useState(false); // página de asistencia abierta (solo admin)
  const [toCancel, setToCancel] = useState(null); // evento pendiente de confirmar
  const cancelDlg = useRef(null);

  // Sesión de Google (Supabase Auth)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!me) { setProfile(null); setIsAdmin(false); return; }
    // El botón solo se enseña al admin; la base de datos (RLS) es la que de verdad protege el registro
    supabase.rpc("is_admin").then(({ data }) => setIsAdmin(data === true));
    supabase.from("profiles").select("name, avatar").eq("id", me).single()
      .then(({ data }) => setProfile(data || { name: session.user.user_metadata?.full_name || "Escalador", avatar: null }));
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
  const signOut = async () => { setMenu(false); await supabase.auth.signOut(); setEvents(null); };
  const needsSetup = Boolean(me && profile && !cleanAvatar(profile.avatar));
  const meP = { id: me, name: name || "Escalador", avatar: profile?.avatar || null };

  // Cerrar el menú de usuario al pulsar fuera
  useEffect(() => {
    if (!menu) return;
    const close = (e) => { if (!e.target.closest?.(".usermenu")) setMenu(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menu]);

  // El botón "atrás" del móvil cierra la página de perfil
  useEffect(() => {
    const onPop = () => { setEditing(window.location.hash === "#perfil"); setAdminOpen(window.location.hash === "#admin"); setAsisOpen(window.location.hash === "#asistencia"); };
    window.addEventListener("popstate", onPop);
    if (["#perfil", "#admin", "#asistencia"].includes(window.location.hash)) window.history.replaceState(null, "", window.location.pathname);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const closeProfile = () => { if (window.location.hash === "#perfil") window.history.back(); else setEditing(false); };
  const closeAdmin = () => { if (window.location.hash === "#admin") window.history.back(); else setAdminOpen(false); };
  const closeAsis = () => { if (window.location.hash === "#asistencia") window.history.back(); else setAsisOpen(false); };
  function openAsis() {
    setMenu(false);
    setEditing(false);
    setAdminOpen(false);
    setAsisOpen(true);
    window.history.pushState({ asistencia: true }, "", "#asistencia");
    window.scrollTo(0, 0);
  }
  function openAdmin() {
    setMenu(false);
    setEditing(false);
    setAsisOpen(false);
    setAdminOpen(true);
    window.history.pushState({ admin: true }, "", "#admin");
    window.scrollTo(0, 0);
  }

  function openProfile() {
    setMenu(false);
    setAdminOpen(false);
    setAsisOpen(false);
    setEditing(true);
    window.history.pushState({ perfil: true }, "", "#perfil");
    window.scrollTo(0, 0);
  }

  async function saveProfile(ed, done) {
    const clean = ed.name.trim().slice(0, 60);
    if (!clean) return { err: "Escribe tu nombre." };
    const avatar = cleanAvatar(ed.avatar);
    const { error: err } = await supabase.from("profiles").update({ name: clean, avatar }).eq("id", me);
    if (err) return { err: friendlyError(err) };
    setProfile((p) => ({ ...p, name: clean, avatar }));
    load();
    done?.();
    return {};
  }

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
  const [quote, setQuote] = useState({ i: -1, n: 0 });
  useEffect(() => {
    const pick = () => setQuote((q) => {
      let i = Math.floor(Math.random() * QUOTES.length);
      if (i === q.i) i = (i + 1) % QUOTES.length;
      return { i, n: q.n + 1 };
    });
    pick();
    const t = setInterval(pick, 15000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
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
    const clash = (events || []).filter((ev) => !ev.cancelled && ev.date === form.date && ev.time === form.time);
    if (clash.length && !form.confirmed) {
      setForm({ ...form, confirmed: true, err: "", warn: clash.map((ev) => `"${ev.title}" de ${ev.creator.name}`).join(", ") });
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
    const put = (list, s) => { const rest = list.filter((p) => p.id !== me); return status === s ? [...rest, meP] : rest; };
    setEvents((evs) => evs.map((ev) => ev.id !== id ? ev : {
      ...ev, mine: status,
      going: put(ev.going, "yes"), maybe: put(ev.maybe, "maybe"), notGoing: put(ev.notGoing, "no"),
    }));
    const { error: err } = await supabase.from("rsvps")
      .upsert({ event_id: id, user_id: me, name: name || "Escalador", status }, { onConflict: "event_id,user_id" });
    if (err) setError(friendlyError(err));
    load();
  }

  async function cancelEvent(id) {
    setEvents((evs) => evs.flatMap((e) => {
      if (e.id !== id) return [e];
      const others = [...e.going, ...e.maybe, ...e.notGoing].some((p) => p.id !== me);
      return others ? [{ ...e, cancelled: true }] : [];
    }));
    const { error: err } = await supabase.rpc("cancel_event", { p_id: id });
    if (err) setError(friendlyError(err));
    load();
  }

  function weekLabel(d) {
    const end = new Date(d); end.setDate(end.getDate() + 6);
    return `Semana del ${fmt(d)} al ${fmt(end)}`;
  }

  return (
    <div className="wrap">
      <header className="top">
        <h1><ClimberLogo /> <span className="brand">Everest <span>Training</span></span></h1>
        {me && profile && !needsSetup && !editing && !adminOpen && !asisOpen && <button className="btn primary newev" onClick={() => openForm(todayKey)}>+ Evento</button>}
        {session && (
          <div className="usermenu">
            <button className="who" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              <Avatar avatar={profile?.avatar} title={name} size={32} />
              <span className="hello">Hola, <strong>{name || "…"}</strong></span>
              <span className="caret" aria-hidden="true">▾</span>
            </button>
            {menu && (
              <div className="menu" role="menu">
                <button role="menuitem" onClick={openProfile}>🎨 Editar avatar y nombre</button>
                {isAdmin && <button role="menuitem" onClick={openAsis}>📊 Asistencia</button>}
                {isAdmin && <button role="menuitem" onClick={openAdmin}>🛡️ Admin</button>}
                <a role="menuitem" href="https://wa.me/34604926762" target="_blank" rel="noopener noreferrer" onClick={() => setMenu(false)}>💬 Contacta con climbpro</a>
                <button role="menuitem" onClick={signOut}>🚪 Salir</button>
              </div>
            )}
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

      {needsSetup && <ProfilePage first initial={{ name, avatar: seedAvatar(me) }} onSave={saveProfile} />}
      {!needsSetup && adminOpen && isAdmin && <AdminPage onBack={closeAdmin} />}
      {!needsSetup && asisOpen && isAdmin && <AsistenciaPage onBack={closeAsis} />}
      {!needsSetup && editing && profile && <ProfilePage initial={{ name, avatar: cleanAvatar(profile.avatar) || seedAvatar(me) }} onSave={(ed) => saveProfile(ed, closeProfile)} onBack={closeProfile} />}

      <Confetti burst={burst} />
      {session && !needsSetup && !editing && !adminOpen && !asisOpen && events === null && !error && <Loader text="Buscando eventos…" />}
      {session && profile && !needsSetup && !editing && !adminOpen && !asisOpen && <div className="days">
        {quote.i >= 0 && (
          <p className="quote" aria-live="polite">
            <span key={quote.n} className="quote-in">
              {`“${QUOTES[quote.i]}”`.split(" ").map((w, k) => <span key={k} className="qw" style={{ "--d": `${k * 55}ms` }}>{w} </span>)}
            </span>
          </p>
        )}
        {days.map((d, i) => {
          const list = (events || []).filter((e) => e.date === d.key);
          const isMonday = d.date.getDay() === 1;
          return (
            <Fragment key={d.key}>
            {(i === 0 || isMonday) && (
              <div className="sep"><span>{i === 0 && !isMonday ? `Esta semana · hasta el ${fmt(new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate() + ((7 - d.date.getDay()) % 7)))}` : weekLabel(d.date)}</span><Ridge /></div>
            )}
            <section className={`day${d.key === todayKey ? " today" : ""}${list.length === 0 && events !== null ? " empty" : ""}`}>
              <h2>
                <span className={`dname${d.date.getDay() % 6 === 0 || HOLIDAYS[d.key] ? " weekend" : ""}`}>{d.key === todayKey && <><TodaySun />Hoy · </>}<span className="dlabel"><span className="ini">{d.label[0]}</span>{d.label.slice(1)}</span>{d.date.getDay() === 5 && <FridayBeer />}</span>
                <small>{fmt(d.date)}</small>
                {HOLIDAYS[d.key]
                  ? <span className="fest" title={`Festivo: ${HOLIDAYS[d.key]}`}><Pennant /><span className="fname">{HOLIDAYS[d.key]}</span></span>
                  : d.date.getDay() % 6 === 0 && <span className="finde">finde</span>}
                {list.length === 0 && events !== null && d.key === todayKey && <SleepyClimber />}
                <span className="fill" />
                {me && <button className="plus" onClick={() => openForm(d.key)} aria-label={`Proponer evento el ${d.label.toLowerCase()} ${fmt(d.date)}`} title="Proponer evento">+</button>}
              </h2>
              {list.map((ev) => {
                const mine = ev.mine;
                if (ev.cancelled) return (
                  <div key={ev.id} className="ev cancelled">
                    <EventClock time={ev.time} size={30} />
                    <div className="body">
                      <div className="t"><s>{ev.title}</s> - <Person p={ev.creator} size={18} /></div>
                      <div className="meta">🚫 Este evento ha sido cancelado</div>
                    </div>
                  </div>
                );
                const phase = livePhase(ev, now, todayKey);
                if (phase) {
                  const end = new Date(`${ev.date}T${ev.time}`); end.setHours(end.getHours() + 2);
                  const many = ev.going.length > 1;
                  return (
                    <div key={ev.id} className="ev live">
                      <div className="lv-box"><LiveArt phase={phase} /></div>
                      <div className="body">
                        <span className="lv-tag"><i />{phase === "beer" ? "Después de escalar" : `En curso · hasta las ${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`}</span>
                        <div className="lv-who">{nameList(ev.going)} {phase === "beer" ? (many ? "están de cervezas." : "está de cervezas.") : (many ? "están escalando." : "está escalando.")}</div>
                        <div className="lv-sub">{ev.title} · desde las {ev.time}</div>
                        <span className="stack">{ev.going.slice(0, 6).map((p) => <Avatar key={p.id} avatar={p.avatar} title={p.name} size={22} />)}</span>
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={ev.id} className="ev">
                    <EventClock time={ev.time} />
                    <div className="body">
                      <div className="t">{ev.title} - <Person p={ev.creator} size={20} /></div>
                      {ev.place && <div className="meta">{ev.place}</div>}
                      <div className="ppl">
                        <Crowd cls="y" icon={<YesIcon />} label="Van" list={ev.going} empty="nadie aún" />
                        {ev.maybe.length > 0 && <Crowd cls="m" icon={<MaybeIcon />} label="Puede que sí" list={ev.maybe} />}
                        {ev.notGoing.length > 0 && <Crowd cls="n" icon={<XMark />} label="No van" list={ev.notGoing} />}
                      </div>
                    </div>
                    <RopeWall count={ev.going.length} />
                    {me && (
                      <div className="rsvp">
                        <div className="seg" role="group" aria-label="Tu respuesta">
                          <button aria-pressed={mine === "yes"} className={`yes${mine === "yes" ? " on" : ""}`} onClick={() => rsvp(ev.id, "yes")}>{(() => { const a = tap?.id === ev.id && tap.status === "yes"; return <YesIcon key={a ? tap.n : "s"} anim={a ? "snap" : null} />; })()}Voy</button>
                          <button aria-pressed={mine === "maybe"} className={`maybe${mine === "maybe" ? " on" : ""}`} onClick={() => rsvp(ev.id, "maybe")}>{(() => { const a = tap?.id === ev.id && tap.status === "maybe"; return <MaybeIcon key={a ? tap.n : "s"} anim={a ? "swing" : null} />; })()}Puede que sí</button>
                          <button aria-pressed={mine === "no"} className={`no${mine === "no" ? " on" : ""}`} onClick={() => rsvp(ev.id, "no")}>{(() => { const a = tap?.id === ev.id && tap.status === "no"; return <XMark key={a ? tap.n : "s"} anim={a} />; })()}No voy</button>
                        </div>
                        {ev.createdById === me && <button className="linkbtn" onClick={() => { setToCancel(ev); setTimeout(() => cancelDlg.current?.showModal(), 0); }}>Cancelar evento</button>}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
            </Fragment>
          );
        })}
        <div ref={sentinel}><Loader text="Cargando más días…" /></div>
      </div>}
      {session && profile && !needsSetup && !editing && !adminOpen && !asisOpen && <RappelScroll />}

      <dialog ref={cancelDlg} className="confirm-dlg" onClose={() => setToCancel(null)}>
        {toCancel && (() => {
          const d = new Date(toCancel.date + "T00:00");
          const others = [...toCancel.going, ...toCancel.maybe, ...toCancel.notGoing].filter((p) => p.id !== me).length;
          return (
            <form method="dialog" onSubmit={(e) => { e.preventDefault(); cancelEvent(toCancel.id); cancelDlg.current?.close(); }}>
              <strong>¿Cancelar este evento?</strong>
              <div className="confirm-ev">
                <EventClock time={toCancel.time} />
                <div>
                  <div className="t">{toCancel.title}</div>
                  <div className="meta">{DAYS[(d.getDay() + 6) % 7]} {d.toLocaleDateString("es-ES", { day: "numeric", month: "long" })} a las {toCancel.time}</div>
                </div>
              </div>
              <p className="meta">{others > 0
                ? `${others === 1 ? "Ya ha respondido 1 persona: verá" : `Ya han respondido ${others} personas: verán`} el evento como cancelado.`
                : "Nadie más ha respondido todavía, así que el evento desaparecerá."} No se puede deshacer.</p>
              <div className="row" style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" className="btn" onClick={() => cancelDlg.current?.close()} autoFocus>No, mantenerlo</button>
                <button className="btn danger">Sí, cancelar evento</button>
              </div>
            </form>
          );
        })()}
      </dialog>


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

// Fase en directo de un evento de hoy: magnesio (0-15 min), cordada (15 min - 2 h), cervezas (hasta fin del día)
const QUOTES = [
  "La cima es opcional, volver es obligatorio.",
  "Cada caída es una lección... o lessión.",
  "No mires lo que te falta, mira la siguiente presa.",
  "Si la montaña no te sube a ti, sube tu a la montaña.",
  "Confía en tus pies, tus brazos te lo agradecerán.",
  "El mejor escalador es el que más disfruta.",
  "Hoy un proyecto, mañana un calentamiento.",
  "Respira, chapa y sigue.",
  "Si no te asusta un poco, no es tu límite.",
  "Magnesio en las manos, arnes entre las piernas.",
  "Las vías difíciles se escalan presa a presa.",
  "Caer es parte del camino.",
  "Tienes un pie ahi!",
  "La montaña no se conquista, se comparte.",
  "Primero la cabeza, luego los brazos.",
  "Cada minuto, es un minuto menos para las cervezas.",
  "Estira los brazos Alex!",
  "Para ser morada... aprieta.",
  "Subil, y luego bajal.",
  "Subir una azul, no se merece un aplauso.",
  "Máxima altura, Máxima locura.",
  "El mes que viene venimos 2 veces por semana.",
  "No es miedo a saltar, es respeto a la gravedad.",
  "El magnesio como la cocaina, se comparte.",
  "Bajar culo, mover cadera.",
  "Estirar antes de entrenar (este paso es opcional)",
];

function livePhase(ev, now, todayKey) {
  if (!now || ev.date !== todayKey || ev.going.length === 0) return null;
  const mins = (now - new Date(`${ev.date}T${ev.time}`)) / 60000;
  if (mins < 0) return null;
  return mins < 15 ? "chalk" : mins < 120 ? "rope" : "beer";
}

function nameList(list) {
  const n = list.map((p) => p.name.split(" ")[0]);
  if (n.length === 1) return n[0];
  if (n.length <= 3) return `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`;
  return `${n.slice(0, 3).join(", ")} y ${n.length - 3} más`;
}

function Person({ p, size = 20 }) {
  return <span className="person"><Avatar avatar={p.avatar} title={p.name} size={size} />{p.name}</span>;
}

/** Fila de avatares superpuestos + nombres resumidos */
function Crowd({ cls, icon, label, list, empty }) {
  const names = list.map((p) => p.name.split(" ")[0]);
  const extra = list.length > 6 ? list.length - 6 : 0;
  return (
    <div className={`crowd ${cls}`} title={list.map((p) => p.name).join(", ")}>
      <div className="crowd-top">
        {icon}
        <span className="lbl">{label} ({list.length})</span>
        {list.length > 0 && <span className="stack">{list.slice(0, 6).map((p) => <Avatar key={p.id} avatar={p.avatar} title={p.name} size={24} />)}{extra > 0 && <span className="more">+{extra}</span>}</span>}
      </div>
      <div className="names">{list.length ? names.join(", ") : empty}</div>
    </div>
  );
}

function People({ list }) {
  return <span className="people">{list.map((p) => <Person key={p.id} p={p} />)}</span>;
}

/** Página de perfil (primera vez y edición). Pensada para móvil: nombre y "Guardar" arriba,
 *  para que sigan visibles cuando el teclado ocupa la parte de abajo de la pantalla. */
function ProfilePage({ initial, first = false, onSave, onBack }) {
  const [ed, setEd] = useState(initial);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  async function save(e) {
    e?.preventDefault();
    if (saving) return;
    setSaving(true); setErr("");
    const r = await onSave(ed);
    if (r?.err) { setErr(r.err); setSaving(false); }
  }
  return (
    <form className="ppage" onSubmit={save}>
      <div className="ppage-bar">
        {onBack ? <button type="button" className="back" onClick={onBack} aria-label="Volver">←</button> : <span className="back-sp" />}
        <strong>{first ? "Crea tu avatar" : "Tu perfil"}</strong>
        <button className="btn primary" disabled={saving}>{saving ? "Guardando…" : first ? "Entrar" : "Guardar"}</button>
      </div>
      {first && <p className="ppage-hi">¡Bienvenido a la cordada! 🧗 Así te reconocerá el grupo en cada evento. Podrás cambiarlo cuando quieras.</p>}
      <div className="ppage-id">
        <div className="ppage-av">
          <Avatar avatar={ed.avatar} size={72} />
          <button type="button" className="dice" onClick={() => setEd({ ...ed, avatar: randomAvatar() })} aria-label="Avatar al azar" title="Avatar al azar">🎲</button>
        </div>
        <label>Tu nombre
          <input value={ed.name} maxLength={60} required enterKeyHint="done" autoComplete="nickname"
            onChange={(e) => setEd({ ...ed, name: e.target.value })} />
        </label>
      </div>
      {err && <span className="err">{err}</span>}
      <AvatarEditor preview={false} value={ed.avatar} onChange={(avatar) => setEd({ ...ed, avatar })} />
      <button className="btn primary big ppage-bottom" disabled={saving}>{saving ? "Guardando…" : first ? "Guardar y entrar" : "Guardar cambios"}</button>
    </form>
  );
}

/** Banderín de fiesta para los festivos */
function Pennant() {
  return (
    <svg viewBox="0 0 22 14" width="22" height="14" aria-label="Festivo" role="img">
      <path d="M1 2 Q11 6 21 2" fill="none" stroke="var(--muted)" strokeWidth="1" />
      <path d="M3 2.6 L5 8 L7 3.5Z" fill="#e0703a" /><path d="M9 3.6 L11 9 L13 3.8Z" fill="#3b6fb6" /><path d="M15 3.4 L17 8.6 L19 2.9Z" fill="#2f7d4a" />
    </svg>
  );
}
