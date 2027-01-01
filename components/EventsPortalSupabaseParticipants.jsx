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

const PAYPAL_EMAIL = "trumpmastermuenchen@outlook.de";

// Admin contact details. Add the WhatsApp number as e.g. "+4915112345678"; leave "" to hide it.
const ADMIN_EMAIL = PAYPAL_EMAIL;
const ADMIN_WHATSAPP = "";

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
  const now = new Date();
  now.setHours(0, 0, 0, 0); // start of today on the visitor's device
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
  const [form, setForm] = useState({ name: "", email: "", password: "", whatsapp: "" });
  const [phoneError, setPhoneError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = () => {
    if (mode === "login") return onLogin(form.email.trim(), form.password);
    const number = normalizeWhatsapp(form.whatsapp);
    if (!number) return setPhoneError("Enter your WhatsApp number with country code, for example +49 151 12345678.");
    setPhoneError("");
    return onSignup(form.name.trim(), form.email.trim(), form.password, number);
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{mode === "login" ? "Sign in" : "Create your account"}</h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        {mode === "signup" && (
          <Field label="Full name"><input value={form.name} onChange={set("name")} className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} placeholder="Jamie Rivera" /></Field>
        )}
        {mode === "signup" && (
          <Field label="WhatsApp / mobile number (required)"><input value={form.whatsapp} onChange={set("whatsapp")} type="tel" autoComplete="tel" className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} placeholder="+49 151 12345678" /></Field>
        )}
        <Field label="Email"><input value={form.email} onChange={set("email")} type="email" className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} placeholder="you@example.com" /></Field>
        <Field label="Password"><input value={form.password} onChange={set("password")} type="password" className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} placeholder="At least 6 characters" /></Field>
        {mode === "signup" && phoneError && <p role="alert" className="text-xs" style={{ color: TOKENS.danger }}>{phoneError}</p>}
        {error && <p className="text-xs" style={{ color: TOKENS.danger }}>{error}</p>}
        <button onClick={submit} disabled={busy} className="mt-1 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {busy && <Loader2 size={14} className="animate-spin" />} {mode === "login" ? "Sign in" : "Sign up"}
        </button>
        <p className="text-xs text-center mt-1" style={{ color: TOKENS.textDim }}>
          {mode === "login" ? <>New here? <button className="underline" onClick={() => setMode("signup")}>Create an account</button></>
            : <>Already registered? <button className="underline" onClick={() => setMode("login")}>Sign in</button></>}
        </p>
        {mode === "login" && <ForgotPassword email={form.email} />}
        {mode === "login" && <ContactAdmin label="Still stuck? Contact the admin:" />}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Event card + browse view                                           */
/* ------------------------------------------------------------------ */

// Returns the number in international format (e.g. +4915112345678), or null if invalid.
function normalizeWhatsapp(value) {
  const n = value.replace(/\(0\)/g, "").replace(/[\s\-().]/g, "").replace(/^00/, "+");
  return /^\+[1-9]\d{6,14}$/.test(n) ? n : null;
}

// Sends Supabase's password reset email. The link in it brings the user back to this page.
function ForgotPassword({ email }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!email.trim()) return setNote("Type your email address above first.");
    setBusy(true);
    try {
      const back = window.location.origin + window.location.pathname;
      await sbAuth(`recover?redirect_to=${encodeURIComponent(back)}`, { email: email.trim() });
      setNote("If that address has an account, a reset link is on its way. Check your spam folder too.");
    } catch (e) {
      setNote(`Couldn't send the email: ${e.message}`);
    }
    setBusy(false);
  };
  return (
    <div className="flex flex-col items-center gap-1 text-xs text-center">
      <button type="button" onClick={send} disabled={busy} className="underline py-1 disabled:opacity-60" style={{ color: TOKENS.amber }}>Forgot password? Email me a reset link</button>
      {note && <p role="alert" style={{ color: TOKENS.textDim }}>{note}</p>}
    </div>
  );
}

// Shown when the page is opened from a reset email.
function ResetPasswordModal({ token, onClose }) {
  const [pw, setPw] = useState("");
  const [repeat, setRepeat] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (pw.length < 6) return setMessage("The new password needs at least 6 characters.");
    if (pw !== repeat) return setMessage("The passwords don't match.");
    setBusy(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        method: "PUT",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ password: pw }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.msg || data?.message || `Request failed (${res.status})`);
      }
      setDone(true);
      setMessage("Password changed. Close this window and sign in with your new password.");
    } catch (e) {
      setMessage(`Couldn't change your password: ${e.message}`);
    }
    setBusy(false);
  };
  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Choose a new password</h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        {!done && (
          <>
            <Field label="New password"><input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} /></Field>
            <Field label="Repeat new password"><input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} /></Field>
          </>
        )}
        {message && <p role="alert" className="text-xs" style={{ color: done ? TOKENS.teal : TOKENS.danger }}>{message}</p>}
        <button onClick={done ? onClose : save} disabled={busy} className="py-2.5 rounded-full text-sm font-semibold disabled:opacity-60" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {done ? "Close" : busy ? "Saving…" : "Save new password"}
        </button>
      </div>
    </Modal>
  );
}

function ContactAdmin({ label = "Questions? Contact the admin:" }) {
  const link = { color: TOKENS.amber };
  return (
    <div className="flex flex-col items-center gap-1 text-xs text-center" style={{ color: TOKENS.textDim }}>
      <p>{label}</p>
      {ADMIN_WHATSAPP && (
        <a href={`https://wa.me/${ADMIN_WHATSAPP.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="underline py-1" style={link}>WhatsApp {ADMIN_WHATSAPP}</a>
      )}
      <a href={`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent("Question about Trump Master Muenchen")}`} className="underline py-1 break-all" style={link}>{ADMIN_EMAIL}</a>
    </div>
  );
}

function ProfileModal({ profile, onClose, onSave, onChangePassword }) {
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [repeatPw, setRepeatPw] = useState("");
  const [pwMessage, setPwMessage] = useState(null);
  const [pwBusy, setPwBusy] = useState(false);

  const changePassword = async () => {
    const fail = (text) => setPwMessage({ ok: false, text });
    if (!currentPw) return fail("Enter your current password.");
    if (newPw.length < 6) return fail("The new password needs at least 6 characters.");
    if (newPw !== repeatPw) return fail("The new passwords don't match.");
    setPwMessage(null);
    setPwBusy(true);
    try {
      await onChangePassword(currentPw, newPw);
      setCurrentPw(""); setNewPw(""); setRepeatPw("");
      setPwMessage({ ok: true, text: "Password changed." });
    } catch (e) {
      fail(`Couldn't change your password: ${e.message}`);
    } finally {
      setPwBusy(false);
    }
  };
  const [name, setName] = useState(profile.name || "");
  const [phone, setPhone] = useState(profile.whatsapp_number || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const number = normalizeWhatsapp(phone);
    if (!name.trim()) return setError("Enter your name.");
    if (!number) return setError("Enter your mobile number with country code, for example +49 151 12345678.");
    setError("");
    setBusy(true);
    try {
      await onSave(name.trim(), number);
      onClose();
    } catch (e) {
      setError(`Couldn't save your profile: ${e.message}`);
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Edit profile</h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        <Field label="Full name"><input value={name} onChange={(e) => setName(e.target.value)} className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} /></Field>
        <Field label="WhatsApp / mobile number"><input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+49 151 12345678" className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} /></Field>
        {error && <p role="alert" className="text-xs" style={{ color: TOKENS.danger }}>{error}</p>}
        <button onClick={submit} disabled={busy} className="mt-1 py-2.5 rounded-full text-sm font-semibold disabled:opacity-60" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
      <div className="flex flex-col gap-3 mt-6 pt-5" style={{ borderTop: `1px solid ${TOKENS.hairline}` }}>
        <h3 className="text-base" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Change password</h3>
        {[
          ["Current password", currentPw, setCurrentPw, "current-password"],
          ["New password", newPw, setNewPw, "new-password"],
          ["Repeat new password", repeatPw, setRepeatPw, "new-password"],
        ].map(([label, value, setValue, autoComplete]) => (
          <Field key={label} label={label}><input type="password" autoComplete={autoComplete} value={value} onChange={(e) => setValue(e.target.value)} className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} /></Field>
        ))}
        {pwMessage && <p role="alert" className="text-xs" style={{ color: pwMessage.ok ? TOKENS.teal : TOKENS.danger }}>{pwMessage.text}</p>}
        <button onClick={changePassword} disabled={pwBusy} className="py-2.5 rounded-full text-sm font-semibold disabled:opacity-60" style={{ color: TOKENS.amber, border: `1px solid ${TOKENS.amber}` }}>
          {pwBusy ? "Changing…" : "Change password"}
        </button>
      </div>
    </Modal>
  );
}

function ParticipantsModal({ ev, initial = [], initialWhatsapp = "", userName = "", editing = false, onClose, onSubmit, busy }) {
  const [error, setError] = useState("");
  const [names, setNames] = useState(initial);
  const teamSize = ev.team_size || 1;
  const maxExtra = teamSize - 1; // the person registering is one of the team
  const updateName = (i, v) => setNames((prev) => prev.map((n, idx) => (idx === i ? v : n)));
  const addRow = () => setNames((prev) => [...prev, ""]);
  const removeRow = (i) => setNames((prev) => prev.filter((_, idx) => idx !== i));
  const submit = async () => {
    // The number saved at signup (or already on the registration) is kept automatically.
    const number = normalizeWhatsapp(initialWhatsapp) || initialWhatsapp || null;
    setError("");
    try {
      await onSubmit(names.map((n) => n.trim()).filter(Boolean), number);
    } catch (e) {
      setError(`Couldn't save your registration: ${e.message}`);
    }
  };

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
        {userName && (
          <p className="text-sm" style={{ color: TOKENS.paper }}>{editing ? "Registered as" : "Registering as"} <span className="font-semibold">{userName}</span></p>
        )}
        <p className="text-xs" style={{ color: TOKENS.textDim }}>
          {maxExtra === 0
            ? "This event is for individual participants."
            : `Team of ${teamSize}, including you. You can add up to ${maxExtra} more.`}
        </p>
        {names.map((n, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={n}
              onChange={(e) => updateName(i, e.target.value)}
              placeholder={`Participant ${i + 1} name`}
              className="flex-1 px-3 py-2 rounded text-base sm:text-sm outline-none"
              style={inputStyle}
            />
            <button onClick={() => removeRow(i)} title="Remove participant" style={{ color: TOKENS.danger }}><X size={16} /></button>
          </div>
        ))}
        {names.length < maxExtra && (
          <button onClick={addRow} className="text-xs self-start flex items-center gap-1" style={{ color: TOKENS.amber }}>
            <Plus size={13} /> Add another participant ({maxExtra - names.length} left)
          </button>
        )}
        {error && <p role="alert" className="text-xs" style={{ color: TOKENS.danger }}>{error}</p>}
        <button
          onClick={submit}
          disabled={busy}
          className="mt-2 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}
        >
          {busy && <Loader2 size={14} className="animate-spin" />} {editing ? "Save changes" : "Confirm registration"}
        </button>
      </div>
    </Modal>
  );
}

function CopyButton({ text }) {
  const [label, setLabel] = useState("Copy");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copied ✓");
    } catch {
      setLabel("Press and hold the address to copy");
    }
    setTimeout(() => setLabel("Copy"), 2500);
  };
  return (
    <button type="button" onClick={copy} aria-live="polite" className="self-start text-xs font-semibold px-4 py-2 rounded-full" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
      {label}
    </button>
  );
}

function PaymentStatus({ registration, eventTitle }) {
  if (registration.payment_status === "paid") {
    return <p className="w-full text-xs font-semibold pt-1" style={{ color: TOKENS.teal }}>Fee paid. Your team access is activated.</p>;
  }
  return (
    <div className="w-full min-w-0 text-xs mt-2 p-2.5 sm:p-3 rounded flex flex-col gap-1" style={{ color: TOKENS.paper, backgroundColor: `${TOKENS.amber}22`, border: `2px solid ${TOKENS.amber}` }}>
      <p className="self-start text-sm font-bold uppercase tracking-wide px-3 py-1 rounded-full" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>Payment Pending</p>
      <p>Your team is registered, but the participation fee has not yet been received.</p>
      <p>Please complete your payment using the following email address:</p>
      <p className="font-semibold">PayPal:</p>
      <p className="font-semibold whitespace-nowrap overflow-x-auto select-all">{PAYPAL_EMAIL}</p>
      <CopyButton text={PAYPAL_EMAIL} />
      <p>Once payment has been received and confirmed, your team access will be activated.</p>
      <p style={{ color: TOKENS.textDim }}>Add your name and “{eventTitle}” to the payment note.</p>
    </div>
  );
}

// Turns web addresses (https://… or www.…) in plain text into links that open in a new tab.
function linkify(text = "") {
  return String(text || "").split(/((?:https?:\/\/|www\.)[^\s<>"]+)/gi).map((part, i) => {
    if (i % 2 === 0) return part;
    const url = part.replace(/[.,;:!?)\]'”’]+$/, ""); // leave trailing punctuation outside the link
    return (
      <span key={i}>
        <a href={/^www\./i.test(url) ? `https://${url}` : url} target="_blank" rel="noopener noreferrer" className="underline break-all" style={{ color: TOKENS.amber }}>{url}</a>
        {part.slice(url.length)}
      </span>
    );
  });
}

function EventCard({ ev, registered, paid, seatsTaken, currentUser, onRegister, onCancel }) {
  const { weekday } = fmtDate(ev.date);
  const dLeft = daysUntil(ev.date);
  const color = CATEGORY_COLOR[ev.category];
  const full = ev.capacity != null && seatsTaken >= ev.capacity;
  return (
    <div className="flex flex-wrap gap-3 sm:gap-4 p-3 sm:p-4 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
      <StubBadge iso={ev.date} />
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full tracking-wide" style={{ backgroundColor: `${color}22`, color }}>{ev.category}</span>
          <span className="text-[11px]" style={{ color: TOKENS.textDim, fontFamily: "'JetBrains Mono', monospace" }}>
            {weekday} · {dLeft < 0 ? "past" : dLeft === 0 ? "today" : dLeft === 1 ? "tomorrow" : `in ${dLeft}d`}
          </span>
          {full && <span className="text-[11px] font-semibold" style={{ color: TOKENS.danger }}>FULL</span>}
        </div>
        <h3 className="text-lg leading-snug" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{ev.title}</h3>
        <p className="text-sm leading-relaxed whitespace-pre-line break-words" style={{ color: TOKENS.textDim }}>{linkify(ev.blurb)}</p>
        <div className="flex items-center gap-4 mt-1 flex-wrap">
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><Clock size={13} style={{ color }} /> {ev.time?.slice(0, 5)}</span>
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><MapPin size={13} style={{ color }} /> {ev.venue}</span>
          {currentUser?.role === "admin" && <span className="text-xs" style={{ color: TOKENS.textDim }}>{seatsTaken}{ev.capacity != null ? ` / ${ev.capacity}` : ""} going</span>}
          <span className="flex items-center gap-1.5 text-xs" style={{ color: TOKENS.paper }}><Users size={13} style={{ color }} /> {ev.team_size > 1 ? `Team of ${ev.team_size}` : "Individual"}</span>
        </div>
      </div>
      {registered ? (
        <span className="w-full sm:w-auto justify-center self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5" style={{ color: TOKENS.textDim, border: `1px solid ${TOKENS.hairline}` }}>
          <CheckCircle2 size={14} style={{ color: TOKENS.teal }} /> Registered
        </span>
      ) : (
        <button onClick={() => onRegister(ev.id)} disabled={full} className="w-full sm:w-auto justify-center self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40" style={{ backgroundColor: color, color: TOKENS.ink }}>
          {full ? "Full" : currentUser ? "Register" : "Sign in to register"} <ArrowUpRight size={14} />
        </button>
      )}
      {registered && !paid && <PaymentStatus registration={{ payment_status: "due" }} eventTitle={ev.title} />}
    </div>
  );
}

function BrowseView({ events, seatCounts, myRegisteredIds, myPaidIds, currentUser, onRegister, onCancel, onNeedAuth }) {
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
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events or venues" className="flex-1 bg-transparent outline-none text-base sm:text-sm" style={{ color: TOKENS.paper }} />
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
                <EventCard key={ev.id} ev={ev} registered={myRegisteredIds.has(ev.id)} paid={myPaidIds.has(ev.id)} seatsTaken={seatCounts[ev.id] || 0} currentUser={currentUser} onRegister={handleRegister} onCancel={onCancel} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {registeringEv && (
        <ParticipantsModal
          ev={registeringEv}
          initialWhatsapp={currentUser?.whatsapp_number || ""}
          userName={currentUser?.name || ""}
          busy={regBusy}
          onClose={() => setRegisteringEv(null)}
          onSubmit={async (participants, whatsapp) => {
            setRegBusy(true);
            try {
              await onRegister(registeringEv.id, participants, whatsapp);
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

function MyTicketsView({ userName, events, myRegs, onCancel, onUpdateParticipants }) {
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
        <div key={r.id} className="flex flex-wrap gap-3 sm:gap-4 p-3 sm:p-4 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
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
            <span className="text-xs" style={{ color: TOKENS.textDim }}>WhatsApp: {r.whatsapp_number || "not added yet"}</span>
          </div>
          {r.payment_status !== "paid" && (
            <button onClick={() => onCancel(ev.id)} className="w-full sm:w-auto self-center shrink-0 px-4 py-2 rounded-full text-sm font-semibold" style={{ color: TOKENS.danger, border: `1px solid ${TOKENS.danger}55` }}>Cancel</button>
          )}
          <PaymentStatus registration={r} eventTitle={ev.title} />
        </div>
      ))}

      {editingReg && (
        <ParticipantsModal
          ev={editingReg.ev}
          initial={editingReg.r.participants || []}
          initialWhatsapp={editingReg.r.whatsapp_number || ""}
          editing
          userName={userName}
          busy={busy}
          onClose={() => setEditingReg(null)}
          onSubmit={async (participants, whatsapp) => {
            setBusy(true);
            try {
              await onUpdateParticipants(editingReg.r.id, participants, whatsapp);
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
    : { title: "", category: "Meetup", date: new Date().toLocaleDateString("en-CA"), time: "18:00", venue: "", blurb: "", capacity: "", team_size: 1 });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = () => {
    if (!form.title.trim() || !form.venue.trim()) return;
    onSave({ title: form.title, category: form.category, date: form.date, time: form.time, venue: form.venue, blurb: form.blurb, capacity: form.capacity === "" ? null : Number(form.capacity), team_size: Math.max(1, Math.floor(Number(form.team_size) || 1)) });
  };
  return (
    <Modal onClose={onClose}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{initial ? "Edit event" : "New event"}</h2>
        <button onClick={onClose} style={{ color: TOKENS.textDim }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-3">
        <Field label="Title"><input value={form.title} onChange={set("title")} className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} /></Field>
        <div className="flex flex-col sm:flex-row gap-3">
          <Field label="Date"><input type="date" value={form.date} onChange={set("date")} className="px-3 py-2 rounded text-base sm:text-sm outline-none w-full" style={inputStyle} /></Field>
          <Field label="Time"><input type="time" value={form.time} onChange={set("time")} className="px-3 py-2 rounded text-base sm:text-sm outline-none w-full" style={inputStyle} /></Field>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <Field label="Category">
            <select value={form.category} onChange={set("category")} className="px-3 py-2 rounded text-base sm:text-sm outline-none w-full" style={inputStyle}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Capacity (blank = unlimited)"><input type="number" min="0" value={form.capacity ?? ""} onChange={set("capacity")} className="px-3 py-2 rounded text-base sm:text-sm outline-none w-full" style={inputStyle} /></Field>
        </div>
        <Field label="Participants per team (including the person registering)"><input type="number" min="1" step="1" value={form.team_size ?? 1} onChange={set("team_size")} className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} /></Field>
        <Field label="Venue"><input value={form.venue} onChange={set("venue")} className="px-3 py-2 rounded text-base sm:text-sm outline-none" style={inputStyle} /></Field>
        <Field label="Description"><textarea rows={2} value={form.blurb || ""} onChange={set("blurb")} className="px-3 py-2 rounded text-base sm:text-sm outline-none resize-none" style={inputStyle} /></Field>
        <button onClick={submit} disabled={busy} className="mt-1 py-2.5 rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60" style={{ backgroundColor: TOKENS.amber, color: TOKENS.ink }}>
          {busy && <Loader2 size={14} className="animate-spin" />} {initial ? "Save changes" : "Publish event"}
        </button>
      </div>
    </Modal>
  );
}

function RegistrantsModal({ ev, rows, onClose, onRemove, onSetPayment }) {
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
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded" style={{ backgroundColor: TOKENS.ink, border: `1px solid ${TOKENS.hairline}` }}>
              <div>
                <p className="text-sm" style={{ color: TOKENS.paper }}>{r.profiles?.name}</p>
                <p className="text-xs" style={{ color: TOKENS.textDim }}>{r.profiles?.email}</p>
                {r.whatsapp_number && (
                  <a href={`https://wa.me/${r.whatsapp_number.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="text-xs underline" style={{ color: TOKENS.amber }}>
                    WhatsApp {r.whatsapp_number}
                  </a>
                )}
                {r.participants && r.participants.length > 0 && (
                  <p className="text-xs mt-0.5" style={{ color: TOKENS.teal }}>+ {r.participants.join(", ")}</p>
                )}
              </div>
              <button onClick={() => onSetPayment(r.id, r.payment_status === "paid" ? "due" : "paid")} className="ml-auto mr-3 text-xs px-3 py-1.5 rounded-full shrink-0" style={{ color: r.payment_status === "paid" ? TOKENS.teal : TOKENS.amber, border: `1px solid ${TOKENS.hairline}` }}>
                {r.payment_status === "paid" ? "Paid (undo)" : "Money Received"}
              </button>
              <button onClick={() => onRemove(r.id)} title="Remove registrant" style={{ color: TOKENS.danger }}><X size={16} /></button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

// Builds a CSV that Excel opens directly (UTF-8 with BOM, semicolons as used by German Excel).
function toCsv(rows) {
  const cell = (value) => {
    let v = String(value ?? "");
    if (/^\+\d+$/.test(v)) return `"=""${v}"""`; // keep the + on phone numbers
    if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`; // stop user text running as a formula
    return `"${v.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}

function AdminView({ onExport, events, seatCounts, fetchRegistrants, onAdd, onUpdate, onDelete, onRemoveRegistrant, onSetPayment, profileCount }) {
  const [editing, setEditing] = useState(null);
  const [viewingRegs, setViewingRegs] = useState(null);
  const [regRows, setRegRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportExcel = async () => {
    setExporting(true);
    try { await onExport(); } catch (e) { window.alert(`Export failed: ${e.message}`); }
    setExporting(false);
  };

  const sorted = [...events].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const totalRegs = Object.values(seatCounts).reduce((a, b) => a + b, 0);

  const openRegistrants = async (ev) => {
    setViewingRegs(ev);
    setRegRows(await fetchRegistrants(ev.id));
  };

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
        <div>
          <h2 className="text-2xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Admin console</h2>
          <p className="text-xs mt-1" style={{ color: TOKENS.textDim }}>{events.length} events · {totalRegs} total registrations · {profileCount} clients</p>
        </div>
        <button onClick={exportExcel} disabled={exporting} className="ml-auto px-4 py-2.5 rounded-full text-sm font-semibold disabled:opacity-60" style={{ color: TOKENS.amber, border: `1px solid ${TOKENS.amber}` }}>
          {exporting ? "Preparing…" : "Download Excel list"}
        </button>
        <button onClick={() => setEditing("new")} className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold" style={{ backgroundColor: TOKENS.paper, color: TOKENS.ink }}><Plus size={16} /> New event</button>
      </div>
      <div className="flex flex-col gap-2.5">
        {sorted.map((ev) => {
          const count = seatCounts[ev.id] || 0;
          const color = CATEGORY_COLOR[ev.category];
          return (
            <div key={ev.id} className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 p-3.5 rounded-lg" style={{ backgroundColor: TOKENS.inkSoft, border: `1px solid ${TOKENS.hairline}` }}>
              <div className="w-14 shrink-0 text-center">
                <div className="text-[10px] font-semibold" style={{ color: TOKENS.textDim }}>{fmtDate(ev.date).month}</div>
                <div className="text-lg font-bold" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>{fmtDate(ev.date).day}</div>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0" style={{ backgroundColor: `${color}22`, color }}>{ev.category}</span>
              <div className="flex-1 min-w-[9rem]"><p className="text-sm truncate" style={{ color: TOKENS.paper }}>{ev.title}</p><p className="text-xs truncate" style={{ color: TOKENS.textDim }}>{ev.venue} · {ev.time?.slice(0, 5)}</p></div>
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
          onSetPayment={async (regId, status) => {
            try {
              await onSetPayment(regId, status);
              setRegRows(await fetchRegistrants(viewingRegs.id));
            } catch (e) { window.alert(`Couldn't update payment status: ${e.message}`); }
          }}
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

  const handleSignup = async (name, email, password, whatsapp) => {
    setAuthBusy(true); setAuthError("");
    try {
      const data = await sbAuth("signup", { email, password, data: { name, whatsapp_number: whatsapp } });
      if (data.access_token) {
        const newSession = { access_token: data.access_token, refresh_token: data.refresh_token, user_id: data.user.id };
        setSession(newSession);
        await sessionStore.set(SESSION_KEY, JSON.stringify(newSession));
        const prof = await sb(`profiles?id=eq.${newSession.user_id}&select=*`, { token: newSession.access_token });
        setProfile(prof?.[0] || null);
        setAuthMode(null);
        setView("browse");
      } else {
        setAuthError("Account created, but we couldn't sign you in automatically. Please contact the organiser.");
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
  const registerForEvent = async (eventId, participants, whatsapp) => {
    if (!token || !profile) return;
    try {
      await sb("registrations", { method: "POST", token, body: { event_id: eventId, user_id: profile.id, participants, whatsapp_number: whatsapp } });
      await Promise.all([loadPublicData(), loadMyRegs(token, profile.id)]);
    } catch (e) { console.error(e); throw e; }
  };
  const cancelRegistration = async (eventId) => {
    if (!token || !profile) return;
    try {
      await sb(`registrations?event_id=eq.${eventId}&user_id=eq.${profile.id}`, { method: "DELETE", token });
      await Promise.all([loadPublicData(), loadMyRegs(token, profile.id)]);
    } catch (e) { console.error(e); }
  };
  const updateParticipants = async (regId, participants, whatsapp) => {
    if (!token || !profile) return;
    try {
      await sb(`registrations?id=eq.${regId}`, { method: "PATCH", token, body: { participants, whatsapp_number: whatsapp } });
      await loadMyRegs(token, profile.id);
    } catch (e) { console.error(e); throw e; }
  };

  // ---- admin ----
  const addEvent = async (data) => { await sb("events", { method: "POST", token, body: data }); await loadPublicData(); };
  const updateEvent = async (id, data) => { await sb(`events?id=eq.${id}`, { method: "PATCH", token, body: data }); await loadPublicData(); };
  const deleteEvent = async (id) => { await sb(`events?id=eq.${id}`, { method: "DELETE", token }); await loadPublicData(); };
  const fetchRegistrants = async (eventId) => (await sb(`registrations?event_id=eq.${eventId}&select=*,profiles(name,email)`, { token })) || [];
  const removeRegistrant = async (regId) => { await sb(`registrations?id=eq.${regId}`, { method: "DELETE", token }); await loadPublicData(); };

  const setPaymentStatus = async (regId, status) => {
    const rows = await sb(`registrations?id=eq.${regId}`, { method: "PATCH", token, body: { payment_status: status } });
    if (!rows?.length) throw new Error("No registration was updated. Check your admin permissions.");
    await loadMyRegs(token, profile.id);
  };

  useEffect(() => {
    if (profile?.role === "admin" && token) {
      sb("profiles?select=id&role=eq.client", { token }).then((r) => setProfileCount(r?.length || 0)).catch(() => {});
    }
  }, [profile, token]);

  const myRegisteredIds = useMemo(() => new Set(myRegs.map((r) => r.event_id)), [myRegs]);

  // Refresh payment status when the user comes back to the tab, and every 30 seconds.
  useEffect(() => {
    if (!token || !profile?.id) return;
    const refresh = () => { loadMyRegs(token, profile.id).catch(console.error); };
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [token, profile?.id, loadMyRegs]);

  const [editingProfile, setEditingProfile] = useState(false);
  const [recoveryToken, setRecoveryToken] = useState(null);

  useEffect(() => {
    const readLink = () => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const isReset = params.get("type") === "recovery" && params.get("access_token");
      if (!isReset && !params.get("error_description")) return;
      if (isReset) setRecoveryToken(params.get("access_token"));
      else window.alert(`${params.get("error_description")}. Please request a new reset link.`);
      // Remove the token from the address bar and history.
      window.history.replaceState(null, "", window.location.pathname);
    };
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  const saveProfile = async (name, whatsapp) => {
    await sb("rpc/update_my_profile", { method: "POST", token, body: { new_name: name, new_whatsapp: whatsapp } });
    setProfile((prev) => ({ ...prev, name, whatsapp_number: whatsapp }));
    await loadMyRegs(token, profile.id);
  };

  const changePassword = async (currentPassword, newPassword) => {
    // Signing in again confirms the current password.
    const check = await sbAuth("token?grant_type=password", { email: profile.email, password: currentPassword });
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: "PUT",
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${check.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword, current_password: currentPassword }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.msg || data?.message || `Request failed (${res.status})`);
    }
  };

  const exportTeams = async () => {
    const all = [];
    // Read in pages, because Supabase limits how many rows one request returns.
    for (let offset = 0; ; ) {
      const page = await sb(`registrations?select=*,profiles(name,email),events(title,date)&order=event_id,id&limit=500&offset=${offset}`, { token });
      if (!page?.length) break;
      all.push(...page);
      offset += page.length;
    }
    if (!all.length) throw new Error("There are no registrations yet.");
    const rows = [["Event", "Date", "Registered by", "Email", "Mobile / WhatsApp", "Partners", "Payment status"]];
    all.sort((a, b) => (a.events?.date || "").localeCompare(b.events?.date || "") || (a.profiles?.name || "").localeCompare(b.profiles?.name || ""));
    all.forEach((r) => rows.push([
      r.events?.title, r.events?.date?.split("-").reverse().join("."), r.profiles?.name, r.profiles?.email,
      r.whatsapp_number, (r.participants || []).join(", "), r.payment_status === "paid" ? "Paid" : "Payment pending",
    ]));
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `teams-${new Date().toLocaleDateString("en-CA")}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const myPaidIds = useMemo(() => new Set(myRegs.filter((r) => r.payment_status === "paid").map((r) => r.event_id)), [myRegs]);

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
      <div className="max-w-4xl mx-auto px-3 sm:px-5 py-6 sm:py-10">
        <ConfigWarning />
        <div className="flex items-center justify-between mb-8 flex-wrap sm:flex-nowrap gap-4">
          <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto sm:flex-1 min-w-0">
            <img src="/logo.png" alt="Trump Master Muenchen logo" width={512} height={491} className="h-14 sm:h-16 w-auto shrink-0" />
            <div className="min-w-0">
            <h1 className="text-xl sm:text-4xl" style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Trump Master Muenchen</h1>
            <p className="text-xs sm:text-sm mt-1" style={{ color: TOKENS.textDim }}>What's on around the city — kept short, kept current.</p>
          </div>
          </div>
          <div className="flex items-center justify-end flex-wrap gap-2 sm:gap-3 w-full sm:w-auto sm:shrink-0">
            {profile ? (
              <>
                <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-full" style={{ border: `1px solid ${TOKENS.hairline}`, color: TOKENS.paper }}>
                  {profile.role === "admin" && <ShieldCheck size={14} style={{ color: TOKENS.amber }} />} {profile.name}
                </div>
                <button onClick={() => setEditingProfile(true)} className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full" style={{ color: TOKENS.amber, border: `1px solid ${TOKENS.hairline}` }}>
                  <Pencil size={13} /> Edit profile
                </button>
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
          <BrowseView events={events} seatCounts={seatCounts} myRegisteredIds={myRegisteredIds} myPaidIds={myPaidIds} currentUser={profile}
            onRegister={registerForEvent} onCancel={cancelRegistration}
            onNeedAuth={() => { setAuthMode("login"); setAuthError(""); }} />
        )}
        {view === "mine" && profile && <MyTicketsView userName={profile?.name || ""} events={events} myRegs={myRegs} onCancel={cancelRegistration} onUpdateParticipants={updateParticipants} />}
        {view === "admin" && profile?.role === "admin" && (
          <AdminView onExport={exportTeams} events={events} seatCounts={seatCounts} profileCount={profileCount}
            fetchRegistrants={fetchRegistrants} onAdd={addEvent} onUpdate={updateEvent}
            onDelete={deleteEvent} onRemoveRegistrant={removeRegistrant} onSetPayment={setPaymentStatus} />
        )}

        <footer className="mt-10 pt-6" style={{ borderTop: `1px solid ${TOKENS.hairline}` }}>
          <ContactAdmin />
        </footer>
      </div>

        {recoveryToken && <ResetPasswordModal token={recoveryToken} onClose={() => setRecoveryToken(null)} />}

        {editingProfile && profile && (
          <ProfileModal profile={profile} onClose={() => setEditingProfile(false)} onSave={saveProfile} onChangePassword={changePassword} />
        )}

      {authMode && (
        <AuthModal mode={authMode} setMode={(m) => { setAuthMode(m); setAuthError(""); }} onClose={() => setAuthMode(null)}
          onLogin={handleLogin} onSignup={handleSignup} error={authError} busy={authBusy} />
      )}
    </div>
  );
}
