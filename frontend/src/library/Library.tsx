import { Icon } from "../Icon";
import { TrashActions } from "./TrashActions";
import { DocumentCover } from "./DocumentCover";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { api, apiErrorMessage } from "../api";
import { formatBytes, formatDate } from "../i18n";
import { useLibrary, type Kind, type LibraryView } from "./useLibrary";
import "./library.css";
import { DownloadSaved } from "./DownloadSaved";
import { ProcessingStatus } from "./ProcessingStatus";
import { DeleteResource } from "./DeleteResource";
import { UseTemplate } from "./UseTemplate";
import { newKey } from "./operationKey";

type SortOrder = "newest" | "oldest" | "titleAsc" | "titleDesc";

export function Library({ csrfToken, disabled, onBusy, onDirty, onSaved, onOpen, refreshRevision = 0, tab: tabProp, onTabChange }: {
  csrfToken: string; disabled: boolean; onBusy: (value: boolean) => void;
  onDirty: (value: boolean) => void; onSaved: () => void;
  onOpen?: (identity: string) => void;
  refreshRevision?: number;
  tab?: LibraryView; onTabChange?: (tab: LibraryView) => void;
}) {
  const { t, i18n } = useTranslation();
  const [internalTab, setInternalTab] = useState<LibraryView>("template");
  const tab = tabProp ?? internalTab;
  function setTab(next: LibraryView) { setInternalTab(next); onTabChange?.(next); }
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const opener = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [sort, setSort] = useState<SortOrder>("newest");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [kind, setKind] = useState<Kind | null>(null);
  const destination = kind ?? (tab === "document" ? "document" : "template");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ kind: Kind; title: string } | null>(null);
  const [revision, setRevision] = useState(0);
  const key = useRef(newKey());
  const input = useRef<HTMLInputElement>(null);
  const lifetime = useRef(new AbortController());
  const data = useLibrary(tab, revision + refreshRevision);
  const blocked = busy || disabled;

  useEffect(() => {
    lifetime.current = new AbortController();
    return () => { lifetime.current.abort(); onBusy(false); };
  }, [onBusy]);
  useEffect(() => { onDirty(file !== null); }, [file, onDirty]);

  useEffect(() => {
    setQuery("");
    setSaved(previous => previous?.kind === tab ? previous : null);
  }, [tab]);
  useEffect(() => {
    if (uploadOpen) input.current!.focus();
  }, [uploadOpen]);

  function closeUpload() {
    setUploadOpen(false);
    opener.current!.focus();
  }

  // Search narrows the loaded cards by title or original filename; sorting
  // orders the visible gallery client-side on top of the API cursor page.
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? data.items.filter(item => item.title.toLowerCase().includes(needle) || item.original_filename.toLowerCase().includes(needle))
    : data.items;
  const items = [...visible];
  if (sort === "newest") items.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  if (sort === "oldest") items.sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  if (sort === "titleAsc") items.sort((a, b) => a.title.localeCompare(b.title, i18n.language));
  if (sort === "titleDesc") items.sort((a, b) => b.title.localeCompare(a.title, i18n.language));

  function changed() { key.current = newKey(); setError(""); setSaved(null); }
  function choose(next: File | null) {
    changed(); setFile(next); setKind(next ? destination : null);
    setTitle(next ? Array.from(next.name.replace(/\.docx$/i, "")).slice(0, 160).join("") : "");
  }
  // The title link stretches over the whole card; modified clicks keep the
  // native new-tab behavior and blocked sessions swallow the activation.
  function openCard(event: MouseEvent<HTMLAnchorElement>, identity: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (blocked || onOpen) event.preventDefault();
    if (!blocked) onOpen?.(identity);
  }
  async function upload(event: FormEvent) {
    event.preventDefault();
    if (blocked) return;
    setError(""); setSaved(null);
    if (!file || !title.trim()) { setError("invalid_request"); return; }
    if (!/\.docx$/i.test(file.name)) { setError("unsupported_document"); return; }
    if (file.size > 10 * 1024 * 1024) { setError("file_too_large"); return; }
    const controller = lifetime.current;
    setBusy(true); onBusy(true);
    try {
      const metadata = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ kind: destination, filename: file.name, title }))));
      const result = await api.POST("/api/documents", {
        params: { header: { "X-Upload-Metadata": metadata, "idempotency-key": key.current } },
        headers: { "X-CSRF-Token": csrfToken, "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
        // OpenAPI describes binary as string; send the original File unchanged.
        body: file as unknown as string, bodySerializer: () => file, signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (result.data) {
        setSaved({ kind: result.data.kind, title: result.data.title }); setTab(result.data.kind);
        setFile(null); setTitle(""); setQuery(""); setKind(null); setUploadOpen(false); key.current = newKey();
        input.current!.value = "";
        setRevision(value => value + 1); onSaved();
      } else {
        const code = result.error.error.code;
        setError(code);
        if (code === "operation_aborted" || code === "operation_conflict" || code === "rate_limited") key.current = newKey();
      }
    } catch {
      if (!controller.signal.aborted) setError("internal_error");
    } finally {
      if (!controller.signal.aborted) { setBusy(false); onBusy(false); }
    }
  }
  const bytes = formatBytes;

  return <section className="library" aria-labelledby="library-title">
    <header className="library-topbar">
      <div className="library-titles">
        <h2 id="library-title">{t(tab === "trash" ? "trash.title" : `library.${tab}TitleHeading`)}</h2>
        <p>{t(tab === "trash" ? "trash.description" : `library.${tab}Description`)}</p>
      </div>
      {tab === "trash" ? <TrashActions csrfToken={csrfToken} disabled={blocked || !data.items.length} onBusy={onBusy} onChanged={() => { setRevision(value => value + 1); onSaved(); }} /> :
        <button ref={opener} type="button" className="primary library-upload-toggle" disabled={blocked}
          aria-expanded={uploadOpen} aria-controls="library-upload"
          onClick={() => setUploadOpen(open => !open)}><Icon name="upload" />{t("library.uploadAction")}</button>}
    </header>
    <form id="library-upload" className="library-upload" hidden={!uploadOpen || tab === "trash"} aria-labelledby="upload-title"
      onKeyDown={event => { if (event.key === "Escape" && !blocked) closeUpload(); }} onSubmit={event => void upload(event)}>
      <header>
        <h3 id="upload-title">{t("library.uploadTitle")}</h3>
        <button type="button" className="icon-button" disabled={blocked} aria-label={t("library.closeUpload")} onClick={closeUpload}><Icon name="close" /></button>
      </header>
      <label className="upload-target">
        <Icon name={file ? "document" : "upload"} />
        <span>{file ? file.name : t("library.drop")}</span>
        <small>{file ? formatBytes(file.size) : t("library.limit")}</small>
        <input ref={input} aria-label={t("library.file")} type="file" accept=".docx" disabled={blocked} onChange={event => choose(event.target.files?.[0] ?? null)} />
      </label>
      <label>{t("library.documentTitle")}<input value={title} maxLength={160} disabled={blocked} onChange={event => { changed(); setTitle(event.target.value); }} /></label>
      <label>{t("library.kind")}<select value={destination} disabled={blocked} onChange={event => { changed(); setKind(event.target.value === "template" ? "template" : "document"); }}>
        <option value="template">{t("library.template")}</option><option value="document">{t("library.document")}</option>
      </select></label>
      {error && <p role="alert">{apiErrorMessage(error)}</p>}
      <footer>
        {file && <button type="button" disabled={blocked} onClick={() => { choose(null); input.current!.value = ""; input.current!.focus(); }}>{t("library.removeFile")}</button>}
        <button type="submit" className="primary" disabled={blocked}>{t(busy ? "library.uploading" : "library.upload")}</button>
      </footer>
    </form>
    {saved?.kind === tab && <div className="library-success">
      <Icon name="check" /><p role="status">{t("library.uploadSaved", { title: saved.title })}</p>
      <button type="button" className="icon-button" aria-label={t("library.dismiss")} onClick={() => setSaved(null)}><Icon name="close" /></button>
    </div>}
    <div className="library-viewbar">
      <div className="library-search">
        <Icon name="search" />
        <input ref={search} type="search" aria-label={t("library.search")} placeholder={t("library.search")} value={query} disabled={blocked}
          onChange={event => setQuery(event.target.value)} />
        {query && <button type="button" className="icon-button" aria-label={t("library.clearSearch")} onClick={() => { setQuery(""); search.current!.focus(); }}><Icon name="close" /></button>}
      </div>
      <button type="button" className="library-refresh icon-button" disabled={blocked} aria-label={t("library.refresh")} title={t("library.refresh")}
        onClick={() => setRevision(value => value + 1)}><Icon name="refresh" /></button>
      <label className="library-sort">
        <Icon name="sort" />
        <select value={sort} aria-label={t("library.sort")} disabled={blocked} onChange={event => setSort(event.target.value as SortOrder)}>
          <option value="newest">{t("library.sortNewest")}</option>
          <option value="oldest">{t("library.sortOldest")}</option>
          <option value="titleAsc">{t("library.sortTitleAsc")}</option>
          <option value="titleDesc">{t("library.sortTitleDesc")}</option>
        </select>
        <Icon name="down" />
      </label>
      <div className="library-layout" role="group" aria-label={t("library.layout")}>
        <button type="button" className="icon-button" aria-label={t("library.grid")} title={t("library.grid")} aria-pressed={layout === "grid"} onClick={() => setLayout("grid")}><Icon name="templates" /></button>
        <button type="button" className="icon-button" aria-label={t("library.list")} title={t("library.list")} aria-pressed={layout === "list"} onClick={() => setLayout("list")}><Icon name="list" /></button>
      </div>
    </div>
    <section id="library-list" aria-label={t(tab === "trash" ? "trash.title" : `library.${tab}TitleHeading`)} aria-busy={data.loading || data.more}>
      {data.loading && <p role="status">{t("library.loading")}</p>}
      {data.error && <p role="alert">{apiErrorMessage(data.error)}</p>}
      {!data.loading && !data.error && ((needle ? items.length === 0 : data.items.length === 0)) &&
        <p className="library-empty" role="status">{t(needle ? "library.searchEmpty" : tab === "trash" ? "trash.emptyState" : tab === "template" ? "library.emptyTemplates" : "library.emptyDocuments")}</p>}
      <div className="library-items" data-layout={layout}>{items.map(item => tab === "trash" ? <article key={item.id} aria-label={item.title} className="library-item trash-item">
        <Icon name="trash" /><h3>{item.title}</h3><p>{t(`library.${item.kind}`)}</p>
        {item.purge_after && <p>{t("trash.deadline", { date: formatDate(new Date(item.purge_after), { dateStyle: "medium", timeStyle: "short" }) })}</p>}
        <p>{bytes(item.size_bytes)}</p>
        {item.deletion_pending && <p role="status">{t("library.deletionPending")}</p>}
        <TrashActions item={item} csrfToken={csrfToken} disabled={blocked} onBusy={onBusy} onChanged={() => { setRevision(value => value + 1); onSaved(); }} />
      </article> : <article key={item.id} aria-label={item.title} className="library-item">
        <DocumentCover key={item.current_version_id} item={item} />
        <div className="library-info">
          <h3>{item.deletion_pending ? item.title : <a className="library-card-open" href={`/editor/${item.id}`} aria-disabled={blocked} onClick={event => openCard(event, item.id)}>{item.title}</a>}</h3>
          <p className="library-filename">{item.original_filename}</p>
          <div className="library-meta">
            <time dateTime={item.updated_at}>{t("library.updated", { date: formatDate(new Date(item.updated_at), { dateStyle: "medium", timeStyle: "short" }) })}</time>
            <span>{bytes(item.size_bytes)}</span>
          </div>
        </div>
        <div className="library-state">
        {item.deletion_pending ? <p role="status">{t("library.deletionPending")}</p> : <><p className="library-saved"><Icon name="check" />{t("library.saved")}</p><ProcessingStatus key={item.current_version_id} item={item} csrfToken={csrfToken} disabled={blocked} /></>}
        </div>
        <div className="library-actions">
          {!item.deletion_pending && item.kind === "template" && <UseTemplate key={item.current_version_id} item={item} csrfToken={csrfToken} disabled={blocked} onBusy={onBusy} onCreated={created => { setTab("document"); setRevision(value => value + 1); onSaved(); onOpen?.(created.id); }} />}
          {!item.deletion_pending && <DownloadSaved item={item} disabled={blocked} />}
          <DeleteResource item={item} csrfToken={csrfToken} disabled={blocked} onBusy={onBusy} onChanged={() => { setSaved(null); setRevision(value => value + 1); onSaved(); }} />
        </div>
      </article>)}</div>
      {data.next && <button type="button" disabled={data.more || blocked} onClick={() => void data.loadMore()}>{t(data.more ? "library.loading" : "library.more")}</button>}
    </section>
  </section>;
}
