import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "../api";
import { Icon } from "../Icon";
import { formatBytes } from "../i18n";
import type { LibraryView } from "../library/useLibrary";
import { useStorageUsage } from "./useStorageUsage";
import "./shell.css";

export type Page = "documents" | "editor" | "profile";

export function libraryPath(tab: LibraryView) {
  return tab === "template" ? "/documents" : `/documents?view=${tab}`;
}

export function AppSidebar({ page, tab, opened, name, usageRevision, locked,
  drawerOpen, onClose, onLogout, logoutDisabled, connection, onRetry, navigate }: {
  page: Page; tab: LibraryView; opened: string | null; name: string; usageRevision: number;
  locked: boolean; drawerOpen: boolean; onClose: () => void;
  onLogout: () => void; logoutDisabled: boolean;
  connection: "loading" | "ok" | "error"; onRetry: () => void;
  navigate: (event: MouseEvent<HTMLAnchorElement>, path: string) => void;
}) {
  const { t } = useTranslation();
  const { usage, error } = useStorageUsage(usageRevision);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const [compact, setCompact] = useState({ library: false, editor: true });
  const area = page === "editor" ? "editor" : "library";
  // Keep the warning and recovery actions in view even in a compact workspace.
  const warning = connection === "error" || !!error || usage?.over_limit;
  const collapsed = compact[area] && !warning;
  const toggleLabel = t(collapsed ? "shell.expand" : "shell.collapse");
  useEffect(() => {
    if (!drawerOpen) return;
    firstLink.current!.focus();
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    const resize = () => { if (window.innerWidth > 768) onClose(); };
    window.addEventListener("keydown", key);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", resize);
    };
  }, [drawerOpen, onClose]);

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (drawerOpen) onClose();
    navigate(event, event.currentTarget.getAttribute("href")!);
  }
  const linkProps = { "aria-disabled": locked || undefined, onClick: follow };
  return <>
    <div className="shell-scrim" hidden={!drawerOpen} onClick={onClose} aria-hidden="true" />
    <aside id="app-sidebar" className={drawerOpen ? "app-sidebar app-sidebar-open" : "app-sidebar"} data-compact={collapsed}>
      <div className="shell-heading">
        <a ref={firstLink} className="shell-brand" href="/documents" aria-label={t("navigation.home")} onClick={follow}>
          <span className="app-document-icon" aria-hidden="true" />
          <h1 className="shell-brand-name">{t("app.title")}</h1>
        </a>
        <button type="button" className="shell-collapse icon-button" disabled={warning} title={toggleLabel} aria-label={toggleLabel}
          aria-expanded={!collapsed} onClick={() => setCompact({ ...compact, [area]: !collapsed })}><Icon name="panel" /></button>
        <button type="button" className="shell-close icon-button" aria-label={t("shell.close")} onClick={onClose}><Icon name="close" /></button>
      </div>
      <nav className="shell-nav" aria-label={t("navigation.label")}>
        <p className="shell-section">{t("shell.library")}</p>
        <a href={libraryPath("template")} {...linkProps} aria-current={page === "documents" && tab === "template" ? "page" : undefined} title={t("navigation.templates")}>
          <Icon name="templates" /><span>{t("navigation.templates")}</span>
        </a>
        <a href={libraryPath("document")} {...linkProps} aria-current={page === "documents" && tab === "document" ? "page" : undefined} title={t("navigation.documents")}>
          <Icon name="document" /><span>{t("navigation.documents")}</span>
        </a>
        <a href={libraryPath("trash")} {...linkProps} aria-current={page === "documents" && tab === "trash" ? "page" : undefined} title={t("trash.title")}>
          <Icon name="trash" /><span>{t("trash.title")}</span>
        </a>
        {opened && <a href={`/editor/${opened}`} {...linkProps} aria-current={page === "editor" ? "page" : undefined} title={t("workspace.title")}>
          <Icon name="edit" /><span>{t("workspace.title")}</span>
        </a>}
        <a href="/profile" {...linkProps} aria-current={page === "profile" ? "page" : undefined} title={t("profile.title")}>
          <Icon name="user" /><span>{t("profile.title")}</span>
        </a>
      </nav>
      <section className="shell-storage" aria-label={t("profile.storage")}>
        <p className="shell-storage-title"><Icon name="storage" />{t("profile.storage")}</p>
        {usage ? <>
          <meter aria-label={t("profile.storage")} min={0} max={Math.max(1, usage.limit_bytes)} value={Math.min(usage.used_bytes + usage.reserved_bytes, usage.limit_bytes)} />
          <p>{t("library.usage", { used: formatBytes(usage.used_bytes), limit: formatBytes(usage.limit_bytes) })}</p>
          <p>{t("library.available", { available: formatBytes(usage.available_bytes), reserved: formatBytes(usage.reserved_bytes) })}</p>
          {usage.over_limit && <p role="status">{t("profile.overLimit")}</p>}
        </> : <p role={error ? "alert" : "status"}>{error ? apiErrorMessage(error) : t("profile.usageLoading")}</p>}
      </section>
      <footer className="shell-footer">
        <div className="shell-account">
          <span className="shell-avatar" aria-hidden="true">{Array.from(name)[0]}</span>
          <p className="shell-session">{t("auth.signedIn", { name })}</p>
          <button type="button" className="icon-button" disabled={logoutDisabled} title={t("auth.logout")} aria-label={t("auth.logout")} onClick={onLogout}><Icon name="logout" /></button>
        </div>
        <p className={`app-connection app-connection-${connection}`} role="status">{t(`health.${connection}`)}</p>
        {connection === "error" && <button type="button" onClick={onRetry}>{t("health.retry")}</button>}
      </footer>
    </aside>
  </>;
}
