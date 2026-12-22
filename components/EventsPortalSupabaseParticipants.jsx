import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Search, MapPin, Clock, Plus, X, Ticket, ArrowUpRight, CalendarDays,
  LayoutList, ShieldCheck, LogOut, UserPlus, LogIn, Pencil, Trash2,
  Users, CheckCircle2, Loader2, AlertTriangle,
} from "lucide-react";

/* ================================================================
   SUPABASE CONFIG — fill these in with your project's values
   (Project Settings > API in the Supabase dashboard).
   Run supabase-schema.sql in the SQL editor first.
   ================================================================ */
const SUPABASE_URL = "https://isebjbaahztudmqxjawn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Fh81-JkKYqb-aki-yMOrkg_91C8WvI8";


/* ------------------------------------------------------------------ */
/*  Thin Supabase client — plain fetch, no SDK needed                  */
/* ------------------------------------------------------------------ */

async function sb(path, { method = "GET", body, token, extraHeaders = {} } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...extraHeaders,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && (data.message || data.msg)) || `Request failed (${res.status})`);
  return data;
}

async function sbAuth(path, body) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || data.error || "Auth request failed");
  return data;
}

const SESSION_KEY = "signal-supabase-session";

/* ------------------------------------------------------------------ */
/*  Session storage — plain localStorage.                              */
/*  (This app runs standalone, outside the claude.ai artifact sandbox, */
/*  so the sandbox-only window.storage API is not used here.)          */
/* ------------------------------------------------------------------ */
const sessionStore = {
  async get(key) {
    try {
      const v = localStorage.getItem(key);
      return v ? { value: v } : null;
    } catch {
      return null;
    }
  },
  async set(key, value) {
    try {
      localStorage.setItem(key, value);
      return { value };
    } catch {
      return null;
    }
  },
  async delete(key) {
    try {
      localStorage.removeItem(key);
    } catch {}
  },
};

/* ------------------------------------------------------------------ */
/*  Design tokens                                                      */
/* ------------------------------------------------------------------ */

const TOKENS = {
  ink: "#12172B", inkSoft: "#1B2140", paper: "#FBF8F2", paperDim: "#EFE9DC",
  hairline: "#333B5C", amber: "#F2A93B", teal: "#4C9187", rose: "#E8637A",
  textDim: "#9AA0C0", danger: "#E8637A",
};
const CATEGORY_COLOR = { Conference: TOKENS.amber, Workshop: TOKENS.teal, Meetup: TOKENS.rose, Performance: "#8B7FD1" };
const CATEGORIES = ["Conference", "Workshop", "Meetup", "Performance"];

function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return {
    day: d.toLocaleDateString("en-US", { day: "2-digit" }),
    month: d.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
    full: d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
  };
}
function daysUntil(iso) {
  const now = new Date("2026-07-06T00:00:00");
  return Math.round((new Date(iso + "T00:00:00") - now) / 86400000);
}

const inputStyle = { backgroundColor: TOKENS.ink, color: TOKENS.paper, border: `1px solid ${TOKENS.hairline}` };
function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold tracking-wide" style={{ color: TOKENS.textDim }}>{label}</span>
      {children}
    </label>
  );
}
function Modal({ children, onClose, width = "max-w-md" }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50" style={{ backgroundColor: "rgba(10,12,24,0.72)" }} onClick={onClose}>
      <div className={`w-full ${width} rounded-lg p-6 max-h-[85vh] overflow-y-auto`} style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
function StubBadge({ iso }) {
  const { day, month } = fmtDate(iso);
  return (
    <div className="relative flex flex-col items-center justify-center shrink-0" style={{ width: 72 }}>
      <div className="w-full flex flex-col items-center justify-center py-3 rounded-t-md" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}>
        <span className="text-[10px] tracking-[0.2em] font-semibold">{month}</span>
        <span className="text-2xl font-bold leading-none mt-1" style={{ fontFamily: "'Fraunces', serif" }}>{day}</span>
      </div>
      <div className="w-full flex justify-between px-1" style={{ borderTop: `2px dashed ${TOKENS.ink}`, backgroundColor: TOKENS.paper }}>
        <div className="w-2 h-2 rounded-full -mt-1 -ml-1" style={{ backgroundColor: TOKENS.ink }} />
        <div className="w-2 h-2 rounded-full -mt-1 -mr-1" style={{ backgroundColor: TOKENS.ink }} />
      </div>
      <div className="w-full py-2 rounded-b-md" style={{ backgroundColor: TOKENS.paperDim }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Config banner — shown until you fill in real credentials           */
/* ------------------------------------------------------------------ */

function ConfigWarning() {
  if (SUPABASE_URL !== "https://YOUR-PROJECT.supabase.co") return null;
  return (
    <div className="flex items-start gap-3 p-4 rounded-lg mb-6" style={{ backgroundColor: `${TOKENS.danger}15`, border: `1px solid ${TOKENS.danger}55` }}>
      <AlertTriangle size={18} style={{ color: TOKENS.danger }} className="shrink-0 mt-0.5" />
      <p className="text-sm" style={{ color: TOKENS.paper }}>
        Set <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> at the top of this file, and run{" "}
        <code>supabase-schema.sql</code> in your project's SQL editor. Until then, the app can't reach a database.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Auth modal                                                         */
/* ------------------------------------------------------------------ */

function AuthModal({ mode, setMode, onClose, onLogin, onSignup, error, busy }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = () => (mode === "login" ? onLogin(form.email.trim(), form.password) : onSignup(form.name.trim(), form.email.trim(), form.password));

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{mode === "login" ? "Sign in" : "Create your account"}</h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        {mode === "signup" && (
          <Field label="Full name"><input value={form.name} onChange={set("name")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="Jamie Rivera" /></Field>
        )}
        <Field label="Email"><input value={form.email} onChange={set("email")} type="email" className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="you@example.com" /></Field>
        <Field label="Password"><input value={form.password} onChange={set("password")} type="password" className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="At least 6 characters" /></Field>
        {error && <p className="text-xs" style={{ color: TOKENS.danger }}>{error}</p>}
        <button onClick={submit} disabled={busy} className="mt-1 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {busy && <Loader2 size={14} className="animate-spin" />} {mode === "login" ? "Sign in" : "Sign up"}
        </button>
        <p className="text-xs text-center mt-1" style={{ color: TOKENS.textDim }}>
          {mode === "login" ? <>New here? <button className="underline" onClick={() => setMode("signup")}>Create an account</button></>
            : <>Already registered? <button className="underline" onClick={() => setMode("login")}>Sign in</button></>}
        </p>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Event card + browse view                                           */
/* ------------------------------------------------------------------ */

function ParticipantsModal({ ev, initial = [], onClose, onSubmit, busy }) {
  const [names, setNames] = useState(initial.length ? initial : [""]);
  const updateName = (i, v) => setNames((prev) => prev.map((n, idx) => (idx === i ? v : n)));
  const addRow = () => setNames((prev) => [...prev, ""]);
  const removeRow = (i) => setNames((prev) => prev.filter((_, idx) => idx !== i));
  const submit = () => onSubmit(names.map((n) => n.trim()).filter(Boolean));

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Who's coming?</h2>
          <p className="text-xs mt-0.5" style={{ color: TOKENS.textDim }}>{ev.title}</p>
        </div>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-xs" style={{ color: TOKENS.textDim }}>Add a partner or any guests joining you — optional, leave blank if it's just you.</p>
        {names.map((n, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={n}
              onChange={(e) => updateName(i, e.target.value)}
              placeholder={`Guest ${i + 1} name`}
              className="flex-1 px-3 py-2 rounded text-sm outline-none"
              style={inputStyle}
            />
            {names.length > 1 && (
              <button onClick={() => removeRow(i)} style={{ color: TOKENS.danger }}><X size={16} /></button>
            )}
          </div>
        ))}
        <button onClick={addRow} className="text-xs self-start flex items-center gap-1" style={{ color: TOKENS.amber }}>
          <Plus size={13} /> Add another guest
        </button>
        <button
          onClick={submit}
          disabled={busy}
          className="mt-2 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}
        >
          {busy && <Loader2 size={14} className="animate-spin" />} Confirm registration
        </button>
      </div>
    </Modal>
  );
}

function EventCard({ ev, registered, seatsTaken, currentUser, onRegister, onCancel }) {
  const { weekday } = fmtDate(ev.date);
  const dLeft = daysUntil(ev.date);
  const color = CATEGORY_COLOR[ev.category];
  const full = ev.capacity != null && seatsTaken >= ev.capacity;
  return (
    <div className="flex gap-4 p-4 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
      <StubBadge iso={ev.date} />
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full tracking-wide" style={{ backgroundColor: `${color}22`, color }}>{ev.category}</span>
          <span className="text-[11px]" style={{ color: TOKENS.textDim, fontFamily: "'JetBrains Mono', monospace" }}>
            {weekday} · {dLeft === 0 ? "today" : dLeft === 1 ? "tomorrow" : `in ${dLeft}d`}
          </span>
          {full && <span className="text-[11px] font-semibold" style={{ color: TOKENS.danger }}>FULL</span>}
        </div>
        <h3 className="text-lg leading-snug" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{ev.title}</h3>
        <p className="text-sm leading-relaxed" style={{ color: TOKENS.textDim }}>{ev.blurb}</p>
        <div className="flex items-center gap-4 mt-1 flex-wrap">
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><Clock size={13} style={{ color }} /> {ev.time?.slice(0, 5)}</span>
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><MapPin size={13} style={{ color }} /> {ev.venue}</span>
          <span className="text-xs" style={{ color: TOKENS.textDim }}>{seatsTaken}{ev.capacity != null ? ` / ${ev.capacity}` : ""} going</span>
        </div>
      </div>
      {registered ? (
        <button onClick={() => onCancel(ev.id)} className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5" style={{ color: TOKENS.textDim, border: `1px solid ${TOKENS.hairline}` }}>
          <CheckCircle2 size={14} style={{ color: TOKENS.teal }} /> Registered
        </button>
      ) : (
        <button onClick={() => onRegister(ev.id)} disabled={full} className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40" style={{ backgroundColor: color, color: TOKENS.ink }}>
          {full ? "Full" : currentUser ? "Register" : "Sign in to register"} <ArrowUpRight size={14} />
        </button>
      )}
    </div>
  );
}

function BrowseView({ events, seatCounts, myRegisteredIds, currentUser, onRegister, onCancel, onNeedAuth }) {
  const [query, setQuery] = useState("");
  const [activeCats, setActiveCats] = useState([]);
  const [registeringEv, setRegisteringEv] = useState(null);
  const [regBusy, setRegBusy] = useState(false);
  const toggleCat = (c) => setActiveCats((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const sorted = useMemo(() => [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [events]);
  const filtered = sorted.filter((ev) => {
    const q = !query || ev.title.toLowerCase().includes(query.toLowerCase()) || ev.venue.toLowerCase().includes(query.toLowerCase());
    const c = activeCats.length === 0 || activeCats.includes(ev.category);
    return q && c;
  });
  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach((ev) => {
      const label = new Date(ev.date + "T00:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" });
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(ev);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const next = sorted[0];
  const handleRegister = (id) => {
    if (!currentUser) return onNeedAuth();
    setRegisteringEv(events.find((e) => e.id === id));
  };

  return (
    <div>
      {next && (
        <div className="w-full py-2 px-4 mb-8 flex items-center gap-3 overflow-hidden rounded-full" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          <Ticket size={15} className="shrink-0" />
          <span className="text-xs font-semibold tracking-wide whitespace-nowrap overflow-hidden text-ellipsis">
            NEXT UP — {next.title.toUpperCase()} · {fmtDate(next.date).full.toUpperCase()}
          </span>
        </div>
      )}
      <div className="flex flex-col gap-3 mb-8">
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-full" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
          <Search size={16} style={{ color: TOKENS.textDim }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events or venues" className="flex-1 bg-transparent outline-none text-sm" style={{ color: TOKENS.paper }} />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {CATEGORIES.map((c) => {
            const active = activeCats.includes(c);
            const color = CATEGORY_COLOR[c];
            return (
              <button key={c} onClick={() => toggleCat(c)} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={active ? { backgroundColor: color, color: TOKENS.ink } : { color, border: `1px solid ${color}55` }}>{c}</button>
            );
          })}
          {activeCats.length > 0 && <button onClick={() => setActiveCats([])} className="text-xs px-2 py-1.5" style={{ color: TOKENS.textDim }}>Clear</button>}
          <div className="flex-1" />
          <span className="text-xs flex items-center gap-1.5" style={{ color: TOKENS.textDim }}><LayoutList size={13} /> {filtered.length} upcoming</span>
        </div>
      </div>
      {grouped.length === 0 && (
        <div className="text-center py-16 rounded-lg" style={{ border: `1px dashed ${TOKENS.hairline}`, color: TOKENS.textDim }}>
          <CalendarDays className="mx-auto mb-3" size={28} /><p className="text-sm">Nothing matches that yet.</p>
        </div>
      )}
      <div className="flex flex-col gap-10">
        {grouped.map(([label, evs]) => (
          <div key={label}>
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-xs font-semibold tracking-[0.25em]" style={{ color: TOKENS.textDim }}>{label.toUpperCase()}</h2>
              <div className="flex-1 h-px" style={{ backgroundColor: TOKENS.hairline }} />
            </div>
            <div className="flex flex-col gap-3">
              {evs.map((ev) => (
                <EventCard key={ev.id} ev={ev} registered={myRegisteredIds.has(ev.id)} seatsTaken={seatCounts[ev.id] || 0} currentUser={currentUser} onRegister={handleRegister} onCancel={onCancel} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {registeringEv && (
        <ParticipantsModal
          ev={registeringEv}
          busy={regBusy}
          onClose={() => setRegisteringEv(null)}
          onSubmit={async (participants) => {
            setRegBusy(true);
            try {
              await onRegister(registeringEv.id, participants);
              setRegisteringEv(null);
            } finally {
              setRegBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}

function MyTicketsView({ events, myRegs, onCancel, onUpdateParticipants }) {
  const [editingReg, setEditingReg] = useState(null); // { r, ev }
  const [busy, setBusy] = useState(false);

  const mine = myRegs
    .map((r) => ({ r, ev: events.find((e) => e.id === r.event_id) }))
    .filter((x) => x.ev)
    .sort((a, b) => (a.ev.date + a.ev.time).localeCompare(b.ev.date + b.ev.time));
  if (mine.length === 0) {
    return (
      <div className="text-center py-16 rounded-lg" style={{ border: `1px dashed ${TOKENS.hairline}`, color: TOKENS.textDim }}>
        <Ticket className="mx-auto mb-3" size={28} /><p className="text-sm">No tickets yet. Browse events and register for one.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {mine.map(({ r, ev }) => (
        <div key={r.id} className="flex gap-4 p-4 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
          <StubBadge iso={ev.date} />
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full tracking-wide w-fit" style={{ backgroundColor: `${CATEGORY_COLOR[ev.category]}22`, color: CATEGORY_COLOR[ev.category] }}>{ev.category}</span>
            <h3 className="text-lg leading-snug" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{ev.title}</h3>
            <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.textDim }}><MapPin size={13} /> {ev.venue} · {ev.time?.slice(0, 5)}</span>
            <span className="flex items-center gap-1.5 text-xs mt-1" style={{ color: TOKENS.paper }}>
              <Users size={13} style={{ color: TOKENS.textDim }} />
              {r.participants && r.participants.length > 0 ? `With ${r.participants.join(", ")}` : "Just you"}
              <button onClick={() => setEditingReg({ r, ev })} className="underline ml-1" style={{ color: TOKENS.amber }}>edit</button>
            </span>
          </div>
          <button onClick={() => onCancel(ev.id)} className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold" style={{ color: TOKENS.danger, border: `1px solid ${TOKENS.danger}55` }}>Cancel</button>
        </div>
      ))}

      {editingReg && (
        <ParticipantsModal
          ev={editingReg.ev}
          initial={editingReg.r.participants || []}
          busy={busy}
          onClose={() => setEditingReg(null)}
          onSubmit={async (participants) => {
            setBusy(true);
            try {
              await onUpdateParticipants(editingReg.r.id, participants);
              setEditingReg(null);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Admin: event form + registrants modal                              */
/* ------------------------------------------------------------------ */

function EventFormModal({ initial, onClose, onSave, busy }) {
  const [form, setForm] = useState(initial
    ? { ...initial, time: initial.time?.slice(0, 5) }
    : { title: "", category: "Meetup", date: "2026-07-15", time: "18:00", venue: "", blurb: "", capacity: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = () => {
    if (!form.title.trim() || !form.venue.trim()) return;
    onSave({ title: form.title, category: form.category, date: form.date, time: form.time, venue: form.venue, blurb: form.blurb, capacity: form.capacity === "" ? null : Number(form.capacity) });
  };
  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{initial ? "Edit event" : "New event"}</h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        <Field label="Title"><input value={form.title} onChange={set("title")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} /></Field>
        <div className="flex gap-3">
          <Field label="Date"><input type="date" value={form.date} onChange={set("date")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle} /></Field>
          <Field label="Time"><input type="time" value={form.time} onChange={set("time")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle} /></Field>
        </div>
        <div className="flex gap-3">
          <Field label="Category">
            <select value={form.category} onChange={set("category")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Capacity (blank = unlimited)"><input type="number" min="0" value={form.capacity ?? ""} onChange={set("capacity")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle} /></Field>
        </div>
        <Field label="Venue"><input value={form.venue} onChange={set("venue")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} /></Field>
        <Field label="Description"><textarea rows={2} value={form.blurb || ""} onChange={set("blurb")} className="px-3 py-2 rounded text-sm outline-none resize-none" style={inputStyle} /></Field>
        <button onClick={submit} disabled={busy} className="mt-1 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {busy && <Loader2 size={14} className="animate-spin" />} {initial ? "Save changes" : "Publish event"}
        </button>
      </div>
    </Modal>
  );
}

function RegistrantsModal({ ev, rows, onClose, onRemove }) {
  return (
    <Modal onClose={onClose} width="max-w-lg">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{ev.title}</h2>
          <p className="text-xs mt-0.5" style={{ color: TOKENS.textDim }}>{rows.length} registered{ev.capacity != null ? ` of ${ev.capacity}` : ""}</p>
        </div>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm py-8 text-center" style={{ color: TOKENS.textDim }}>No one has registered yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center justify-between px-3 py-2.5 rounded" style={{ backgroundColor: TOKENS.ink, border: `1px solid ${TOKENS.hairline}` }}>
              <div>
                <p className="text-sm" style={{ color: TOKENS.paper }}>{r.profiles?.name}</p>
                <p className="text-xs" style={{ color: TOKENS.textDim }}>{r.profiles?.email}</p>
                {r.participants && r.participants.length > 0 && (
                  <p className="text-xs mt-0.5" style={{ color: TOKENS.teal }}>+ {r.participants.join(", ")}</p>
                )}
              </div>
              <button onClick={() => onRemove(r.id)} title="Remove registrant" style={{ color: TOKENS.danger }}><X size={16} /></button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function AdminView({ events, seatCounts, fetchRegistrants, onAdd, onUpdate, onDelete, onRemoveRegistrant, profileCount }) {
  const [editing, setEditing] = useState(null);
  const [viewingRegs, setViewingRegs] = useState(null);
  const [regRows, setRegRows] = useState([]);
  const [busy, setBusy] = useState(false);

  const sorted = [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const totalRegs = Object.values(seatCounts).reduce((a, b) => a + b, 0);

  const openRegistrants = async (ev) => {
    setViewingRegs(ev);
    setRegRows(await fetchRegistrants(ev.id));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Admin console</h2>
          <p className="text-xs mt-1" style={{ color: TOKENS.textDim }}>{events.length} events · {totalRegs} total registrations · {profileCount} clients</p>
        </div>
        <button onClick={() => setEditing("new")} className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}><Plus size={16} /> New event</button>
      </div>
      <div className="flex flex-col gap-2.5">
        {sorted.map((ev) => {
          const count = seatCounts[ev.id] || 0;
          const color = CATEGORY_COLOR[ev.category];
          return (
            <div key={ev.id} className="flex items-center gap-4 p-3.5 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
              <div className="w-14 shrink-0 text-center">
                <div className="text-[10px] font-semibold" style={{ color: TOKENS.textDim }}>{fmtDate(ev.date).month}</div>
                <div className="text-lg font-bold" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{fmtDate(ev.date).day}</div>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0" style={{ backgroundColor: `${color}22`, color }}>{ev.category}</span>
              <div className="flex-1 min-w-0"><p className="text-sm truncate" style={{ color: TOKENS.paper }}>{ev.title}</p><p className="text-xs truncate" style={{ color: TOKENS.textDim }}>{ev.venue} · {ev.time?.slice(0, 5)}</p></div>
              <button onClick={() => openRegistrants(ev)} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full shrink-0" style={{ color: TOKENS.paper, border: `1px solid ${TOKENS.hairline}` }}><Users size={13} /> {count}{ev.capacity != null ? `/${ev.capacity}` : ""}</button>
              <button onClick={() => setEditing(ev)} className="shrink-0" style={{ color: TOKENS.textDim }}><Pencil size={16} /></button>
              <button onClick={() => onDelete(ev.id)} className="shrink-0" style={{ color: TOKENS.danger }}><Trash2 size={16} /></button>
            </div>
          );
        })}
      </div>
      {editing && (
        <EventFormModal
          initial={editing === "new" ? null : editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            setBusy(true);
            try { editing === "new" ? await onAdd(data) : await onUpdate(editing.id, data); setEditing(null); }
            finally { setBusy(false); }
          }}
        />
      )}
      {viewingRegs && (
        <RegistrantsModal ev={viewingRegs} rows={regRows}
          onClose={() => setViewingRegs(null)}
          onRemove={async (regId) => { await onRemoveRegistrant(regId); setRegRows(await fetchRegistrants(viewingRegs.id)); }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Root app                                                            */
/* ------------------------------------------------------------------ */

export default function EventsPortal() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null); // { access_token, refresh_token, user_id }
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [seatCounts, setSeatCounts] = useState({});
  const [myRegs, setMyRegs] = useState([]);
  const [profileCount, setProfileCount] = useState(0);
  const [view, setView] = useState("browse");
  const [authMode, setAuthMode] = useState(null);
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const token = session?.access_token;

  const loadPublicData = useCallback(async () => {
    const [ev, counts] = await Promise.all([
      sb("events?select=*&order=date.asc"),
      sb("event_seat_counts?select=*"),
    ]);
    setEvents(ev || []);
    const map = {};
    (counts || []).forEach((c) => { map[c.event_id] = c.seats_taken; });
    setSeatCounts(map);
  }, []);

  const loadMyRegs = useCallback(async (tok, userId) => {
    if (!tok || !userId) { setMyRegs([]); return; }
    setMyRegs((await sb(`registrations?user_id=eq.${userId}&select=*`, { token: tok })) || []);
  }, []);

  // initial load
  useEffect(() => {
    (async () => {
      try { await loadPublicData(); } catch (e) { console.error(e); }

      try {
        const stored = await sessionStore.get(SESSION_KEY);
        if (stored?.value) {
          const parsed = JSON.parse(stored.value);
          const fresh = await sbAuth("token?grant_type=refresh_token", { refresh_token: parsed.refresh_token });
          const newSession = { access_token: fresh.access_token, refresh_token: fresh.refresh_token, user_id: fresh.user.id };
          setSession(newSession);
          await sessionStore.set(SESSION_KEY, JSON.stringify(newSession));
          const prof = await sb(`profiles?id=eq.${newSession.user_id}&select=*`, { token: newSession.access_token });
          if (prof?.[0]) setProfile(prof[0]);
          await loadMyRegs(newSession.access_token, newSession.user_id);
        }
      } catch {
        try { await sessionStore.delete(SESSION_KEY); } catch {}
      }
      setLoading(false);
    })();
  }, [loadPublicData, loadMyRegs]);

  // ---- auth ----
  const handleLogin = async (email, password) => {
    setAuthBusy(true); setAuthError("");
    try {
      const data = await sbAuth("token?grant_type=password", { email, password });
      const newSession = { access_token: data.access_token, refresh_token: data.refresh_token, user_id: data.user.id };
      setSession(newSession);
      await sessionStore.set(SESSION_KEY, JSON.stringify(newSession));
      const prof = await sb(`profiles?id=eq.${newSession.user_id}&select=*`, { token: newSession.access_token });
      setProfile(prof?.[0] || null);
      await loadMyRegs(newSession.access_token, newSession.user_id);
      setAuthMode(null);
      setView(prof?.[0]?.role === "admin" ? "admin" : "browse");
    } catch (e) { setAuthError(e.message); }
    finally { setAuthBusy(false); }
  };

  const handleSignup = async (name, email, password) => {
    setAuthBusy(true); setAuthError("");
    try {
      const data = await sbAuth("signup", { email, password, data: { name } });
      if (data.access_token) {
        const newSession = { access_token: data.access_token, refresh_token: data.refresh_token, user_id: data.user.id };
        setSession(newSession);
        await sessionStore.set(SESSION_KEY, JSON.stringify(newSession));
        const prof = await sb(`profiles?id=eq.${newSession.user_id}&select=*`, { token: newSession.access_token });
        setProfile(prof?.[0] || null);
        setAuthMode(null);
        setView("browse");
      } else {
        setAuthError("Check your email to confirm your account, then sign in.");
        setAuthMode("login");
      }
    } catch (e) { setAuthError(e.message); }
    finally { setAuthBusy(false); }
  };

  const handleLogout = async () => {
    setSession(null); setProfile(null); setMyRegs([]); setView("browse");
    try { await sessionStore.delete(SESSION_KEY); } catch {}
  };

  // ---- registrations ----
  const registerForEvent = async (eventId, participants = []) => {
    if (!token || !profile) return;
    try {
      await sb("registrations", { method: "POST", token, body: { event_id: eventId, user_id: profile.id, participants } });
      await Promise.all([loadPublicData(), loadMyRegs(token, profile.id)]);
    } catch (e) { console.error(e); }
  };
  const cancelRegistration = async (eventId) => {
    if (!token || !profile) return;
    try {
      await sb(`registrations?event_id=eq.${eventId}&user_id=eq.${profile.id}`, { method: "DELETE", token });
      await Promise.all([loadPublicData(), loadMyRegs(token, profile.id)]);
    } catch (e) { console.error(e); }
  };
  const updateParticipants = async (regId, participants) => {
    if (!token || !profile) return;
    try {
      await sb(`registrations?id=eq.${regId}`, { method: "PATCH", token, body: { participants } });
      await loadMyRegs(token, profile.id);
    } catch (e) { console.error(e); }
  };

  // ---- admin ----
  const addEvent = async (data) => { await sb("events", { method: "POST", token, body: data }); await loadPublicData(); };
  const updateEvent = async (id, data) => { await sb(`events?id=eq.${id}`, { method: "PATCH", token, body: data }); await loadPublicData(); };
  const deleteEvent = async (id) => { await sb(`events?id=eq.${id}`, { method: "DELETE", token }); await loadPublicData(); };
  const fetchRegistrants = async (eventId) => (await sb(`registrations?event_id=eq.${eventId}&select=*,profiles(name,email)`, { token })) || [];
  const removeRegistrant = async (regId) => { await sb(`registrations?id=eq.${regId}`, { method: "DELETE", token }); await loadPublicData(); };

  useEffect(() => {
    if (profile?.role === "admin" && token) {
      sb("profiles?select=id&role=eq.client", { token }).then((r) => setProfileCount(r?.length || 0)).catch(() => {});
    }
  }, [profile, token]);

  const myRegisteredIds = useMemo(() => new Set(myRegs.map((r) => r.event_id)), [myRegs]);

  if (loading) {
    return (
      <div className="w-full min-h-[400px] flex items-center justify-center" style={{ backgroundColor: TOKENS.ink }}>
        <Loader2 className="animate-spin" size={22} style={{ color: TOKENS.amber }} />
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen" style={{ backgroundColor: TOKENS.ink, fontFamily: "Inter, sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,400;0,600;0,700;1,500&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');`}</style>
      <div className="max-w-4xl mx-auto px-5 py-10">
        <ConfigWarning />
        <div className="flex items-start justify-between mb-8 flex-wrap gap-4">
          <div>
            <h1 className="text-4xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Signal</h1>
            <p className="text-sm mt-1" style={{ color: TOKENS.textDim }}>What's on around the city — kept short, kept current.</p>
          </div>
          <div className="flex items-center gap-3">
            {profile ? (
              <>
                <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-full" style={{ border: `1px solid ${TOKENS.hairline}`, color: TOKENS.paper }}>
                  {profile.role === "admin" && <ShieldCheck size={14} style={{ color: TOKENS.amber }} />} {profile.name}
                </div>
                <button onClick={handleLogout} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full" style={{ color: TOKENS.textDim, border: `1px solid ${TOKENS.hairline}` }}><LogOut size={14} /> Log out</button>
              </>
            ) : (
              <>
                <button onClick={() => { setAuthMode("login"); setAuthError(""); }} className="flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full" style={{ color: TOKENS.paper, border: `1px solid ${TOKENS.hairline}` }}><LogIn size={14} /> Sign in</button>
                <button onClick={() => { setAuthMode("signup"); setAuthError(""); }} className="flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full font-semibold" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}><UserPlus size={14} /> Sign up</button>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 mb-8 p-1 rounded-full w-fit" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
          <button onClick={() => setView("browse")} className="text-xs font-semibold px-4 py-2 rounded-full" style={view === "browse" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}>Browse events</button>
          {profile?.role === "client" && <button onClick={() => setView("mine")} className="text-xs font-semibold px-4 py-2 rounded-full" style={view === "mine" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}>My tickets</button>}
          {profile?.role === "admin" && <button onClick={() => setView("admin")} className="text-xs font-semibold px-4 py-2 rounded-full flex items-center gap-1.5" style={view === "admin" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}><ShieldCheck size={13} /> Admin</button>}
        </div>

        {view === "browse" && (
          <BrowseView events={events} seatCounts={seatCounts} myRegisteredIds={myRegisteredIds} currentUser={profile}
            onRegister={registerForEvent} onCancel={cancelRegistration}
            onNeedAuth={() => { setAuthMode("login"); setAuthError(""); }} />
        )}
        {view === "mine" && profile && <MyTicketsView events={events} myRegs={myRegs} onCancel={cancelRegistration} onUpdateParticipants={updateParticipants} />}
        {view === "admin" && profile?.role === "admin" && (
          <AdminView events={events} seatCounts={seatCounts} profileCount={profileCount}
            fetchRegistrants={fetchRegistrants} onAdd={addEvent} onUpdate={updateEvent}
            onDelete={deleteEvent} onRemoveRegistrant={removeRegistrant} />
        )}
      </div>

      {authMode && (
        <AuthModal mode={authMode} setMode={(m) => { setAuthMode(m); setAuthError(""); }} onClose={() => setAuthMode(null)}
          onLogin={handleLogin} onSignup={handleSignup} error={authError} busy={authBusy} />
      )}
    </div>
  );
}
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Search, MapPin, Clock, Plus, X, Ticket, ArrowUpRight, CalendarDays,
  LayoutList, ShieldCheck, LogOut, UserPlus, LogIn, Pencil, Trash2,
  Users, CheckCircle2, Loader2, AlertTriangle,
} from "lucide-react";

/* ================================================================
   SUPABASE CONFIG — fill these in with your project's values
   (Project Settings > API in the Supabase dashboard).
   Run supabase-schema.sql in the SQL editor first.
   ================================================================ */
const SUPABASE_URL = "https://isebjbaahztudmqxjawn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Fh81-JkKYqb-aki-yMOrkg_91C8WvI8";


/* ------------------------------------------------------------------ */
/*  Thin Supabase client — plain fetch, no SDK needed                  */
/* ------------------------------------------------------------------ */

async function sb(path, { method = "GET", body, token, extraHeaders = {} } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...extraHeaders,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && (data.message || data.msg)) || `Request failed (${res.status})`);
  return data;
}

async function sbAuth(path, body) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || data.error || "Auth request failed");
  return data;
}

const SESSION_KEY = "signal-supabase-session";

/* ------------------------------------------------------------------ */
/*  Session storage — plain localStorage.                              */
/*  (This app runs standalone, outside the claude.ai artifact sandbox, */
/*  so the sandbox-only window.storage API is not used here.)          */
/* ------------------------------------------------------------------ */
const sessionStore = {
  async get(key) {
    try {
      const v = localStorage.getItem(key);
      return v ? { value: v } : null;
    } catch {
      return null;
    }
  },
  async set(key, value) {
    try {
      localStorage.setItem(key, value);
      return { value };
    } catch {
      return null;
    }
  },
  async delete(key) {
    try {
      localStorage.removeItem(key);
    } catch {}
  },
};

/* ------------------------------------------------------------------ */
/*  Design tokens                                                      */
/* ------------------------------------------------------------------ */

const TOKENS = {
  ink: "#12172B", inkSoft: "#1B2140", paper: "#FBF8F2", paperDim: "#EFE9DC",
  hairline: "#333B5C", amber: "#F2A93B", teal: "#4C9187", rose: "#E8637A",
  textDim: "#9AA0C0", danger: "#E8637A",
};
const CATEGORY_COLOR = { Conference: TOKENS.amber, Workshop: TOKENS.teal, Meetup: TOKENS.rose, Performance: "#8B7FD1" };
const CATEGORIES = ["Conference", "Workshop", "Meetup", "Performance"];

function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return {
    day: d.toLocaleDateString("en-US", { day: "2-digit" }),
    month: d.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
    full: d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
  };
}
function daysUntil(iso) {
  const now = new Date("2026-07-06T00:00:00");
  return Math.round((new Date(iso + "T00:00:00") - now) / 86400000);
}

const inputStyle = { backgroundColor: TOKENS.ink, color: TOKENS.paper, border: `1px solid ${TOKENS.hairline}` };
function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold tracking-wide" style={{ color: TOKENS.textDim }}>{label}</span>
      {children}
    </label>
  );
}
function Modal({ children, onClose, width = "max-w-md" }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50" style={{ backgroundColor: "rgba(10,12,24,0.72)" }} onClick={onClose}>
      <div className={`w-full ${width} rounded-lg p-6 max-h-[85vh] overflow-y-auto`} style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
function StubBadge({ iso }) {
  const { day, month } = fmtDate(iso);
  return (
    <div className="relative flex flex-col items-center justify-center shrink-0" style={{ width: 72 }}>
      <div className="w-full flex flex-col items-center justify-center py-3 rounded-t-md" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}>
        <span className="text-[10px] tracking-[0.2em] font-semibold">{month}</span>
        <span className="text-2xl font-bold leading-none mt-1" style={{ fontFamily: "'Fraunces', serif" }}>{day}</span>
      </div>
      <div className="w-full flex justify-between px-1" style={{ borderTop: `2px dashed ${TOKENS.ink}`, backgroundColor: TOKENS.paper }}>
        <div className="w-2 h-2 rounded-full -mt-1 -ml-1" style={{ backgroundColor: TOKENS.ink }} />
        <div className="w-2 h-2 rounded-full -mt-1 -mr-1" style={{ backgroundColor: TOKENS.ink }} />
      </div>
      <div className="w-full py-2 rounded-b-md" style={{ backgroundColor: TOKENS.paperDim }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Config banner — shown until you fill in real credentials           */
/* ------------------------------------------------------------------ */

function ConfigWarning() {
  if (SUPABASE_URL !== "https://YOUR-PROJECT.supabase.co") return null;
  return (
    <div className="flex items-start gap-3 p-4 rounded-lg mb-6" style={{ backgroundColor: `${TOKENS.danger}15`, border: `1px solid ${TOKENS.danger}55` }}>
      <AlertTriangle size={18} style={{ color: TOKENS.danger }} className="shrink-0 mt-0.5" />
      <p className="text-sm" style={{ color: TOKENS.paper }}>
        Set <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> at the top of this file, and run{" "}
        <code>supabase-schema.sql</code> in your project's SQL editor. Until then, the app can't reach a database.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Auth modal                                                         */
/* ------------------------------------------------------------------ */

function AuthModal({ mode, setMode, onClose, onLogin, onSignup, error, busy }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = () => (mode === "login" ? onLogin(form.email.trim(), form.password) : onSignup(form.name.trim(), form.email.trim(), form.password));

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{mode === "login" ? "Sign in" : "Create your account"}</h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        {mode === "signup" && (
          <Field label="Full name"><input value={form.name} onChange={set("name")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="Jamie Rivera" /></Field>
        )}
        <Field label="Email"><input value={form.email} onChange={set("email")} type="email" className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="you@example.com" /></Field>
        <Field label="Password"><input value={form.password} onChange={set("password")} type="password" className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="At least 6 characters" /></Field>
        {error && <p className="text-xs" style={{ color: TOKENS.danger }}>{error}</p>}
        <button onClick={submit} disabled={busy} className="mt-1 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {busy && <Loader2 size={14} className="animate-spin" />} {mode === "login" ? "Sign in" : "Sign up"}
        </button>
        <p className="text-xs text-center mt-1" style={{ color: TOKENS.textDim }}>
          {mode === "login" ? <>New here? <button className="underline" onClick={() => setMode("signup")}>Create an account</button></>
            : <>Already registered? <button className="underline" onClick={() => setMode("login")}>Sign in</button></>}
        </p>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Event card + browse view                                           */
/* ------------------------------------------------------------------ */

function ParticipantsModal({ ev, initial = [], onClose, onSubmit, busy }) {
  const [names, setNames] = useState(initial.length ? initial : [""]);
  const updateName = (i, v) => setNames((prev) => prev.map((n, idx) => (idx === i ? v : n)));
  const addRow = () => setNames((prev) => [...prev, ""]);
  const removeRow = (i) => setNames((prev) => prev.filter((_, idx) => idx !== i));
  const submit = () => onSubmit(names.map((n) => n.trim()).filter(Boolean));

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Who's coming?</h2>
          <p className="text-xs mt-0.5" style={{ color: TOKENS.textDim }}>{ev.title}</p>
        </div>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-xs" style={{ color: TOKENS.textDim }}>Add a partner or any guests joining you — optional, leave blank if it's just you.</p>
        {names.map((n, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={n}
              onChange={(e) => updateName(i, e.target.value)}
              placeholder={`Guest ${i + 1} name`}
              className="flex-1 px-3 py-2 rounded text-sm outline-none"
              style={inputStyle}
            />
            {names.length > 1 && (
              <button onClick={() => removeRow(i)} style={{ color: TOKENS.danger }}><X size={16} /></button>
            )}
          </div>
        ))}
        <button onClick={addRow} className="text-xs self-start flex items-center gap-1" style={{ color: TOKENS.amber }}>
          <Plus size={13} /> Add another guest
        </button>
        <button
          onClick={submit}
          disabled={busy}
          className="mt-2 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}
        >
          {busy && <Loader2 size={14} className="animate-spin" />} Confirm registration
        </button>
      </div>
    </Modal>
  );
}

function EventCard({ ev, registered, seatsTaken, currentUser, onRegister, onCancel }) {
  const { weekday } = fmtDate(ev.date);
  const dLeft = daysUntil(ev.date);
  const color = CATEGORY_COLOR[ev.category];
  const full = ev.capacity != null && seatsTaken >= ev.capacity;
  return (
    <div className="flex gap-4 p-4 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
      <StubBadge iso={ev.date} />
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full tracking-wide" style={{ backgroundColor: `${color}22`, color }}>{ev.category}</span>
          <span className="text-[11px]" style={{ color: TOKENS.textDim, fontFamily: "'JetBrains Mono', monospace" }}>
            {weekday} · {dLeft === 0 ? "today" : dLeft === 1 ? "tomorrow" : `in ${dLeft}d`}
          </span>
          {full && <span className="text-[11px] font-semibold" style={{ color: TOKENS.danger }}>FULL</span>}
        </div>
        <h3 className="text-lg leading-snug" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{ev.title}</h3>
        <p className="text-sm leading-relaxed" style={{ color: TOKENS.textDim }}>{ev.blurb}</p>
        <div className="flex items-center gap-4 mt-1 flex-wrap">
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><Clock size={13} style={{ color }} /> {ev.time?.slice(0, 5)}</span>
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><MapPin size={13} style={{ color }} /> {ev.venue}</span>
          <span className="text-xs" style={{ color: TOKENS.textDim }}>{seatsTaken}{ev.capacity != null ? ` / ${ev.capacity}` : ""} going</span>
        </div>
      </div>
      {registered ? (
        <button onClick={() => onCancel(ev.id)} className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5" style={{ color: TOKENS.textDim, border: `1px solid ${TOKENS.hairline}` }}>
          <CheckCircle2 size={14} style={{ color: TOKENS.teal }} /> Registered
        </button>
      ) : (
        <button onClick={() => onRegister(ev.id)} disabled={full} className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40" style={{ backgroundColor: color, color: TOKENS.ink }}>
          {full ? "Full" : currentUser ? "Register" : "Sign in to register"} <ArrowUpRight size={14} />
        </button>
      )}
    </div>
  );
}

function BrowseView({ events, seatCounts, myRegisteredIds, currentUser, onRegister, onCancel, onNeedAuth }) {
  const [query, setQuery] = useState("");
  const [activeCats, setActiveCats] = useState([]);
  const [registeringEv, setRegisteringEv] = useState(null);
  const [regBusy, setRegBusy] = useState(false);
  const toggleCat = (c) => setActiveCats((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const sorted = useMemo(() => [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [events]);
  const filtered = sorted.filter((ev) => {
    const q = !query || ev.title.toLowerCase().includes(query.toLowerCase()) || ev.venue.toLowerCase().includes(query.toLowerCase());
    const c = activeCats.length === 0 || activeCats.includes(ev.category);
    return q && c;
  });
  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach((ev) => {
      const label = new Date(ev.date + "T00:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" });
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(ev);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const next = sorted[0];
  const handleRegister = (id) => {
    if (!currentUser) return onNeedAuth();
    setRegisteringEv(events.find((e) => e.id === id));
  };

  return (
    <div>
      {next && (
        <div className="w-full py-2 px-4 mb-8 flex items-center gap-3 overflow-hidden rounded-full" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          <Ticket size={15} className="shrink-0" />
          <span className="text-xs font-semibold tracking-wide whitespace-nowrap overflow-hidden text-ellipsis">
            NEXT UP — {next.title.toUpperCase()} · {fmtDate(next.date).full.toUpperCase()}
          </span>
        </div>
      )}
      <div className="flex flex-col gap-3 mb-8">
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-full" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
          <Search size={16} style={{ color: TOKENS.textDim }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events or venues" className="flex-1 bg-transparent outline-none text-sm" style={{ color: TOKENS.paper }} />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {CATEGORIES.map((c) => {
            const active = activeCats.includes(c);
            const color = CATEGORY_COLOR[c];
            return (
              <button key={c} onClick={() => toggleCat(c)} className="text-xs font-semibold px-3 py-1.5 rounded-full" style={active ? { backgroundColor: color, color: TOKENS.ink } : { color, border: `1px solid ${color}55` }}>{c}</button>
            );
          })}
          {activeCats.length > 0 && <button onClick={() => setActiveCats([])} className="text-xs px-2 py-1.5" style={{ color: TOKENS.textDim }}>Clear</button>}
          <div className="flex-1" />
          <span className="text-xs flex items-center gap-1.5" style={{ color: TOKENS.textDim }}><LayoutList size={13} /> {filtered.length} upcoming</span>
        </div>
      </div>
      {grouped.length === 0 && (
        <div className="text-center py-16 rounded-lg" style={{ border: `1px dashed ${TOKENS.hairline}`, color: TOKENS.textDim }}>
          <CalendarDays className="mx-auto mb-3" size={28} /><p className="text-sm">Nothing matches that yet.</p>
        </div>
      )}
      <div className="flex flex-col gap-10">
        {grouped.map(([label, evs]) => (
          <div key={label}>
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-xs font-semibold tracking-[0.25em]" style={{ color: TOKENS.textDim }}>{label.toUpperCase()}</h2>
              <div className="flex-1 h-px" style={{ backgroundColor: TOKENS.hairline }} />
            </div>
            <div className="flex flex-col gap-3">
              {evs.map((ev) => (
                <EventCard key={ev.id} ev={ev} registered={myRegisteredIds.has(ev.id)} seatsTaken={seatCounts[ev.id] || 0} currentUser={currentUser} onRegister={handleRegister} onCancel={onCancel} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {registeringEv && (
        <ParticipantsModal
          ev={registeringEv}
          busy={regBusy}
          onClose={() => setRegisteringEv(null)}
          onSubmit={async (participants) => {
            setRegBusy(true);
            try {
              await onRegister(registeringEv.id, participants);
              setRegisteringEv(null);
            } finally {
              setRegBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}

function MyTicketsView({ events, myRegs, onCancel, onUpdateParticipants }) {
  const [editingReg, setEditingReg] = useState(null); // { r, ev }
  const [busy, setBusy] = useState(false);

  const mine = myRegs
    .map((r) => ({ r, ev: events.find((e) => e.id === r.event_id) }))
    .filter((x) => x.ev)
    .sort((a, b) => (a.ev.date + a.ev.time).localeCompare(b.ev.date + b.ev.time));
  if (mine.length === 0) {
    return (
      <div className="text-center py-16 rounded-lg" style={{ border: `1px dashed ${TOKENS.hairline}`, color: TOKENS.textDim }}>
        <Ticket className="mx-auto mb-3" size={28} /><p className="text-sm">No tickets yet. Browse events and register for one.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {mine.map(({ r, ev }) => (
        <div key={r.id} className="flex gap-4 p-4 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
          <StubBadge iso={ev.date} />
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full tracking-wide w-fit" style={{ backgroundColor: `${CATEGORY_COLOR[ev.category]}22`, color: CATEGORY_COLOR[ev.category] }}>{ev.category}</span>
            <h3 className="text-lg leading-snug" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{ev.title}</h3>
            <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.textDim }}><MapPin size={13} /> {ev.venue} · {ev.time?.slice(0, 5)}</span>
            <span className="flex items-center gap-1.5 text-xs mt-1" style={{ color: TOKENS.paper }}>
              <Users size={13} style={{ color: TOKENS.textDim }} />
              {r.participants && r.participants.length > 0 ? `With ${r.participants.join(", ")}` : "Just you"}
              <button onClick={() => setEditingReg({ r, ev })} className="underline ml-1" style={{ color: TOKENS.amber }}>edit</button>
            </span>
          </div>
          <button onClick={() => onCancel(ev.id)} className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold" style={{ color: TOKENS.danger, border: `1px solid ${TOKENS.danger}55` }}>Cancel</button>
        </div>
      ))}

      {editingReg && (
        <ParticipantsModal
          ev={editingReg.ev}
          initial={editingReg.r.participants || []}
          busy={busy}
          onClose={() => setEditingReg(null)}
          onSubmit={async (participants) => {
            setBusy(true);
            try {
              await onUpdateParticipants(editingReg.r.id, participants);
              setEditingReg(null);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Admin: event form + registrants modal                              */
/* ------------------------------------------------------------------ */

function EventFormModal({ initial, onClose, onSave, busy }) {
  const [form, setForm] = useState(initial
    ? { ...initial, time: initial.time?.slice(0, 5) }
    : { title: "", category: "Meetup", date: "2026-07-15", time: "18:00", venue: "", blurb: "", capacity: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = () => {
    if (!form.title.trim() || !form.venue.trim()) return;
    onSave({ title: form.title, category: form.category, date: form.date, time: form.time, venue: form.venue, blurb: form.blurb, capacity: form.capacity === "" ? null : Number(form.capacity) });
  };
  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{initial ? "Edit event" : "New event"}</h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        <Field label="Title"><input value={form.title} onChange={set("title")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} /></Field>
        <div className="flex gap-3">
          <Field label="Date"><input type="date" value={form.date} onChange={set("date")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle} /></Field>
          <Field label="Time"><input type="time" value={form.time} onChange={set("time")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle} /></Field>
        </div>
        <div className="flex gap-3">
          <Field label="Category">
            <select value={form.category} onChange={set("category")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Capacity (blank = unlimited)"><input type="number" min="0" value={form.capacity ?? ""} onChange={set("capacity")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle} /></Field>
        </div>
        <Field label="Venue"><input value={form.venue} onChange={set("venue")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} /></Field>
        <Field label="Description"><textarea rows={2} value={form.blurb || ""} onChange={set("blurb")} className="px-3 py-2 rounded text-sm outline-none resize-none" style={inputStyle} /></Field>
        <button onClick={submit} disabled={busy} className="mt-1 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {busy && <Loader2 size={14} className="animate-spin" />} {initial ? "Save changes" : "Publish event"}
        </button>
      </div>
    </Modal>
  );
}

function RegistrantsModal({ ev, rows, onClose, onRemove }) {
  return (
    <Modal onClose={onClose} width="max-w-lg">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{ev.title}</h2>
          <p className="text-xs mt-0.5" style={{ color: TOKENS.textDim }}>{rows.length} registered{ev.capacity != null ? ` of ${ev.capacity}` : ""}</p>
        </div>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm py-8 text-center" style={{ color: TOKENS.textDim }}>No one has registered yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center justify-between px-3 py-2.5 rounded" style={{ backgroundColor: TOKENS.ink, border: `1px solid ${TOKENS.hairline}` }}>
              <div>
                <p className="text-sm" style={{ color: TOKENS.paper }}>{r.profiles?.name}</p>
                <p className="text-xs" style={{ color: TOKENS.textDim }}>{r.profiles?.email}</p>
                {r.participants && r.participants.length > 0 && (
                  <p className="text-xs mt-0.5" style={{ color: TOKENS.teal }}>+ {r.participants.join(", ")}</p>
                )}
              </div>
              <button onClick={() => onRemove(r.id)} title="Remove registrant" style={{ color: TOKENS.danger }}><X size={16} /></button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function AdminView({ events, seatCounts, fetchRegistrants, onAdd, onUpdate, onDelete, onRemoveRegistrant, profileCount }) {
  const [editing, setEditing] = useState(null);
  const [viewingRegs, setViewingRegs] = useState(null);
  const [regRows, setRegRows] = useState([]);
  const [busy, setBusy] = useState(false);

  const sorted = [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const totalRegs = Object.values(seatCounts).reduce((a, b) => a + b, 0);

  const openRegistrants = async (ev) => {
    setViewingRegs(ev);
    setRegRows(await fetchRegistrants(ev.id));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Admin console</h2>
          <p className="text-xs mt-1" style={{ color: TOKENS.textDim }}>{events.length} events · {totalRegs} total registrations · {profileCount} clients</p>
        </div>
        <button onClick={() => setEditing("new")} className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}><Plus size={16} /> New event</button>
      </div>
      <div className="flex flex-col gap-2.5">
        {sorted.map((ev) => {
          const count = seatCounts[ev.id] || 0;
          const color = CATEGORY_COLOR[ev.category];
          return (
            <div key={ev.id} className="flex items-center gap-4 p-3.5 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
              <div className="w-14 shrink-0 text-center">
                <div className="text-[10px] font-semibold" style={{ color: TOKENS.textDim }}>{fmtDate(ev.date).month}</div>
                <div className="text-lg font-bold" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{fmtDate(ev.date).day}</div>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0" style={{ backgroundColor: `${color}22`, color }}>{ev.category}</span>
              <div className="flex-1 min-w-0"><p className="text-sm truncate" style={{ color: TOKENS.paper }}>{ev.title}</p><p className="text-xs truncate" style={{ color: TOKENS.textDim }}>{ev.venue} · {ev.time?.slice(0, 5)}</p></div>
              <button onClick={() => openRegistrants(ev)} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full shrink-0" style={{ color: TOKENS.paper, border: `1px solid ${TOKENS.hairline}` }}><Users size={13} /> {count}{ev.capacity != null ? `/${ev.capacity}` : ""}</button>
              <button onClick={() => setEditing(ev)} className="shrink-0" style={{ color: TOKENS.textDim }}><Pencil size={16} /></button>
              <button onClick={() => onDelete(ev.id)} className="shrink-0" style={{ color: TOKENS.danger }}><Trash2 size={16} /></button>
            </div>
          );
        })}
      </div>
      {editing && (
        <EventFormModal
          initial={editing === "new" ? null : editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            setBusy(true);
            try { editing === "new" ? await onAdd(data) : await onUpdate(editing.id, data); setEditing(null); }
            finally { setBusy(false); }
          }}
        />
      )}
      {viewingRegs && (
        <RegistrantsModal ev={viewingRegs} rows={regRows}
          onClose={() => setViewingRegs(null)}
          onRemove={async (regId) => { await onRemoveRegistrant(regId); setRegRows(await fetchRegistrants(viewingRegs.id)); }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Root app                                                            */
/* ------------------------------------------------------------------ */

export default function EventsPortal() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null); // { access_token, refresh_token, user_id }
  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [seatCounts, setSeatCounts] = useState({});
  const [myRegs, setMyRegs] = useState([]);
  const [profileCount, setProfileCount] = useState(0);
  const [view, setView] = useState("browse");
  const [authMode, setAuthMode] = useState(null);
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const token = session?.access_token;

  const loadPublicData = useCallback(async () => {
    const [ev, counts] = await Promise.all([
      sb("events?select=*&order=date.asc"),
      sb("event_seat_counts?select=*"),
    ]);
    setEvents(ev || []);
    const map = {};
    (counts || []).forEach((c) => { map[c.event_id] = c.seats_taken; });
    setSeatCounts(map);
  }, []);

  const loadMyRegs = useCallback(async (tok, userId) => {
    if (!tok || !userId) { setMyRegs([]); return; }
    setMyRegs((await sb(`registrations?user_id=eq.${userId}&select=*`, { token: tok })) || []);
  }, []);

  // initial load
  useEffect(() => {
    (async () => {
      try { await loadPublicData(); } catch (e) { console.error(e); }

      try {
        const stored = await sessionStore.get(SESSION_KEY);
        if (stored?.value) {
          const parsed = JSON.parse(stored.value);
          const fresh = await sbAuth("token?grant_type=refresh_token", { refresh_token: parsed.refresh_token });
          const newSession = { access_token: fresh.access_token, refresh_token: fresh.refresh_token, user_id: fresh.user.id };
          setSession(newSession);
          await sessionStore.set(SESSION_KEY, JSON.stringify(newSession));
          const prof = await sb(`profiles?id=eq.${newSession.user_id}&select=*`, { token: newSession.access_token });
          if (prof?.[0]) setProfile(prof[0]);
          await loadMyRegs(newSession.access_token, newSession.user_id);
        }
      } catch {
        try { await sessionStore.delete(SESSION_KEY); } catch {}
      }
      setLoading(false);
    })();
  }, [loadPublicData, loadMyRegs]);

  // ---- auth ----
  const handleLogin = async (email, password) => {
    setAuthBusy(true); setAuthError("");
    try {
      const data = await sbAuth("token?grant_type=password", { email, password });
      const newSession = { access_token: data.access_token, refresh_token: data.refresh_token, user_id: data.user.id };
      setSession(newSession);
      await sessionStore.set(SESSION_KEY, JSON.stringify(newSession));
      const prof = await sb(`profiles?id=eq.${newSession.user_id}&select=*`, { token: newSession.access_token });
      setProfile(prof?.[0] || null);
      await loadMyRegs(newSession.access_token, newSession.user_id);
      setAuthMode(null);
      setView(prof?.[0]?.role === "admin" ? "admin" : "browse");
    } catch (e) { setAuthError(e.message); }
    finally { setAuthBusy(false); }
  };

  const handleSignup = async (name, email, password) => {
    setAuthBusy(true); setAuthError("");
    try {
      const data = await sbAuth("signup", { email, password, data: { name } });
      if (data.access_token) {
        const newSession = { access_token: data.access_token, refresh_token: data.refresh_token, user_id: data.user.id };
        setSession(newSession);
        await sessionStore.set(SESSION_KEY, JSON.stringify(newSession));
        const prof = await sb(`profiles?id=eq.${newSession.user_id}&select=*`, { token: newSession.access_token });
        setProfile(prof?.[0] || null);
        setAuthMode(null);
        setView("browse");
      } else {
        setAuthError("Check your email to confirm your account, then sign in.");
        setAuthMode("login");
      }
    } catch (e) { setAuthError(e.message); }
    finally { setAuthBusy(false); }
  };

  const handleLogout = async () => {
    setSession(null); setProfile(null); setMyRegs([]); setView("browse");
    try { await sessionStore.delete(SESSION_KEY); } catch {}
  };

  // ---- registrations ----
  const registerForEvent = async (eventId, participants = []) => {
    if (!token || !profile) return;
    try {
      await sb("registrations", { method: "POST", token, body: { event_id: eventId, user_id: profile.id, participants } });
      await Promise.all([loadPublicData(), loadMyRegs(token, profile.id)]);
    } catch (e) { console.error(e); }
  };
  const cancelRegistration = async (eventId) => {
    if (!token || !profile) return;
    try {
      await sb(`registrations?event_id=eq.${eventId}&user_id=eq.${profile.id}`, { method: "DELETE", token });
      await Promise.all([loadPublicData(), loadMyRegs(token, profile.id)]);
    } catch (e) { console.error(e); }
  };
  const updateParticipants = async (regId, participants) => {
    if (!token || !profile) return;
    try {
      await sb(`registrations?id=eq.${regId}`, { method: "PATCH", token, body: { participants } });
      await loadMyRegs(token, profile.id);
    } catch (e) { console.error(e); }
  };

  // ---- admin ----
  const addEvent = async (data) => { await sb("events", { method: "POST", token, body: data }); await loadPublicData(); };
  const updateEvent = async (id, data) => { await sb(`events?id=eq.${id}`, { method: "PATCH", token, body: data }); await loadPublicData(); };
  const deleteEvent = async (id) => { await sb(`events?id=eq.${id}`, { method: "DELETE", token }); await loadPublicData(); };
  const fetchRegistrants = async (eventId) => (await sb(`registrations?event_id=eq.${eventId}&select=*,profiles(name,email)`, { token })) || [];
  const removeRegistrant = async (regId) => { await sb(`registrations?id=eq.${regId}`, { method: "DELETE", token }); await loadPublicData(); };

  useEffect(() => {
    if (profile?.role === "admin" && token) {
      sb("profiles?select=id&role=eq.client", { token }).then((r) => setProfileCount(r?.length || 0)).catch(() => {});
    }
  }, [profile, token]);

  const myRegisteredIds = useMemo(() => new Set(myRegs.map((r) => r.event_id)), [myRegs]);

  if (loading) {
    return (
      <div className="w-full min-h-[400px] flex items-center justify-center" style={{ backgroundColor: TOKENS.ink }}>
        <Loader2 className="animate-spin" size={22} style={{ color: TOKENS.amber }} />
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen" style={{ backgroundColor: TOKENS.ink, fontFamily: "Inter, sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,400;0,600;0,700;1,500&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');`}</style>
      <div className="max-w-4xl mx-auto px-5 py-10">
        <ConfigWarning />
        <div className="flex items-start justify-between mb-8 flex-wrap gap-4">
          <div>
            <h1 className="text-4xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Signal</h1>
            <p className="text-sm mt-1" style={{ color: TOKENS.textDim }}>What's on around the city — kept short, kept current.</p>
          </div>
          <div className="flex items-center gap-3">
            {profile ? (
              <>
                <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-full" style={{ border: `1px solid ${TOKENS.hairline}`, color: TOKENS.paper }}>
                  {profile.role === "admin" && <ShieldCheck size={14} style={{ color: TOKENS.amber }} />} {profile.name}
                </div>
                <button onClick={handleLogout} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full" style={{ color: TOKENS.textDim, border: `1px solid ${TOKENS.hairline}` }}><LogOut size={14} /> Log out</button>
              </>
            ) : (
              <>
                <button onClick={() => { setAuthMode("login"); setAuthError(""); }} className="flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full" style={{ color: TOKENS.paper, border: `1px solid ${TOKENS.hairline}` }}><LogIn size={14} /> Sign in</button>
                <button onClick={() => { setAuthMode("signup"); setAuthError(""); }} className="flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full font-semibold" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}><UserPlus size={14} /> Sign up</button>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 mb-8 p-1 rounded-full w-fit" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
          <button onClick={() => setView("browse")} className="text-xs font-semibold px-4 py-2 rounded-full" style={view === "browse" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}>Browse events</button>
          {profile?.role === "client" && <button onClick={() => setView("mine")} className="text-xs font-semibold px-4 py-2 rounded-full" style={view === "mine" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}>My tickets</button>}
          {profile?.role === "admin" && <button onClick={() => setView("admin")} className="text-xs font-semibold px-4 py-2 rounded-full flex items-center gap-1.5" style={view === "admin" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}><ShieldCheck size={13} /> Admin</button>}
        </div>

        {view === "browse" && (
          <BrowseView events={events} seatCounts={seatCounts} myRegisteredIds={myRegisteredIds} currentUser={profile}
            onRegister={registerForEvent} onCancel={cancelRegistration}
            onNeedAuth={() => { setAuthMode("login"); setAuthError(""); }} />
        )}
        {view === "mine" && profile && <MyTicketsView events={events} myRegs={myRegs} onCancel={cancelRegistration} onUpdateParticipants={updateParticipants} />}
        {view === "admin" && profile?.role === "admin" && (
          <AdminView events={events} seatCounts={seatCounts} profileCount={profileCount}
            fetchRegistrants={fetchRegistrants} onAdd={addEvent} onUpdate={updateEvent}
            onDelete={deleteEvent} onRemoveRegistrant={removeRegistrant} />
        )}
      </div>

      {authMode && (
        <AuthModal mode={authMode} setMode={(m) => { setAuthMode(m); setAuthError(""); }} onClose={() => setAuthMode(null)}
          onLogin={handleLogin} onSignup={handleSignup} error={authError} busy={authBusy} />
      )}
    </div>
  );
}
