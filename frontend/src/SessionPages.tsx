import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import type { Session } from "./accounts/Authentication";
import { Profile } from "./accounts/Profile";
import { Library } from "./library/Library";
import { Workspace } from "./workspace/Workspace";
import { Icon } from "./Icon";
import { AppSidebar, libraryPath, type Page } from "./shell/AppSidebar";
import type { LibraryView } from "./library/useLibrary";

function currentPath() {
  return window.location.pathname + window.location.search;
}

function route(path: string) {
  const { pathname, searchParams } = new URL(path, window.location.origin);
  const match = /^\/editor\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(pathname);
  const page: Page = match ? "editor" : pathname === "/profile" ? "profile" : "documents";
  const view = searchParams.get("view");
  const tab: LibraryView = view === "document" || view === "trash" ? view : "template";
  const canonical = match ? pathname : page === "profile" ? "/profile" : libraryPath(tab);
  return { page, identity: match?.[1] ?? null, tab, canonical };
}

export function SessionPages({ session, accept, authBusy, setAuthBusy, setLeaveGuard, authPaused = false, logout, connection, onRetry }: {
  authPaused?: boolean;
  session: Session; accept: (session: Session) => void; authBusy: boolean;
  setAuthBusy: (busy: boolean) => void; setLeaveGuard?: (guard: () => boolean) => void;
  logout: () => void; connection: "loading" | "ok" | "error"; onRetry: () => void;
}) {
  const { t } = useTranslation();
  const [initial] = useState(() => route(currentPath()));
  const [page, setPage] = useState(initial.page);
  const [opened, setOpened] = useState(initial.identity);
  const [busy, setBusy] = useState(false);
  const [fileDirty, setFileDirty] = useState(false);
  const [editorDirty, setEditorDirty] = useState(false);
  const [usageRevision, setUsageRevision] = useState(0);
  const [libraryTab, setLibraryTab] = useState(initial.tab);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    menu.current!.focus();
  }, []);
  const lastPath = useRef(initial.canonical);
  function showResult(tab: LibraryView) {
    setLibraryTab(tab);
    lastPath.current = libraryPath(tab);
    window.history.replaceState(null, "", lastPath.current);
  }
  const updateBusy = useCallback((value: boolean) => { setBusy(value); setAuthBusy(value); }, [setAuthBusy]);
  const saved = useCallback(() => setUsageRevision(value => value + 1), []);
  const go = useCallback((path: string, fromHistory = false) => {
    const next = route(path);
    if (busy || authBusy || authPaused || (next.identity && next.identity !== opened && editorDirty && !window.confirm(t("workspace.discard")))) {
      if (fromHistory) window.history.replaceState(null, "", lastPath.current);
      return;
    }
    if (next.identity && next.identity !== opened) { setOpened(next.identity); setEditorDirty(false); }
    if (next.page === "documents") setLibraryTab(next.tab);
    if (fromHistory) {
      if (path !== next.canonical) window.history.replaceState(null, "", next.canonical);
    } else if (lastPath.current !== next.canonical) {
      window.history.pushState(null, "", next.canonical);
      document.documentElement.scrollTop = 0;
    }
    lastPath.current = next.canonical;
    setPage(next.page);
  }, [busy, authBusy, opened, editorDirty, t, authPaused]);
  useEffect(() => {
    window.history.replaceState(null, "", initial.canonical);
  }, [initial]);
  useEffect(() => {
    const pop = () => { setDrawerOpen(false); go(currentPath(), true); };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [go]);
  useEffect(() => {
    setLeaveGuard?.(() => !(fileDirty || editorDirty) || window.confirm(t("workspace.discard")));
    return () => setLeaveGuard?.(() => true);
  }, [fileDirty, editorDirty, setLeaveGuard, t]);
  useEffect(() => {
    if (!busy && !fileDirty && !editorDirty) return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [busy, fileDirty, editorDirty]);
  function navigate(event: MouseEvent<HTMLAnchorElement>, path: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); go(path);
  }
  if (!session.user) return null;
  const locked = busy || authBusy || authPaused;
  return <div className="app-shell">
    <header className="shell-mobilebar">
      <button ref={menu} type="button" tabIndex={drawerOpen ? -1 : 0} className="shell-menu icon-button" aria-expanded={drawerOpen} aria-controls="app-sidebar"
        aria-label={t("shell.menu")} disabled={locked} onClick={() => setDrawerOpen(true)}>
        <Icon name="menu" />
      </button>
      <a tabIndex={drawerOpen ? -1 : 0} className="shell-brand-compact" href="/documents" onClick={event => navigate(event, "/documents")}>
        <span className="app-document-icon" aria-hidden="true" />{t("app.title")}
      </a>
    </header>
    <AppSidebar page={page} tab={libraryTab} opened={opened} name={session.user.display_name}
      usageRevision={usageRevision} locked={locked} drawerOpen={drawerOpen} onClose={closeDrawer}
      onLogout={logout} logoutDisabled={locked}
      connection={connection} onRetry={onRetry} navigate={navigate} />
    <div className="app-content" inert={drawerOpen}>
      <div hidden={page !== "documents"}><Library csrfToken={session.csrf_token} disabled={locked} onBusy={updateBusy} onDirty={setFileDirty} onSaved={saved} onOpen={identity => go(`/editor/${identity}`)} refreshRevision={usageRevision} tab={libraryTab} onTabChange={showResult} /></div>
      {opened && <div hidden={page !== "editor"}><Workspace key={opened} identity={opened} dirty={editorDirty} onDirty={setEditorDirty} operationsPaused={locked} authPaused={authPaused} csrfToken={session.csrf_token} onBack={() => go(libraryPath(libraryTab))} onOpenResource={identity => go(`/editor/${identity}`)} onChanged={saved} onPreviewReady={saved} onBusy={updateBusy} /></div>}
      <div hidden={page !== "profile"}><Profile user={session.user} csrfToken={session.csrf_token} onSession={accept} onBusy={updateBusy} disabled={locked} usageRevision={usageRevision} /></div>
    </div>
  </div>;
}
