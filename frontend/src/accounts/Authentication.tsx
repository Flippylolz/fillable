import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { components } from "../../generated/api";
import { api, apiErrorMessage } from "../api";
import { Icon } from "../Icon";
import { setLanguage } from "../i18n";
import "./authentication.css";
import { protectSession } from "./requestBoundary";
import { Reauthentication } from "./Reauthentication";

export type Session = components["schemas"]["SessionInfo"];

export function Authentication({
  children,
  publicHeader,
  publicFooter,
}: {
  children: (session: Session, actions: {
    accept: (session: Session) => void;
    busy: boolean;
    paused: boolean;
    setBusy: (busy: boolean) => void;
    setLeaveGuard: (guard: () => boolean) => void;
    logout: () => void;
  }) => ReactNode;
  publicHeader?: (anonymous: boolean) => ReactNode;
  publicFooter?: ReactNode;
}) {
  const { t } = useTranslation();
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [childBusy, setChildBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [loginIssue, setLoginIssue] = useState("");
  const [passwordIssue, setPasswordIssue] = useState("");
  const [visible, setVisible] = useState(false);
  const loginId = useId();
  const passwordId = useId();
  const loginIssueId = useId();
  const passwordIssueId = useId();
  const leaveGuard = useRef<() => boolean>(() => true);
  const setLeaveGuard = useCallback((guard: () => boolean) => { leaveGuard.current = guard; }, []);
  const accept = useCallback((value: Session) => {
    setSession(value);
    if (value.user) void setLanguage(value.user.ui_language);
  }, []);
  const userId = session?.user?.id, csrf = session?.csrf_token;
  useLayoutEffect(() => {
    if (userId) return protectSession(() => setRecovering(true), recovering);
  }, [userId, csrf, recovering]);
  function recovered(value: Session) {
    if (value.user?.id !== session?.user?.id) window.history.replaceState(null, "", value.user ? "/documents" : "/login");
    accept(value); setRecovering(false); setError(""); setPassword("");
  }
  useEffect(() => {
    if (session && !session.user) window.history.replaceState(null, "", "/login");
  }, [session]);
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError("");
    void api
      .GET("/api/auth/session", { signal: controller.signal })
      .then(({ data, error }) => {
        if (controller.signal.aborted) return;
        if (data) accept(data);
        else setError(error.error.code);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("internal_error");
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [attempt, accept]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!session || busy || childBusy || recovering) return;
    if (session.user && !leaveGuard.current()) return;
    if (!session.user) {
      // Application-localized inline feedback replaces native browser bubbles.
      const nextLoginIssue = login.trim() ? "" : "loginRequired";
      const nextPasswordIssue = password ? "" : "passwordRequired";
      setLoginIssue(nextLoginIssue);
      setPasswordIssue(nextPasswordIssue);
      if (nextLoginIssue || nextPasswordIssue) {
        document.getElementById(nextLoginIssue ? loginId : passwordId)!.focus();
        return;
      }
      if ((login.includes("\0") || /[\ud800-\udfff]/u.test(login))) {
        setError("invalid_request");
        return;
      }
    }
    setVisible(false);
    setBusy(true);
    setError("");
    try {
      const options = { headers: { "X-CSRF-Token": session.csrf_token } };
      const result = session.user
        ? await api.POST("/api/auth/logout", options)
        : await api.POST("/api/auth/login", {
            ...options,
            body: { login, password },
          });
      if (result.data) {
        accept(result.data);
        setRecovering(false);
        setPassword("");
      } else {
        setError(result.error.error.code);
      }
    } catch {
      setError("internal_error");
    } finally {
      setBusy(false);
    }
  }
  const account = (
    <section
      className="authentication"
      aria-label={t("auth.account")}
      aria-busy={busy}
    >
      {!session && (
        <>
          <p>{t(busy ? "auth.loading" : "auth.unavailable")}</p>
          {error && <p role="alert">{apiErrorMessage(error)}</p>}
          {!busy && (
            <button onClick={() => setAttempt((value) => value + 1)}>
              {t("auth.retry")}
            </button>
          )}
        </>
      )}
      {session?.user && (
        <>
          {error && <p role="alert">{apiErrorMessage(error)}</p>}
          {recovering && <Reauthentication owner={session.user} onRecovered={recovered} allowDiscard={() => leaveGuard.current()} />}
          <div hidden={recovering} inert={recovering}>{children(session, { accept, busy, paused: recovering, setBusy: setChildBusy, setLeaveGuard, logout: () => { void submit(); } })}</div>
        </>
      )}
      {session && !session.user && (
        <form onSubmit={(event) => void submit(event)}>
          <div className="login-heading">
            <h2>{t("auth.welcome")}</h2>
            <p className="login-feedback" role={error ? "alert" : undefined}>
              {error ? apiErrorMessage(error) : t("auth.intro")}
            </p>
          </div>
          <div className="login-field">
            <label htmlFor={loginId}>{t("auth.identifier")}</label>
            <div className="login-control">
              <Icon name="user" />
              <input
                id={loginId}
                type="text"
                placeholder={t("auth.loginHint")}
                autoCapitalize="none"
                spellCheck={false}
                autoComplete="username"
                maxLength={254}
                value={login}
                aria-invalid={loginIssue ? true : undefined}
                aria-describedby={loginIssue ? loginIssueId : undefined}
                onChange={(event) => {
                  setLogin(event.target.value);
                  setError("");
                  setLoginIssue("");
                }}
              />
            </div>
            {loginIssue && (
              <p className="field-issue" id={loginIssueId}>
                {t(`auth.${loginIssue}`)}
              </p>
            )}
          </div>
          <div className="login-field">
            <label htmlFor={passwordId}>{t("auth.password")}</label>
            <div className="login-control">
              <Icon name="lock" />
              <input
                id={passwordId}
                type={visible ? "text" : "password"}
                placeholder={t("auth.passwordHint")}
                autoComplete="current-password"
                maxLength={1024}
                value={password}
                aria-invalid={passwordIssue ? true : undefined}
                aria-describedby={passwordIssue ? passwordIssueId : undefined}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                  setPasswordIssue("");
                }}
              />
              <button type="button" className="icon-button" disabled={busy}
                aria-label={t(visible ? "auth.hidePassword" : "auth.showPassword")}
                onClick={() => setVisible(value => !value)}>
                <Icon name={visible ? "hidden" : "eye"} />
              </button>
            </div>
            {passwordIssue && (
              <p className="field-issue" id={passwordIssueId}>
                {t(`auth.${passwordIssue}`)}
              </p>
            )}
          </div>
          <button type="submit" className="primary" disabled={busy || childBusy || recovering}>
            {t(busy ? "auth.signingIn" : "auth.login")} <Icon name="next" />
          </button>
        </form>
      )}
    </section>
  );
  // Session restoration must replace the public controls in the same render.
  return <main className={session?.user ? "app-main-shell" : "sign-in"}>
    {!session?.user && publicHeader?.(session !== null)}
    {account}
    {!session?.user && publicFooter}
  </main>;
}
