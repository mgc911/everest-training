import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const configured = Boolean(url && key);

// Sin variables de entorno (p. ej. en el build) usamos un marcador para no romper el prerender
export const supabase = createClient(url || "https://not-configured.supabase.co", key || "not-configured", {
  auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
});

const pad = (n) => String(n).padStart(2, "0");
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// Carga los eventos desde hoy con sus respuestas, en el formato que usa la página
export async function fetchEvents(me) {
  const { data, error } = await supabase
    .from("events")
    .select("id, title, date, time, notes, created_by, created_by_name, rsvps(user_id, name, status)")
    .gte("date", todayIso())
    .order("date").order("time");
  if (error) throw error;
  return data.map((e) => {
    const by = (s) => e.rsvps.filter((r) => r.status === s).map((r) => r.name).sort((a, b) => a.localeCompare(b));
    return {
      id: e.id, title: e.title, date: e.date, time: e.time.slice(0, 5), place: e.notes,
      createdBy: e.created_by_name, createdById: e.created_by,
      going: by("yes"), maybe: by("maybe"), notGoing: by("no"),
      mine: e.rsvps.find((r) => r.user_id && r.user_id === me)?.status || null,
    };
  });
}

export function friendlyError(err) {
  const m = err?.message || "";
  if (/demasiados|fecha del evento/.test(m)) return m;
  if (/check constraint/.test(m)) return "Algún dato no es válido (revisa la longitud del título o las notas).";
  return "No se pudo guardar. Inténtalo de nuevo.";
}
