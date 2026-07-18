import { useState } from "react";
import { supabase } from "./supabase";

const T = {
  bg: "#0A0A12", panel: "#13131F", line: "#2B2B40",
  text: "#F2F3FA", dim: "#8E92A8", cyan: "#00E5FF", magenta: "#FF3DA6",
};

export default function Auth() {
  const [mode, setMode] = useState("signin"); // signin | signup
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const google = async () => {
    setMsg("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) setMsg(error.message);
  };

  const submit = async () => {
    if (!email.trim() || !pw) return;
    setBusy(true); setMsg("");
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
      if (error) setMsg(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email: email.trim(), password: pw });
      setMsg(error ? error.message : "Check your email to confirm, then sign in.");
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: T.bg, fontFamily: "Inter, system-ui, sans-serif" }}>
      <div className="w-full max-w-sm rounded-2xl p-6" style={{ background: T.panel, border: `1px solid ${T.line}`, boxShadow: `0 0 30px ${T.cyan}22` }}>
        <div style={{ fontFamily: "Archivo, sans-serif", fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em", background: `linear-gradient(90deg, ${T.cyan}, ${T.magenta})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
          Focus Hub
        </div>
        <div style={{ color: T.dim, fontSize: 13, marginTop: 4 }}>Your boards, synced everywhere.</div>

        <button onClick={google} className="w-full mt-5 rounded-lg py-2.5 text-sm font-semibold" style={{ background: T.text, color: "#0A0A12" }}>
          Continue with Google
        </button>

        <div className="flex items-center gap-2 my-4">
          <div className="flex-1" style={{ height: 1, background: T.line }} />
          <span style={{ color: T.dim, fontSize: 11 }}>or</span>
          <div className="flex-1" style={{ height: 1, background: T.line }} />
        </div>

        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" autoComplete="email"
          className="w-full rounded-lg px-3 py-2.5 text-sm" style={{ background: T.bg, border: `1px solid ${T.line}`, color: T.text }} />
        <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" placeholder="Password (min 6 chars)"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          className="w-full mt-2 rounded-lg px-3 py-2.5 text-sm" style={{ background: T.bg, border: `1px solid ${T.line}`, color: T.text }} />

        <button onClick={submit} disabled={busy} className="w-full mt-3 rounded-lg py-2.5 text-sm font-bold"
          style={{ background: T.cyan, color: "#0A0A12", opacity: busy ? 0.6 : 1, boxShadow: `0 0 14px ${T.cyan}55`, fontFamily: "Archivo, sans-serif" }}>
          {busy ? "…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>

        {msg && <div className="mt-3 text-xs" style={{ color: T.magenta }}>{msg}</div>}

        <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMsg(""); }} className="mt-4 text-xs" style={{ color: T.dim }}>
          {mode === "signin" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
