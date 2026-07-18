import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabase";
import Auth from "./Auth.jsx";

/* ================= helpers ================= */
const uid = () => Math.random().toString(36).slice(2, 9);
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const niceDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};
const dayOfYear = () => {
  const now = new Date();
  return Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
};
const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

/* ================= theme / boards ================= */
const T = {
  bg: "#0A0A12", panel: "#13131F", panel2: "#1B1B2B", line: "#2B2B40",
  text: "#F2F3FA", dim: "#8E92A8",
  violet: "#B26CFF", cyan: "#00E5FF", magenta: "#FF3DA6", lime: "#A3FF3C", amber: "#FFB300",
};
const BOARDS = [
  { id: "growth", label: "Growth", full: "Personal growth", ksh: "Panin tarraki", accent: T.lime },
  { id: "business", label: "Business", full: "Personal business", ksh: "Panun karobar", accent: T.amber },
  { id: "job", label: "Job", full: "Company job", ksh: "Naukri", accent: T.cyan },
  { id: "chores", label: "Chores", full: "Daily & chores", ksh: "Rozan kaem", accent: T.magenta },
];
const boardCfg = (id) => BOARDS.find((b) => b.id === id);

const GITA = [
  { ref: "2.47", line: "karmany evadhikaras te ma phalesu kadachana", meaning: "Your right is to the work itself, never to its results. Do the task fully; let the outcome be what it is." },
  { ref: "2.48", line: "samatvam yoga uchyate", meaning: "Work with a steady mind — the same in success and failure. That evenness is real skill." },
  { ref: "2.14", line: "agamapayino 'nityas tams titikshasva", meaning: "Comfort and discomfort come and go like seasons. Endure them; neither is permanent." },
  { ref: "6.5", line: "uddhared atmanatmanam", meaning: "Lift yourself by your own self. You are your own ally — and your own enemy. Choose which." },
  { ref: "3.19", line: "asakto hy acharan karma", meaning: "Act without clinging. The one who works unattached reaches the highest." },
  { ref: "2.62–63", line: "dhyayato vishayan pumsah", meaning: "Dwelling on distractions breeds craving; craving breeds frustration; frustration clouds judgment. Guard your attention." },
  { ref: "3.35", line: "shreyan sva-dharmo vigunah", meaning: "Better your own path done imperfectly than someone else's done perfectly. Stay on your work." },
  { ref: "6.26", line: "yato yato nishcharati manas", meaning: "Wherever the restless mind wanders, bring it back — again and again — to the task in front of you." },
  { ref: "4.38", line: "na hi jnanena sadrisham", meaning: "Nothing purifies like understanding. Keep learning; clarity arrives for those who keep at the work." },
  { ref: "12.12", line: "shreyo hi jnanam abhyasat", meaning: "Practice matters; understanding matters more; letting go of the result matters most — peace follows it." },
  { ref: "18.48", line: "saha-jam karma kaunteya", meaning: "Don't abandon the work suited to you because it has flaws. Every effort carries some smoke with its fire." },
  { ref: "6.35", line: "abhyasena tu kaunteya", meaning: "Yes, the mind is restless — but it is tamed by practice and by detachment. Daily reps win." },
  { ref: "2.40", line: "nehabhikrama-naso 'sti", meaning: "On this path no effort is wasted. Even a little progress protects you from great fear." },
  { ref: "18.78", line: "yatra yogeshvarah krishno", meaning: "Where clarity and disciplined action stand together, there victory follows." },
];
const MOTIVATION = [
  "Ten tasks feel heavy. Three focus tasks feel possible. Start the first small step — momentum does the rest.",
  "You don't need a perfect day. You need the next 25 focused minutes.",
  "The board doesn't care how you feel. Tap 'doing', start the step, and the feeling follows the action.",
  "Every focus task you finish today is a vote for the person you're building.",
  "Slow is fine. Stopped is the only failure. One step, then the next.",
  "Guard the morning. Win the first focus task and the day tilts your way.",
  "Break it down until the next step is too small to fail. Then do that.",
];

/* ================= media helpers ================= */
const compressImage = (file) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1100;
      let w = img.width, h = img.height;
      if (w >= h && w > max) { h = Math.round((h * max) / w); w = max; }
      else if (h > max) { w = Math.round((w * max) / h); h = max; }
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("compress fail"))), "image/jpeg", 0.75);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("read fail")); };
    img.src = url;
  });

/* ================= state ================= */
const emptyBoard = () => ({ tasks: [], notes: [], history: [] });
const freshState = () => ({
  version: 1,
  date: todayStr(),
  boards: { growth: emptyBoard(), business: emptyBoard(), job: emptyBoard(), chores: emptyBoard() },
  notesPin: null,
  lang: "ksh",
});
const summarize = (tasks) => ({
  done: tasks.filter((t) => t.status === "done").length,
  total: tasks.length,
  focusDone: tasks.filter((t) => t.focus && t.status === "done").length,
  focusTotal: tasks.filter((t) => t.focus).length,
});
const rolloverAll = (st) => {
  const boards = {};
  for (const b of BOARDS) {
    const bd = st.boards[b.id] || emptyBoard();
    const s = summarize(bd.tasks);
    boards[b.id] = {
      ...bd,
      history: s.total > 0 ? [{ date: st.date, ...s }, ...bd.history].slice(0, 14) : bd.history,
      tasks: bd.tasks.filter((t) => t.status !== "done").map((t) => ({ ...t, status: t.status === "doing" ? "pending" : t.status })),
    };
  }
  return { ...st, date: todayStr(), boards };
};

/* ================= root: auth gate ================= */
export default function App() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  if (!ready)
    return <div className="min-h-screen flex items-center justify-center" style={{ background: T.bg, color: T.dim }}>Loading…</div>;
  if (!session) return <Auth />;
  return <Hub session={session} />;
}

/* ================= hub ================= */
function Hub({ session }) {
  const [state, setState] = useState(null);
  const [tab, setTab] = useState("home");
  const [notesUnlocked, setNotesUnlocked] = useState(false);
  const [saveErr, setSaveErr] = useState(false);
  const loaded = useRef(false);
  const saveTimer = useRef(null);
  const userId = session.user.id;

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("hub_state").select("data").eq("user_id", userId).maybeSingle();
      let s = data && data.data && data.data.version ? data.data : freshState();
      if (s.date !== todayStr()) s = rolloverAll(s);
      loaded.current = true;
      setState(s);
    })();
  }, [userId]);

  useEffect(() => {
    if (!loaded.current || !state) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const { error } = await supabase.from("hub_state").upsert({ user_id: userId, data: state, updated_at: new Date().toISOString() });
      setSaveErr(!!error);
    }, 700);
    return () => clearTimeout(saveTimer.current);
  }, [state, userId]);

  if (!state)
    return <div className="min-h-screen flex items-center justify-center" style={{ background: T.bg, color: T.dim }}>Opening your hub…</div>;

  const setBoard = (id, fn) => setState((st) => ({ ...st, boards: { ...st.boards, [id]: fn(st.boards[id]) } }));
  const allFocus = BOARDS.flatMap((b) => state.boards[b.id].tasks.filter((t) => t.focus));
  const focusDone = allFocus.filter((t) => t.status === "done").length;

  return (
    <div className="min-h-screen" style={{ background: T.bg, color: T.text, fontFamily: "Inter, system-ui, sans-serif" }}>
      <style>{`
        .display { font-family: 'Archivo', sans-serif; letter-spacing: -0.02em; }
        .mono { font-family: 'JetBrains Mono', monospace; }
        .strike { text-decoration: line-through; text-decoration-color: #5a5f78; }
        .neonText { background: linear-gradient(90deg, ${T.cyan}, ${T.magenta}); -webkit-background-clip: text; background-clip: text; color: transparent; }
        button { transition: opacity .15s, background .15s, border-color .15s, transform .1s, box-shadow .2s; }
        button:active { transform: scale(0.985); }
        button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid ${T.cyan}; outline-offset: 2px; }
        @media (prefers-reduced-motion: no-preference) {
          .pulse { animation: pulse 1.4s ease-in-out infinite; }
          @keyframes pulse { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
          .ringAnim { transition: stroke-dashoffset .6s ease; }
          .fadeIn { animation: fadeIn .25s ease; }
          @keyframes fadeIn { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
          .recPulse { animation: recPulse 1s ease-in-out infinite; }
          @keyframes recPulse { 0%,100% { box-shadow: 0 0 0 0 ${T.magenta}66 } 50% { box-shadow: 0 0 0 8px transparent } }
        }
      `}</style>

      <div className="max-w-md mx-auto px-4 pt-6" style={{ paddingBottom: 96 }}>
        {saveErr && (
          <div className="mb-3 text-xs rounded-lg px-3 py-2" style={{ background: "#33102a", color: T.magenta }}>
            Couldn't sync — check connection; retries automatically.
          </div>
        )}
        {tab === "home" ? (
          <Home state={state} setState={setState} setTab={setTab} focusDone={focusDone} focusTotal={allFocus.length} setBoard={setBoard} />
        ) : (
          <BoardView
            key={tab}
            cfg={boardCfg(tab)}
            lang={state.lang}
            setLang={(l) => setState((st) => ({ ...st, lang: l }))}
            board={state.boards[tab]}
            setBoard={(fn) => setBoard(tab, fn)}
            userId={userId}
            notesPin={state.notesPin}
            notesUnlocked={notesUnlocked}
            unlockNotes={() => setNotesUnlocked(true)}
            moveTask={(task, from, to) => {
              setState((st) => ({
                ...st,
                boards: {
                  ...st.boards,
                  [from]: { ...st.boards[from], tasks: st.boards[from].tasks.filter((t) => t.id !== task.id) },
                  [to]: { ...st.boards[to], tasks: [...st.boards[to].tasks, task] },
                },
              }));
            }}
          />
        )}
      </div>
      <TabBar tab={tab} setTab={setTab} state={state} />
    </div>
  );
}

/* ================= Lock (notes PIN) ================= */
function Lock({ title, sub, accent, check, onOk }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);
  const tryIt = () => (check(pin) ? onOk() : (setErr(true), setPin("")));
  return (
    <div className="fadeIn rounded-2xl p-6 text-center" style={{ background: T.panel, border: `1px solid ${T.line}`, boxShadow: `0 0 24px ${accent}22` }}>
      <div className="display" style={{ fontSize: 20, fontWeight: 800 }}>{title}</div>
      <div className="mono mt-1" style={{ fontSize: 11, color: T.dim }}>{sub}</div>
      <input type="password" inputMode="numeric" autoComplete="off" value={pin}
        onChange={(e) => { setPin(e.target.value); setErr(false); }}
        onKeyDown={(e) => e.key === "Enter" && tryIt()}
        className="mono mt-4 w-40 mx-auto block text-center rounded-lg px-3 py-2.5"
        style={{ background: T.bg, border: `1px solid ${err ? T.magenta : T.line}`, color: T.text, fontSize: 18, letterSpacing: "0.3em" }}
        aria-label="PIN" />
      {err && <div className="mono mt-2" style={{ fontSize: 10, color: T.magenta }}>WRONG PIN — TRY AGAIN</div>}
      <button onClick={tryIt} className="display mt-4 rounded-lg px-6 py-2.5" style={{ background: accent, color: "#0A0A12", fontWeight: 700, boxShadow: `0 0 16px ${accent}55` }}>
        Unlock
      </button>
    </div>
  );
}

/* ================= tab bar ================= */
function TabBar({ tab, setTab, state }) {
  const items = [{ id: "home", label: "Home", accent: T.violet }, ...BOARDS];
  return (
    <div className="fixed bottom-0 left-0 right-0" style={{ background: "rgba(10,10,18,0.96)", borderTop: `1px solid ${T.line}`, backdropFilter: "blur(8px)" }}>
      <div className="max-w-md mx-auto flex">
        {items.map((it) => {
          const active = tab === it.id;
          const open = it.id === "home" ? 0 : state.boards[it.id].tasks.filter((t) => t.status !== "done").length;
          return (
            <button key={it.id} onClick={() => setTab(it.id)} className="flex-1 py-3 flex flex-col items-center gap-1" aria-label={it.full || "Home"}>
              <span style={{ width: 22, height: 3, borderRadius: 2, background: active ? it.accent : "transparent", boxShadow: active ? `0 0 10px ${it.accent}` : "none" }} />
              <span className="display" style={{ fontSize: 12, fontWeight: active ? 700 : 500, color: active ? T.text : T.dim }}>{it.label}</span>
              <span className="mono" style={{ fontSize: 9, color: active ? it.accent : "#565b74" }}>
                {it.id === "home" ? niceDate(state.date).split(",")[0] : `${open} open`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ================= HOME ================= */
function Home({ state, setState, setTab, focusDone, focusTotal, setBoard }) {
  return (
    <div className="fadeIn">
      <div className="flex items-start justify-between">
        <div>
          <div className="mono" style={{ fontSize: 11, color: T.dim, letterSpacing: "0.08em" }}>{niceDate(state.date).toUpperCase()}</div>
          <div className="display neonText" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1, marginTop: 4 }}>{greeting()}.</div>
          <div style={{ color: T.dim, fontSize: 13, marginTop: 4 }}>
            {focusTotal === 0 ? "No focus tasks yet — add your day below." : focusDone === focusTotal ? "All focus tasks cleared. Strong day." : `${focusTotal - focusDone} focus left. Attack the next step.`}
          </div>
        </div>
        <Ring done={focusDone} total={focusTotal} />
      </div>

      <QuickAdd setBoard={setBoard} />

      <div className="grid grid-cols-2 gap-2 mt-3">
        {BOARDS.map((b) => {
          const s = summarize(state.boards[b.id].tasks);
          const pct = s.total ? (s.done / s.total) * 100 : 0;
          return (
            <button key={b.id} onClick={() => setTab(b.id)} className="rounded-xl p-3 text-left" style={{ background: T.panel, border: `1px solid ${T.line}` }}>
              <div className="flex items-center justify-between">
                <span className="display" style={{ fontSize: 13, fontWeight: 700 }}>{state.lang === "ksh" ? b.ksh : b.full}</span>
                <span className="mono" style={{ fontSize: 11, color: b.accent }}>{s.done}/{s.total}</span>
              </div>
              <div className="mt-2 rounded-full" style={{ height: 4, background: T.panel2 }}>
                <div className="rounded-full" style={{ height: 4, width: `${pct}%`, background: b.accent, boxShadow: `0 0 8px ${b.accent}88`, transition: "width .4s" }} />
              </div>
              <div className="mono mt-1.5" style={{ fontSize: 10, color: T.dim }}>★ {s.focusDone}/{s.focusTotal} focus</div>
            </button>
          );
        })}
      </div>

      <GitaCard />
      <MotivationCard />
      <SettingsCard state={state} setState={setState} />
    </div>
  );
}

function Ring({ done, total }) {
  const R = 26, CIRC = 2 * Math.PI * R;
  const pct = total ? done / total : 0;
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" role="img" aria-label={`Focus ${done} of ${total}`} style={{ filter: `drop-shadow(0 0 6px ${T.cyan}66)` }}>
      <circle cx="36" cy="36" r={R} fill="none" stroke={T.panel2} strokeWidth="7" />
      <circle className="ringAnim" cx="36" cy="36" r={R} fill="none" stroke={T.cyan} strokeWidth="7" strokeLinecap="round"
        strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - pct)} transform="rotate(-90 36 36)" />
      <text x="36" y="34" textAnchor="middle" fill={T.text} className="display" style={{ fontSize: 15, fontWeight: 800 }}>{done}/{total || 0}</text>
      <text x="36" y="47" textAnchor="middle" fill={T.dim} className="mono" style={{ fontSize: 8 }}>FOCUS</text>
    </svg>
  );
}

/* ---------- Quick add (one task per line) ---------- */
function QuickAdd({ setBoard }) {
  const [text, setText] = useState("");
  const [target, setTarget] = useState("job");
  const add = () => {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return;
    setBoard(target, (b) => ({
      ...b,
      tasks: [...b.tasks, ...lines.map((l) => ({ id: uid(), text: l, focus: false, status: "pending", steps: [] }))],
    }));
    setText("");
  };
  return (
    <div className="rounded-xl p-4 mt-4" style={{ background: T.panel, border: `1px solid ${T.line}`, boxShadow: `0 0 20px ${T.violet}18` }}>
      <div className="mono" style={{ fontSize: 10, color: T.violet, letterSpacing: "0.12em" }}>QUICK ADD · ONE TASK PER LINE</div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2}
        placeholder={"Type or dictate with your keyboard 🎤 — one task per line"}
        className="mt-2 w-full rounded-lg px-3 py-2.5 text-sm" style={{ background: T.bg, border: `1px solid ${T.line}`, color: T.text, resize: "vertical" }} />
      <div className="flex items-center justify-between mt-2 flex-wrap gap-2">
        <div className="flex gap-1.5">
          {BOARDS.map((b) => (
            <button key={b.id} onClick={() => setTarget(b.id)} className="mono rounded-full px-2 py-1"
              style={{ fontSize: 9, color: target === b.id ? "#0A0A12" : b.accent, background: target === b.id ? b.accent : "transparent", border: `1px solid ${b.accent}55` }}>
              {b.label}
            </button>
          ))}
        </div>
        <button onClick={add} className="display rounded-lg px-4 py-2 text-sm" style={{ background: T.violet, color: "#0A0A12", fontWeight: 700, boxShadow: `0 0 14px ${T.violet}66` }}>
          Add
        </button>
      </div>
    </div>
  );
}

function GitaCard() {
  const [offset, setOffset] = useState(0);
  const v = GITA[(dayOfYear() + offset) % GITA.length];
  return (
    <div className="rounded-xl p-4 mt-3" style={{ background: T.panel, border: `1px solid ${T.line}`, borderLeft: `3px solid ${T.amber}` }}>
      <div className="flex items-center justify-between">
        <span className="mono" style={{ fontSize: 10, color: T.amber, letterSpacing: "0.12em" }}>GITA · {v.ref}</span>
        <button onClick={() => setOffset((o) => o + 1)} className="mono" style={{ fontSize: 11, color: T.dim }} aria-label="Another verse">⇄ shuffle</button>
      </div>
      <div className="mt-2" style={{ fontSize: 13, color: T.dim, fontStyle: "italic" }}>{v.line}</div>
      <div className="mt-1.5" style={{ fontSize: 14, lineHeight: 1.5 }}>{v.meaning}</div>
    </div>
  );
}

function MotivationCard() {
  const [i, setI] = useState(dayOfYear() % MOTIVATION.length);
  return (
    <div className="rounded-xl p-4 mt-3" style={{ background: T.panel, border: `1px solid ${T.line}`, borderLeft: `3px solid ${T.magenta}` }}>
      <div className="flex items-center justify-between">
        <span className="mono" style={{ fontSize: 10, color: T.magenta, letterSpacing: "0.12em" }}>FOR YOU · TODAY</span>
        <button onClick={() => setI((x) => (x + 1) % MOTIVATION.length)} className="mono" style={{ fontSize: 11, color: T.dim }} aria-label="Next">⇄ shuffle</button>
      </div>
      <div className="mt-2" style={{ fontSize: 14, lineHeight: 1.55 }}>{MOTIVATION[i]}</div>
    </div>
  );
}

/* ---------- Settings ---------- */
function SettingsCard({ state, setState }) {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  return (
    <div className="rounded-xl p-4 mt-3 mb-4" style={{ background: T.panel, border: `1px solid ${T.line}` }}>
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between">
        <span className="mono" style={{ fontSize: 10, color: T.dim, letterSpacing: "0.12em" }}>
          SETTINGS · NOTES PIN {state.notesPin ? "ON" : "OFF"} · {state.lang === "ksh" ? "KSH" : "EN"}
        </span>
        <span style={{ color: T.dim, fontSize: 12 }}>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="fadeIn mt-3">
          <div className="flex items-center gap-2">
            <span className="mono flex-none" style={{ fontSize: 10, color: T.dim, width: 70 }}>Notes PIN</span>
            <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)}
              placeholder={state.notesPin ? "set — enter new" : "set a PIN"}
              className="mono flex-1 rounded-md px-2.5 py-2" style={{ fontSize: 12, background: T.bg, border: `1px solid ${T.line}`, color: T.text }} />
            <button onClick={() => { if (pin.trim()) { setState((st) => ({ ...st, notesPin: pin.trim() })); setPin(""); } }}
              className="mono rounded-md px-2.5 py-2" style={{ fontSize: 10, color: T.cyan, border: `1px solid ${T.line}` }}>Save</button>
            {state.notesPin && (
              <button onClick={() => setState((st) => ({ ...st, notesPin: null }))} className="mono rounded-md px-2 py-2" style={{ fontSize: 10, color: T.magenta, border: `1px solid ${T.line}` }}>Off</button>
            )}
          </div>
          <div className="flex items-center gap-2 mt-3">
            <span className="mono flex-none" style={{ fontSize: 10, color: T.dim, width: 70 }}>Labels</span>
            <button onClick={() => setState((st) => ({ ...st, lang: st.lang === "ksh" ? "en" : "ksh" }))}
              className="mono rounded-md px-3 py-2" style={{ fontSize: 10, color: T.cyan, border: `1px solid ${T.line}` }}>
              {state.lang === "ksh" ? "Kashmiri → English" : "English → Kashmiri"}
            </button>
          </div>
          <button onClick={() => supabase.auth.signOut()} className="mono mt-4 rounded-md px-3 py-2" style={{ fontSize: 10, color: T.magenta, border: `1px solid ${T.line}` }}>
            SIGN OUT
          </button>
        </div>
      )}
    </div>
  );
}

/* ================= BOARD ================= */
function BoardView({ cfg, board, setBoard, moveTask, lang, setLang, userId, notesPin, notesUnlocked, unlockNotes }) {
  const [pane, setPane] = useState("tasks");
  const s = summarize(board.tasks);
  const pct = s.total ? (s.done / s.total) * 100 : 0;
  return (
    <div className="fadeIn">
      <div className="flex items-end justify-between">
        <div>
          <div className="mono" style={{ fontSize: 10, color: cfg.accent, letterSpacing: "0.12em" }}>BOARD</div>
          <div className="display" style={{ fontSize: 25, fontWeight: 800, lineHeight: 1.1 }}>{lang === "ksh" ? cfg.ksh : cfg.full}</div>
          {lang === "ksh" && <div className="mono" style={{ fontSize: 9, color: T.dim }}>{cfg.full.toUpperCase()}</div>}
        </div>
        <div className="text-right">
          <div className="display" style={{ fontSize: 22, fontWeight: 800, color: cfg.accent, textShadow: `0 0 12px ${cfg.accent}66` }}>{s.done}/{s.total}</div>
          <button onClick={() => setLang(lang === "ksh" ? "en" : "ksh")} className="mono rounded-full px-2 py-0.5 mt-1"
            style={{ fontSize: 9, color: cfg.accent, border: `1px solid ${cfg.accent}55` }} aria-label="Toggle language">
            {lang === "ksh" ? "KSH → EN" : "EN → KSH"}
          </button>
        </div>
      </div>
      <div className="mt-3 rounded-full" style={{ height: 5, background: T.panel2 }}>
        <div className="rounded-full" style={{ height: 5, width: `${pct}%`, background: cfg.accent, boxShadow: `0 0 10px ${cfg.accent}`, transition: "width .4s" }} />
      </div>

      <div className="flex gap-2 mt-4">
        {[{ id: "tasks", en: "Tasks", ksh: "Kaem" }, { id: "notes", en: "Notes", ksh: "Yaaddasht" }].map((p) => (
          <button key={p.id} onClick={() => setPane(p.id)} className="display rounded-lg px-4 py-2 text-sm"
            style={{
              background: pane === p.id ? `${cfg.accent}1A` : "transparent",
              border: `1px solid ${pane === p.id ? cfg.accent : T.line}`,
              color: pane === p.id ? cfg.accent : T.dim, fontWeight: 700,
            }}>
            {lang === "ksh" ? p.ksh : p.en}{p.id === "notes" && notesPin ? " 🔒" : ""}
          </button>
        ))}
      </div>

      {pane === "tasks" ? (
        <TasksPane cfg={cfg} board={board} setBoard={setBoard} moveTask={moveTask} lang={lang} />
      ) : notesPin && !notesUnlocked ? (
        <div className="mt-4">
          <Lock title={lang === "ksh" ? "Yaaddasht" : "Notes"} sub="Enter notes PIN" accent={cfg.accent} check={(p) => p === notesPin} onOk={unlockNotes} />
        </div>
      ) : (
        <NotesPane cfg={cfg} board={board} setBoard={setBoard} lang={lang} userId={userId} />
      )}
    </div>
  );
}

/* ---------- Tasks pane ---------- */
function TasksPane({ cfg, board, setBoard, moveTask, lang }) {
  const [text, setText] = useState("");
  const [asFocus, setAsFocus] = useState(false);
  const [expanded, setExpanded] = useState({});
  const update = (fn) => setBoard((b) => ({ ...b, tasks: fn(b.tasks) }));

  const addTask = () => {
    const v = text.trim();
    if (!v) return;
    update((ts) => [...ts, { id: uid(), text: v, focus: asFocus, status: "pending", steps: [] }]);
    setText(""); setAsFocus(false);
  };
  const cycle = (id) => update((ts) => ts.map((t) => t.id === id ? { ...t, status: t.status === "pending" ? "doing" : t.status === "doing" ? "done" : "pending" } : t));
  const toggleFocus = (id) => update((ts) => ts.map((t) => (t.id === id ? { ...t, focus: !t.focus } : t)));
  const removeTask = (id) => update((ts) => ts.filter((t) => t.id !== id));
  const addStep = (id, v) => { const x = v.trim(); if (!x) return; update((ts) => ts.map((t) => (t.id === id ? { ...t, steps: [...t.steps, { id: uid(), text: x, done: false }] } : t))); };
  const toggleStep = (id, sid) => update((ts) => ts.map((t) => t.id === id ? { ...t, steps: t.steps.map((st) => (st.id === sid ? { ...st, done: !st.done } : st)) } : t));
  const removeStep = (id, sid) => update((ts) => ts.map((t) => (t.id === id ? { ...t, steps: t.steps.filter((st) => st.id !== sid) } : t)));

  const focusOpen = board.tasks.filter((t) => t.focus && t.status !== "done");
  const otherOpen = board.tasks.filter((t) => !t.focus && t.status !== "done");
  const doneTasks = board.tasks.filter((t) => t.status === "done");

  const rowProps = (t) => ({
    t, cfg, lang, expanded: !!expanded[t.id],
    onExpand: () => setExpanded((e) => ({ ...e, [t.id]: !e[t.id] })),
    onCycle: () => cycle(t.id), onStar: () => toggleFocus(t.id), onDelete: () => removeTask(t.id),
    onAddStep: (v) => addStep(t.id, v), onToggleStep: (sid) => toggleStep(t.id, sid), onRemoveStep: (sid) => removeStep(t.id, sid),
    onMove: (to) => moveTask(t, cfg.id, to),
  });

  return (
    <div>
      <div className="mt-4 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTask()}
          placeholder={lang === "ksh" ? "Kaem ralaav" : `Add to ${cfg.label.toLowerCase()}`}
          className="flex-1 rounded-lg px-3 py-2.5 text-sm" style={{ background: T.panel, border: `1px solid ${T.line}`, color: T.text }} />
        <button onClick={() => setAsFocus((f) => !f)} aria-label="Add as focus" className="rounded-lg px-3"
          style={{ background: asFocus ? `${cfg.accent}22` : T.panel, border: `1px solid ${asFocus ? cfg.accent : T.line}`, color: asFocus ? cfg.accent : T.dim, fontSize: 16 }}>★</button>
        <button onClick={addTask} className="display rounded-lg px-4 text-sm" style={{ background: cfg.accent, color: "#0A0A12", fontWeight: 700, boxShadow: `0 0 12px ${cfg.accent}55` }}>Add</button>
      </div>

      <Label text={lang === "ksh" ? "Tavajjuh" : "Focus"} hint={lang === "ksh" ? "focus — 3–4 that move the day" : "the 3–4 that move the day"} color={cfg.accent} />
      {focusOpen.length === 0 && <Empty text="No focus tasks — star what matters most." />}
      {focusOpen.map((t) => <Row key={t.id} {...rowProps(t)} />)}

      <Label text={lang === "ksh" ? "Baaki kaem" : "Other tasks"} hint={lang === "ksh" ? "other — get done along the way" : "often get done along the way"} color={T.text} />
      {otherOpen.length === 0 && <Empty text="Nothing else here." />}
      {otherOpen.map((t) => <Row key={t.id} {...rowProps(t)} />)}

      {doneTasks.length > 0 && (
        <>
          <Label text={lang === "ksh" ? "Mukammal" : "Done"} hint={lang === "ksh" ? "done — tap to bring back" : "tap to bring one back"} color={T.text} />
          {doneTasks.map((t) => (
            <button key={t.id} onClick={() => cycle(t.id)} className="w-full text-left mt-2 rounded-lg px-3 py-2.5 flex items-center gap-3" style={{ background: T.panel, border: `1px solid ${T.line}`, opacity: 0.6 }}>
              <span style={{ color: cfg.accent }}>✓</span>
              <span className="strike text-sm" style={{ color: T.dim }}>{t.text}</span>
              {t.focus && <span style={{ color: cfg.accent, fontSize: 12 }}>★</span>}
            </button>
          ))}
        </>
      )}

      {board.history.length > 0 && (
        <>
          <Label text={lang === "ksh" ? "Guzre doh" : "Last days"} hint="for the Monday review" color={T.text} />
          <div className="mt-2 flex flex-wrap gap-2">
            {board.history.slice(0, 7).map((h) => (
              <div key={h.date} className="mono rounded-md px-2.5 py-1.5" style={{ fontSize: 10, background: T.panel, border: `1px solid ${T.line}`, color: T.dim }}>
                {niceDate(h.date)} · {h.done}/{h.total}
                {h.focusTotal > 0 && <span style={{ color: cfg.accent }}> · ★{h.focusDone}/{h.focusTotal}</span>}
              </div>
            ))}
          </div>
        </>
      )}
      <div className="mono mt-6" style={{ fontSize: 10, color: "#565b74" }}>TAP A TASK: TO-DO → DOING → DONE · ▸ STEPS & MOVE</div>
    </div>
  );
}

/* ---------- Notes pane ---------- */
function NotesPane({ cfg, board, setBoard, lang, userId }) {
  const [text, setText] = useState("");
  const [media, setMedia] = useState({});
  const [rec, setRec] = useState(false);
  const [micErr, setMicErr] = useState("");
  const fileRef = useRef(null);
  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const update = (fn) => setBoard((b) => ({ ...b, notes: fn(b.notes || []) }));
  const notes = [...(board.notes || [])].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.ts - a.ts);

  useEffect(() => {
    (async () => {
      for (const n of notes) {
        if (n.mediaPath && !media[n.mediaPath]) {
          const { data } = await supabase.storage.from("media").createSignedUrl(n.mediaPath, 3600);
          if (data && data.signedUrl) setMedia((m) => ({ ...m, [n.mediaPath]: data.signedUrl }));
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.notes]);

  const upload = async (blob, ext, contentType) => {
    const path = `${userId}/${uid()}.${ext}`;
    const { error } = await supabase.storage.from("media").upload(path, blob, { contentType });
    if (error) throw error;
    return path;
  };

  const addText = () => {
    const v = text.trim(); if (!v) return;
    update((ns) => [...ns, { id: uid(), type: "text", text: v, pinned: false, ts: Date.now() }]);
    setText("");
  };

  const addImage = async (file) => {
    if (!file) return;
    setMicErr("");
    try {
      const blob = await compressImage(file);
      const path = await upload(blob, "jpg", "image/jpeg");
      update((ns) => [...ns, { id: uid(), type: "image", text: "", mediaPath: path, pinned: false, ts: Date.now() }]);
    } catch (e) {
      setMicErr("Photo upload failed — try again or use a smaller image.");
    }
  };

  const startRec = async () => {
    setMicErr("");
    try {
      if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error("no mic");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        try {
          const ext = (mr.mimeType || "").includes("mp4") ? "m4a" : "webm";
          const path = await upload(blob, ext, blob.type);
          update((ns) => [...ns, { id: uid(), type: "audio", text: "", mediaPath: path, pinned: false, ts: Date.now() }]);
        } catch (e) { setMicErr("Couldn't save memo — try again."); }
      };
      mr.start();
      recRef.current = mr;
      setRec(true);
      setTimeout(() => { if (recRef.current && recRef.current.state === "recording") stopRec(); }, 120000);
    } catch (e) {
      setMicErr("Mic blocked — allow microphone access in your browser, or dictate a text note.");
    }
  };
  const stopRec = () => {
    try { recRef.current && recRef.current.state === "recording" && recRef.current.stop(); } catch (e) {}
    setRec(false);
  };

  const delNote = async (n) => {
    update((ns) => ns.filter((x) => x.id !== n.id));
    if (n.mediaPath) { try { await supabase.storage.from("media").remove([n.mediaPath]); } catch (e) {} }
  };

  return (
    <div>
      <div className="mt-4 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addText()}
          placeholder={lang === "ksh" ? "Yaaddasht likhiv" : "Write a note"}
          className="flex-1 rounded-lg px-3 py-2.5 text-sm" style={{ background: T.panel, border: `1px solid ${T.line}`, color: T.text }} />
        <button onClick={addText} className="display rounded-lg px-3 text-sm" style={{ background: cfg.accent, color: "#0A0A12", fontWeight: 700 }}>Add</button>
      </div>
      <div className="flex gap-2 mt-2">
        <button onClick={() => fileRef.current && fileRef.current.click()} className="mono flex-1 rounded-lg py-2.5" style={{ fontSize: 11, color: cfg.accent, border: `1px solid ${T.line}`, background: T.panel }}>
          📷 PHOTO / GALLERY
        </button>
        <button onClick={rec ? stopRec : startRec} className={`mono flex-1 rounded-lg py-2.5 ${rec ? "recPulse" : ""}`}
          style={{ fontSize: 11, color: rec ? T.magenta : cfg.accent, border: `1px solid ${rec ? T.magenta : T.line}`, background: T.panel }}>
          {rec ? "⏹ STOP (SAVES)" : "🎙 VOICE MEMO"}
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }}
          onChange={(e) => { addImage(e.target.files && e.target.files[0]); e.target.value = ""; }} />
      </div>
      {micErr && <div className="mono mt-2" style={{ fontSize: 10, color: T.amber }}>{micErr}</div>}

      <div className="mt-3">
        {notes.length === 0 && <Empty text="No notes yet — text, photos and voice memos land here." />}
        {notes.map((n) => (
          <div key={n.id} className="fadeIn mt-2 rounded-xl p-3" style={{ background: T.panel, border: `1px solid ${n.pinned ? cfg.accent : T.line}` }}>
            <div className="flex items-start gap-2">
              <div className="flex-1" style={{ minWidth: 0 }}>
                {n.type === "text" && <div style={{ fontSize: 13, lineHeight: 1.5 }}>{n.text}</div>}
                {n.type === "image" && (media[n.mediaPath]
                  ? <img src={media[n.mediaPath]} alt="Note" className="rounded-lg" style={{ maxWidth: "100%", border: `1px solid ${T.line}` }} />
                  : <div className="pulse rounded-lg" style={{ height: 90, background: T.panel2 }} />)}
                {n.type === "audio" && (media[n.mediaPath]
                  ? <audio controls src={media[n.mediaPath]} style={{ width: "100%" }} />
                  : <div className="pulse rounded-lg" style={{ height: 36, background: T.panel2 }} />)}
                <div className="mono mt-1.5" style={{ fontSize: 9, color: "#565b74" }}>
                  {new Date(n.ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
              <button onClick={() => update((ns) => ns.map((x) => (x.id === n.id ? { ...x, pinned: !x.pinned } : x)))} aria-label="Pin note" style={{ color: n.pinned ? cfg.accent : T.dim, fontSize: 13 }}>📌</button>
              <button onClick={() => delNote(n)} aria-label="Delete note" style={{ color: T.dim, fontSize: 14 }}>×</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- shared ---------- */
function Label({ text, hint, color }) {
  return (
    <div className="mt-6 flex items-baseline gap-2">
      <span className="display" style={{ fontSize: 16, fontWeight: 700, color }}>{text}</span>
      <span className="mono" style={{ fontSize: 10, color: T.dim }}>{hint}</span>
    </div>
  );
}
function Empty({ text }) {
  return <div className="mt-2 rounded-lg px-3 py-3 text-sm" style={{ border: `1px dashed ${T.line}`, color: T.dim }}>{text}</div>;
}

function Row({ t, cfg, lang, expanded, onExpand, onCycle, onStar, onDelete, onAddStep, onToggleStep, onRemoveStep, onMove }) {
  const [stepText, setStepText] = useState("");
  const doing = t.status === "doing";
  const stepsDone = t.steps.filter((s) => s.done).length;
  return (
    <div className="mt-2 rounded-xl" style={{
      background: t.focus ? `linear-gradient(90deg, ${cfg.accent}12, ${T.panel})` : T.panel,
      border: `1px solid ${doing ? cfg.accent : T.line}`,
      borderLeft: t.focus ? `3px solid ${cfg.accent}` : `1px solid ${doing ? cfg.accent : T.line}`,
      boxShadow: doing ? `0 0 14px ${cfg.accent}33` : "none",
    }}>
      <div className="flex items-center gap-3 px-3 py-3">
        <button onClick={onCycle} className="flex items-center gap-3 flex-1 text-left" aria-label={`${t.text} — ${t.status}. Tap to change.`}>
          <span className={doing ? "pulse" : ""} style={{ width: 16, height: 16, borderRadius: 999, flexShrink: 0, border: `2px solid ${doing ? cfg.accent : T.dim}`, background: doing ? cfg.accent : "transparent", boxShadow: doing ? `0 0 8px ${cfg.accent}` : "none" }} />
          <span className="text-sm" style={{ color: T.text }}>
            {t.text}
            {doing && <span className="mono" style={{ color: cfg.accent, marginLeft: 8, fontSize: 10, letterSpacing: "0.1em" }}>DOING</span>}
            {t.steps.length > 0 && <span className="mono" style={{ color: T.dim, fontSize: 10, marginLeft: 8 }}>{stepsDone}/{t.steps.length}</span>}
          </span>
        </button>
        <button onClick={onStar} aria-label="Toggle focus" style={{ color: t.focus ? cfg.accent : T.dim, fontSize: 16 }}>{t.focus ? "★" : "☆"}</button>
        <button onClick={onExpand} aria-label="Steps and move" style={{ color: T.dim, fontSize: 13 }}>{expanded ? "▾" : "▸"}</button>
        <button onClick={onDelete} aria-label="Delete task" style={{ color: T.dim, fontSize: 14 }}>×</button>
      </div>
      {expanded && (
        <div className="px-3 pb-3 fadeIn" style={{ borderTop: `1px solid ${T.line}` }}>
          <div className="mono mt-2.5" style={{ color: T.dim, fontSize: 10, letterSpacing: "0.1em" }}>BREAK IT DOWN — SMALL STEPS, START AT 1</div>
          {t.steps.map((st, i) => (
            <div key={st.id} className="mt-1.5 flex items-center gap-2">
              <button onClick={() => onToggleStep(st.id)} className="flex items-center gap-2 flex-1 text-left text-sm" style={{ color: st.done ? T.dim : T.text }}>
                <span className="mono" style={{ color: cfg.accent, fontSize: 10, width: 16 }}>{i + 1}.</span>
                <span className={st.done ? "strike" : ""}>{st.text}</span>
              </button>
              <button onClick={() => onRemoveStep(st.id)} aria-label="Delete step" style={{ color: T.dim, fontSize: 13 }}>×</button>
            </div>
          ))}
          <div className="mt-2 flex gap-2">
            <input value={stepText} onChange={(e) => setStepText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { onAddStep(stepText); setStepText(""); } }}
              placeholder="Add a small step" className="flex-1 rounded-md px-2.5 py-2 text-sm"
              style={{ background: T.bg, border: `1px solid ${T.line}`, color: T.text }} />
            <button onClick={() => { onAddStep(stepText); setStepText(""); }} className="rounded-md px-3 text-sm" style={{ border: `1px solid ${T.line}`, color: T.text }}>Add</button>
          </div>
          <div className="mt-3 flex items-center gap-1.5 flex-wrap">
            <span className="mono" style={{ fontSize: 10, color: T.dim }}>MOVE TO:</span>
            {BOARDS.filter((b) => b.id !== cfg.id).map((b) => (
              <button key={b.id} onClick={() => onMove(b.id)} className="mono rounded-full px-2 py-1" style={{ fontSize: 10, color: b.accent, border: `1px solid ${T.line}` }}>{b.label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
