import { useState, type FormEvent } from "react";
import { api, ApiError, type Session } from "../api";

type Mode = "login" | "register";
type State = { status: "idle" | "busy" } | { status: "error"; message: string };

const LABELS: Record<Mode, { submit: string; other: string }> = {
  login: { submit: "Log in", other: "Create account" },
  register: { submit: "Create account", other: "I have an account" },
};

export const AuthForm = ({ onSession }: { onSession: (session: Session) => void }) => {
  const [mode, setMode] = useState<Mode>("login");
  const [state, setState] = useState<State>({ status: "idle" });
  const busy = state.status === "busy";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setState({ status: "busy" });
    try {
      onSession(await api[mode](String(form.get("username")), String(form.get("password"))));
    } catch (error) {
      setState({ status: "error", message: error instanceof ApiError ? error.message : "Server unreachable" });
    }
  };

  return (
    <form className="row" onSubmit={submit}>
      <input name="username" placeholder="Username" aria-label="Username" autoComplete="username" autoCapitalize="none" pattern="[A-Za-z0-9_]{3,16}" title="3-16 letters, digits or underscores" required />
      <input name="password" type="password" placeholder="Password (8+)" aria-label="Password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} maxLength={72} required />
      <button disabled={busy}>{busy ? "Please wait…" : LABELS[mode].submit}</button>
      <button type="button" disabled={busy} onClick={() => { setMode(mode === "login" ? "register" : "login"); setState({ status: "idle" }); }}>
        {LABELS[mode].other}
      </button>
      {state.status === "error" && <span role="alert">{state.message}</span>}
    </form>
  );
};
