import { useState, useEffect, useMemo } from "react";
import {
  Search, MapPin, Clock, Plus, X, Ticket, ArrowUpRight, CalendarDays,
  LayoutList, ShieldCheck, LogOut, UserPlus, LogIn, Pencil, Trash2,
  Users, CheckCircle2, Loader2,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Design tokens                                                      */
/* ------------------------------------------------------------------ */

const TOKENS = {
  ink: "#12172B",
  inkSoft: "#1B2140",
  paper: "#FBF8F2",
  paperDim: "#EFE9DC",
  hairline: "#333B5C",
  amber: "#F2A93B",
  teal: "#4C9187",
  rose: "#E8637A",
  textDim: "#9AA0C0",
  danger: "#E8637A",
};

const CATEGORY_COLOR = {
  Conference: TOKENS.amber,
  Workshop: TOKENS.teal,
  Meetup: TOKENS.rose,
  Performance: "#8B7FD1",
};

const CATEGORIES = ["Conference", "Workshop", "Meetup", "Performance"];

const DB_KEY = "signal-db";
const SESSION_KEY = "signal-session";

const SEED_DB = {
  events: [
    { id: "ev1", title: "Fieldnotes: Systems Design Summit", category: "Conference", date: "2026-07-14", time: "09:00", venue: "Kranhalle, Munich", blurb: "Two days of talks on resilient architecture, from practitioners who've shipped it.", capacity: 220 },
    { id: "ev2", title: "Type & Grid: A Letterpress Workshop", category: "Workshop", date: "2026-07-09", time: "18:30", venue: "Werkstatt 12, Munich", blurb: "Hands on a Vandercook press. Bring a phrase you want to see set in metal.", capacity: 20 },
    { id: "ev3", title: "Late Bloomers: Growers' Meetup", category: "Meetup", date: "2026-07-08", time: "19:00", venue: "Glockenbach Garden Co-op", blurb: "Monthly swap for people growing food on balconies too small for it.", capacity: 45 },
    { id: "ev4", title: "Chamber Sessions: Strings After Dark", category: "Performance", date: "2026-07-11", time: "20:00", venue: "St. Markus Church", blurb: "A quartet plays Shostakovich by candlelight. Doors close once seated.", capacity: 100 },
    { id: "ev5", title: "Signal Labs: Sensor Fusion Deep-Dive", category: "Workshop", date: "2026-07-22", time: "10:00", venue: "MotorLab, Freimann", blurb: "Build a working IMU + camera fusion pipeline over one long afternoon.", capacity: 32 },
    { id: "ev6", title: "The Long Table: Founders Dinner", category: "Meetup", date: "2026-07-18", time: "19:30", venue: "Halle 8, Ostbahnhof", blurb: "No pitches, no name tags. Just twelve people and a shared meal.", capacity: 12 },
    { id: "ev7", title: "Peripheral Vision '26", category: "Conference", date: "2026-08-03", time: "09:30", venue: "Alte Kongresshalle", blurb: "A one-track conference on the edges of your field.", capacity: 400 },
  ],
  users: [
    { id: "admin1", name: "Site Admin", email: "admin@signal.events", password: "admin123", role: "admin" },
  ],
  registrations: [],
};

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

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
  const d = new Date(iso + "T00:00:00");
  return Math.round((d - now) / 86400000);
}

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold tracking-wide" style={{ color: TOKENS.textDim }}>
        {label}
      </span>
      {children}
    </label>
  );
}

const inputStyle = {
  backgroundColor: TOKENS.ink,
  color: TOKENS.paper,
  border: `1px solid ${TOKENS.hairline}`,
};

/* ------------------------------------------------------------------ */
/*  Small building blocks                                              */
/* ------------------------------------------------------------------ */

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

function Modal({ children, onClose, width = "max-w-md" }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50" style={{ backgroundColor: "rgba(10,12,24,0.72)" }} onClick={onClose}>
      <div className={`w-full ${width} rounded-lg p-6 max-h-[85vh] overflow-y-auto`} style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Auth modals                                                        */
/* ------------------------------------------------------------------ */

function AuthModal({ mode, setMode, onClose, onLogin, onSignup, error }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = () => {
    if (mode === "login") onLogin(form.email.trim(), form.password);
    else onSignup(form.name.trim(), form.email.trim(), form.password);
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>
          {mode === "login" ? "Sign in" : "Create your account"}
        </h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>

      <div className="flex flex-col gap-3">
        {mode === "signup" && (
          <Field label="Full name">
            <input value={form.name} onChange={set("name")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="Jamie Rivera" />
          </Field>
        )}
        <Field label="Email">
          <input value={form.email} onChange={set("email")} type="email" className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="you@example.com" />
        </Field>
        <Field label="Password">
          <input value={form.password} onChange={set("password")} type="password" className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} placeholder="••••••••" />
        </Field>

        {error && <p className="text-xs" style={{ color: TOKENS.danger }}>{error}</p>}

        <button onClick={submit} className="mt-1 py-2.5 rounded-full text-sm font-semibold" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {mode === "login" ? "Sign in" : "Sign up"}
        </button>

        <p className="text-xs text-center mt-1" style={{ color: TOKENS.textDim }}>
          {mode === "login" ? (
            <>New here? <button className="underline" onClick={() => setMode("signup")}>Create an account</button></>
          ) : (
            <>Already registered? <button className="underline" onClick={() => setMode("login")}>Sign in</button></>
          )}
        </p>

        {mode === "login" && (
          <p className="text-[11px] text-center mt-2" style={{ color: TOKENS.textDim }}>
            Admin demo login — admin@signal.events / admin123
          </p>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Event card (browse view)                                          */
/* ------------------------------------------------------------------ */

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
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><Clock size={13} style={{ color }} /> {ev.time}</span>
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><MapPin size={13} style={{ color }} /> {ev.venue}</span>
          <span className="text-xs" style={{ color: TOKENS.textDim }}>
            {seatsTaken}{ev.capacity != null ? ` / ${ev.capacity}` : ""} going
          </span>
        </div>
      </div>

      {registered ? (
        <button onClick={() => onCancel(ev.id)} className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5" style={{ backgroundColor: "transparent", color: TOKENS.textDim, border: `1px solid ${TOKENS.hairline}` }}>
          <CheckCircle2 size={14} style={{ color: TOKENS.teal }} /> Registered
        </button>
      ) : (
        <button
          onClick={() => onRegister(ev.id)}
          disabled={full}
          className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40"
          style={{ backgroundColor: color, color: TOKENS.ink }}
        >
          {full ? "Full" : currentUser ? "Register" : "Sign in to register"} <ArrowUpRight size={14} />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Browse view                                                        */
/* ------------------------------------------------------------------ */

function BrowseView({ events, registrations, currentUser, onRegister, onCancel, onNeedAuth }) {
  const [query, setQuery] = useState("");
  const [activeCats, setActiveCats] = useState([]);

  const toggleCat = (c) => setActiveCats((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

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
  const seatsFor = (id) => registrations.filter((r) => r.eventId === id).length;
  const isRegistered = (id) => currentUser && registrations.some((r) => r.eventId === id && r.userId === currentUser.id);

  const handleRegister = (id) => {
    if (!currentUser) return onNeedAuth();
    onRegister(id);
  };

  return (
    <div>
      {next && (
        <div className="w-full py-2 px-4 mb-8 -mt-2 flex items-center gap-3 overflow-hidden rounded-full" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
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
              <button key={c} onClick={() => toggleCat(c)} className="text-xs font-semibold px-3 py-1.5 rounded-full transition-colors" style={active ? { backgroundColor: color, color: TOKENS.ink } : { backgroundColor: "transparent", color, border: `1px solid ${color}55` }}>
                {c}
              </button>
            );
          })}
          {activeCats.length > 0 && <button onClick={() => setActiveCats([])} className="text-xs px-2 py-1.5" style={{ color: TOKENS.textDim }}>Clear</button>}
          <div className="flex-1" />
          <span className="text-xs flex items-center gap-1.5" style={{ color: TOKENS.textDim }}><LayoutList size={13} /> {filtered.length} upcoming</span>
        </div>
      </div>

      {grouped.length === 0 && (
        <div className="text-center py-16 rounded-lg" style={{ border: `1px dashed ${TOKENS.hairline}`, color: TOKENS.textDim }}>
          <CalendarDays className="mx-auto mb-3" size={28} />
          <p className="text-sm">Nothing matches that yet. Try a different search or clear filters.</p>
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
                <EventCard key={ev.id} ev={ev} registered={isRegistered(ev.id)} seatsTaken={seatsFor(ev.id)} currentUser={currentUser} onRegister={handleRegister} onCancel={onCancel} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  My tickets view                                                    */
/* ------------------------------------------------------------------ */

function MyTicketsView({ events, registrations, currentUser, onCancel }) {
  const mine = registrations
    .filter((r) => r.userId === currentUser.id)
    .map((r) => ({ r, ev: events.find((e) => e.id === r.eventId) }))
    .filter((x) => x.ev)
    .sort((a, b) => (a.ev.date + a.ev.time).localeCompare(b.ev.date + b.ev.time));

  if (mine.length === 0) {
    return (
      <div className="text-center py-16 rounded-lg" style={{ border: `1px dashed ${TOKENS.hairline}`, color: TOKENS.textDim }}>
        <Ticket className="mx-auto mb-3" size={28} />
        <p className="text-sm">No tickets yet. Browse events and register for one.</p>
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
            <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.textDim }}><MapPin size={13} /> {ev.venue} · {ev.time}</span>
          </div>
          <button onClick={() => onCancel(ev.id)} className="self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold" style={{ backgroundColor: "transparent", color: TOKENS.danger, border: `1px solid ${TOKENS.danger}55` }}>
            Cancel
          </button>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Admin: event form modal                                            */
/* ------------------------------------------------------------------ */

function EventFormModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState(
    initial || { title: "", category: "Meetup", date: "2026-07-15", time: "18:00", venue: "", blurb: "", capacity: "" }
  );
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = () => {
    if (!form.title.trim() || !form.venue.trim()) return;
    onSave({ ...form, capacity: form.capacity === "" ? null : Number(form.capacity) });
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>
          {initial ? "Edit event" : "New event"}
        </h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        <Field label="Title">
          <input value={form.title} onChange={set("title")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} />
        </Field>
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
          <Field label="Capacity (blank = unlimited)">
            <input type="number" min="0" value={form.capacity} onChange={set("capacity")} className="px-3 py-2 rounded text-sm outline-none w-full" style={inputStyle} />
          </Field>
        </div>
        <Field label="Venue">
          <input value={form.venue} onChange={set("venue")} className="px-3 py-2 rounded text-sm outline-none" style={inputStyle} />
        </Field>
        <Field label="Description">
          <textarea rows={2} value={form.blurb} onChange={set("blurb")} className="px-3 py-2 rounded text-sm outline-none resize-none" style={inputStyle} />
        </Field>
        <button onClick={submit} className="mt-1 py-2.5 rounded-full text-sm font-semibold" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {initial ? "Save changes" : "Publish event"}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Admin: registrants modal                                           */
/* ------------------------------------------------------------------ */

function RegistrantsModal({ ev, registrations, users, onClose, onRemove }) {
  const rows = registrations
    .filter((r) => r.eventId === ev.id)
    .map((r) => ({ r, user: users.find((u) => u.id === r.userId) }))
    .filter((x) => x.user);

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
          {rows.map(({ r, user }) => (
            <div key={r.id} className="flex items-center justify-between px-3 py-2.5 rounded" style={{ backgroundColor: TOKENS.ink, border: `1px solid ${TOKENS.hairline}` }}>
              <div>
                <p className="text-sm" style={{ color: TOKENS.paper }}>{user.name}</p>
                <p className="text-xs" style={{ color: TOKENS.textDim }}>{user.email}</p>
              </div>
              <button onClick={() => onRemove(r.id)} title="Remove registrant" style={{ color: TOKENS.danger }}>
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Admin console                                                       */
/* ------------------------------------------------------------------ */

function AdminView({ events, registrations, users, onAdd, onUpdate, onDelete, onRemoveRegistrant }) {
  const [editing, setEditing] = useState(null); // event object or "new" or null
  const [viewingRegs, setViewingRegs] = useState(null); // event object

  const sorted = [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Admin console</h2>
          <p className="text-xs mt-1" style={{ color: TOKENS.textDim }}>{events.length} events · {registrations.length} total registrations · {users.filter(u=>u.role==='client').length} clients</p>
        </div>
        <button onClick={() => setEditing("new")} className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}>
          <Plus size={16} /> New event
        </button>
      </div>

      <div className="flex flex-col gap-2.5">
        {sorted.map((ev) => {
          const count = registrations.filter((r) => r.eventId === ev.id).length;
          const color = CATEGORY_COLOR[ev.category];
          return (
            <div key={ev.id} className="flex items-center gap-4 p-3.5 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
              <div className="w-14 shrink-0 text-center">
                <div className="text-[10px] font-semibold" style={{ color: TOKENS.textDim }}>{fmtDate(ev.date).month}</div>
                <div className="text-lg font-bold" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{fmtDate(ev.date).day}</div>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0" style={{ backgroundColor: `${color}22`, color }}>{ev.category}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate" style={{ color: TOKENS.paper }}>{ev.title}</p>
                <p className="text-xs truncate" style={{ color: TOKENS.textDim }}>{ev.venue} · {ev.time}</p>
              </div>
              <button onClick={() => setViewingRegs(ev)} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full shrink-0" style={{ color: TOKENS.paper, border: `1px solid ${TOKENS.hairline}` }}>
                <Users size={13} /> {count}{ev.capacity != null ? `/${ev.capacity}` : ""}
              </button>
              <button onClick={() => setEditing(ev)} className="shrink-0" style={{ color: TOKENS.textDim }}><Pencil size={16} /></button>
              <button onClick={() => onDelete(ev.id)} className="shrink-0" style={{ color: TOKENS.danger }}><Trash2 size={16} /></button>
            </div>
          );
        })}
      </div>

      {editing && (
        <EventFormModal
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(data) => {
            if (editing === "new") onAdd(data);
            else onUpdate(editing.id, data);
            setEditing(null);
          }}
        />
      )}

      {viewingRegs && (
        <RegistrantsModal
          ev={viewingRegs}
          registrations={registrations}
          users={users}
          onClose={() => setViewingRegs(null)}
          onRemove={(regId) => onRemoveRegistrant(regId)}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Root app                                                           */
/* ------------------------------------------------------------------ */

export default function EventsPortal() {
  const [loading, setLoading] = useState(true);
  const [db, setDb] = useState(SEED_DB);
  const [currentUser, setCurrentUser] = useState(null);
  const [view, setView] = useState("browse"); // browse | mine | admin
  const [authMode, setAuthMode] = useState(null); // null | login | signup
  const [authError, setAuthError] = useState("");

  // ---- initial load ----
  useEffect(() => {
    (async () => {
      let loadedDb = SEED_DB;
      try {
        const res = await window.storage.get(DB_KEY, true);
        if (res && res.value) loadedDb = JSON.parse(res.value);
        else await window.storage.set(DB_KEY, JSON.stringify(SEED_DB), true);
      } catch {
        try { await window.storage.set(DB_KEY, JSON.stringify(SEED_DB), true); } catch {}
      }
      setDb(loadedDb);

      try {
        const sess = await window.storage.get(SESSION_KEY, false);
        if (sess && sess.value) {
          const { userId } = JSON.parse(sess.value);
          const u = loadedDb.users.find((x) => x.id === userId);
          if (u) setCurrentUser(u);
        }
      } catch {}

      setLoading(false);
    })();
  }, []);

  const persist = async (next) => {
    setDb(next);
    try { await window.storage.set(DB_KEY, JSON.stringify(next), true); } catch {}
  };

  const saveSession = async (userId) => {
    try {
      if (userId) await window.storage.set(SESSION_KEY, JSON.stringify({ userId }), false);
      else await window.storage.delete(SESSION_KEY, false);
    } catch {}
  };

  // ---- auth ----
  const handleLogin = (email, password) => {
    const u = db.users.find((x) => x.email.toLowerCase() === email.toLowerCase() && x.password === password);
    if (!u) { setAuthError("No account matches that email and password."); return; }
    setCurrentUser(u);
    saveSession(u.id);
    setAuthMode(null);
    setAuthError("");
    setView(u.role === "admin" ? "admin" : "browse");
  };

  const handleSignup = (name, email, password) => {
    if (!name || !email || !password) { setAuthError("Fill in all fields."); return; }
    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) { setAuthError("That email is already registered."); return; }
    const u = { id: uid("user"), name, email, password, role: "client" };
    const next = { ...db, users: [...db.users, u] };
    persist(next);
    setCurrentUser(u);
    saveSession(u.id);
    setAuthMode(null);
    setAuthError("");
    setView("browse");
  };

  const handleLogout = () => {
    setCurrentUser(null);
    saveSession(null);
    setView("browse");
  };

  // ---- client registration for events ----
  const registerForEvent = (eventId) => {
    if (!currentUser) return;
    if (db.registrations.some((r) => r.eventId === eventId && r.userId === currentUser.id)) return;
    const ev = db.events.find((e) => e.id === eventId);
    const taken = db.registrations.filter((r) => r.eventId === eventId).length;
    if (ev.capacity != null && taken >= ev.capacity) return;
    const reg = { id: uid("reg"), eventId, userId: currentUser.id, registeredAt: new Date().toISOString() };
    persist({ ...db, registrations: [...db.registrations, reg] });
  };

  const cancelRegistration = (eventId) => {
    if (!currentUser) return;
    persist({ ...db, registrations: db.registrations.filter((r) => !(r.eventId === eventId && r.userId === currentUser.id)) });
  };

  // ---- admin: events CRUD ----
  const addEvent = (data) => persist({ ...db, events: [...db.events, { ...data, id: uid("ev") }] });
  const updateEvent = (id, data) => persist({ ...db, events: db.events.map((e) => (e.id === id ? { ...e, ...data } : e)) });
  const deleteEvent = (id) => persist({ ...db, events: db.events.filter((e) => e.id !== id), registrations: db.registrations.filter((r) => r.eventId !== id) });
  const removeRegistrant = (regId) => persist({ ...db, registrations: db.registrations.filter((r) => r.id !== regId) });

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
        {/* Header */}
        <div className="flex items-start justify-between mb-8 flex-wrap gap-4">
          <div>
            <h1 className="text-4xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Signal</h1>
            <p className="text-sm mt-1" style={{ color: TOKENS.textDim }}>What's on around the city — kept short, kept current.</p>
          </div>

          <div className="flex items-center gap-3">
            {currentUser ? (
              <>
                <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-full" style={{ border: `1px solid ${TOKENS.hairline}`, color: TOKENS.paper }}>
                  {currentUser.role === "admin" && <ShieldCheck size={14} style={{ color: TOKENS.amber }} />}
                  {currentUser.name}
                </div>
                <button onClick={handleLogout} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full" style={{ color: TOKENS.textDim, border: `1px solid ${TOKENS.hairline}` }}>
                  <LogOut size={14} /> Log out
                </button>
              </>
            ) : (
              <>
                <button onClick={() => { setAuthMode("login"); setAuthError(""); }} className="flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full" style={{ color: TOKENS.paper, border: `1px solid ${TOKENS.hairline}` }}>
                  <LogIn size={14} /> Sign in
                </button>
                <button onClick={() => { setAuthMode("signup"); setAuthError(""); }} className="flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-full font-semibold" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}>
                  <UserPlus size={14} /> Sign up
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 mb-8 p-1 rounded-full w-fit" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
          <button onClick={() => setView("browse")} className="text-xs font-semibold px-4 py-2 rounded-full" style={view === "browse" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}>
            Browse events
          </button>
          {currentUser && currentUser.role === "client" && (
            <button onClick={() => setView("mine")} className="text-xs font-semibold px-4 py-2 rounded-full" style={view === "mine" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}>
              My tickets
            </button>
          )}
          {currentUser && currentUser.role === "admin" && (
            <button onClick={() => setView("admin")} className="text-xs font-semibold px-4 py-2 rounded-full flex items-center gap-1.5" style={view === "admin" ? { backgroundColor: TOKENS.amber, color: TOKENS.ink } : { color: TOKENS.textDim }}>
              <ShieldCheck size={13} /> Admin
            </button>
          )}
        </div>

        {view === "browse" && (
          <BrowseView
            events={db.events}
            registrations={db.registrations}
            currentUser={currentUser}
            onRegister={registerForEvent}
            onCancel={cancelRegistration}
            onNeedAuth={() => { setAuthMode("login"); setAuthError(""); }}
          />
        )}

        {view === "mine" && currentUser && (
          <MyTicketsView events={db.events} registrations={db.registrations} currentUser={currentUser} onCancel={cancelRegistration} />
        )}

        {view === "admin" && currentUser && currentUser.role === "admin" && (
          <AdminView
            events={db.events}
            registrations={db.registrations}
            users={db.users}
            onAdd={addEvent}
            onUpdate={updateEvent}
            onDelete={deleteEvent}
            onRemoveRegistrant={removeRegistrant}
          />
        )}
      </div>

      {authMode && (
        <AuthModal
          mode={authMode}
          setMode={(m) => { setAuthMode(m); setAuthError(""); }}
          onClose={() => setAuthMode(null)}
          onLogin={handleLogin}
          onSignup={handleSignup}
          error={authError}
        />
      )}
    </div>
  );
}
