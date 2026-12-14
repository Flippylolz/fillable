import { Icon } from "../Icon";
import { textFormats } from "./formatting";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { components } from "../../generated/api";
import { mountEditor, type EditorAdapter, type EditorPresentation, type EditorSnapshot, type FieldSummary } from "./adapter";
import { PAGE_BREAK_CLASS, paginatePreview } from "./pagination";
import { ReviewPanel } from "./ReviewPanel";
import { FieldSidebar } from "./FieldSidebar";
import { FillForm } from "./FillForm";
import { FIELD_LABEL_LIMIT, FIELD_RECORD_LIMIT } from "./fieldProperties";
import "prosemirror-view/style/prosemirror.css";
import "./editor.css";
import { FIT_WIDTH, useFitWidth, useSourceLayout, type SourcePresentation } from "./SourceLayout";

/** The rendered canvas plus its scoped presentation rules, for print-only output. */
export type PrintSource = { node: HTMLElement; rules: string; scope: string };

export function DocumentEditor({
  initialDocument,
  sourcePresentation,
  mode = "document",
  onModeChange,
  onDocumentChange,
  onSnapshot,
  onReader,
  onFieldsReader,
  onPrintReader,
  reviewSaved = false,
  onFieldValidityChange,
  onCompositionChange,
  discoverySnapshot,
  sourceVersion,
  onReopen,
  canEdit,
  readOnly = false,
  zoom = 1,
  highlight = true,
}: {
  initialDocument: object;
  sourcePresentation?: SourcePresentation;
  mode?: "document" | "fill";
  onModeChange?: (mode: "document" | "fill") => void;
  onDocumentChange?: (document: object) => void;
  onSnapshot?: (snapshot: EditorSnapshot) => void;
  onReader?: (read: (() => EditorSnapshot) | null) => void;
  onFieldsReader?: (read: (() => FieldSummary[]) | null) => void;
  onPrintReader?: (read: (() => PrintSource | null) | null) => void;
  reviewSaved?: boolean;
  onFieldValidityChange?: (valid: boolean) => void;
  onCompositionChange?: (composing: boolean) => void;
  discoverySnapshot?: components["schemas"]["FieldSnapshot"] | null;
  sourceVersion?: string;
  onReopen?: () => void;
  canEdit?: () => boolean;
  readOnly?: boolean;
  zoom?: number;
  highlight?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const layout = useSourceLayout(sourcePresentation);
  const host = useRef<HTMLDivElement>(null);
  useFitWidth(host, zoom === FIT_WIDTH && !!sourcePresentation?.section);
  const view = useRef<EditorAdapter | null>(null);
  const initial = useRef(initialDocument);
  const access = useRef({ canEdit, readOnly }); access.current = { canEdit, readOnly };
  const change = useRef(onDocumentChange);
  change.current = onDocumentChange;
  const snapshots = useRef({ onSnapshot, onReader, onFieldsReader, onPrintReader }); snapshots.current = { onSnapshot, onReader, onFieldsReader, onPrintReader };
  const fields = useRef<FieldSummary[]>([]);
  const layoutRef = useRef(layout); layoutRef.current = layout;
  const validity = useRef(onFieldValidityChange);
  validity.current = onFieldValidityChange;
  const composition = useRef(onCompositionChange);
  composition.current = onCompositionChange;
  const [presentation, setPresentation] = useState<EditorPresentation>({ fields: [], active: "", review: null, unsupported: false, fieldValuesValid: true, composing: false, glyphCheckbox: false, canUndo: false, canRedo: false, suggestLabel: "" });
  const { fields: occurrences, active, review, unsupported, glyphCheckbox, canUndo, canRedo } = presentation;
  const [date, setDate] = useState("");
  const [specialOpen, setSpecialOpen] = useState(false);
  const specialId = useId();
  const [dateIssue, setDateIssue] = useState<ReturnType<EditorAdapter["fillDate"]>>(null);
  const dateHelp = useId();
  const [checkboxIssue, setCheckboxIssue] = useState<ReturnType<EditorAdapter["toggleGlyph"]>>(null);
  const checkboxHelp = useId();
  const [label, setLabel] = useState("");
  const labelRef = useRef("");
  labelRef.current = label;
  const previousSuggestion = useRef("");
  // Prefill the naming input from the preceding label text without clobbering edits.
  useEffect(() => {
    const next = presentation.suggestLabel;
    if (next === previousSuggestion.current) return;
    const previous = previousSuggestion.current;
    previousSuggestion.current = next;
    if (next && (labelRef.current === "" || labelRef.current === previous)) setLabel(next);
  }, [presentation.suggestLabel]);
  const [creationIssue, setCreationIssue] = useState<ReturnType<EditorAdapter["createField"]>>(null);
  const creationErrorId = useId();
  const [reviewStale, setReviewStale] = useState(false);
  const previewHost = useRef<HTMLDivElement | null>(null);
  const [previewTick, setPreviewTick] = useState(0);
  useEffect(() => {
    const editor = mountEditor(host.current!, initial.current, {
      presentation: sourcePresentation,
      canEdit: () => !access.current.readOnly && access.current.canEdit?.() !== false,
      onChange: snapshot => { change.current?.(snapshot.document); snapshots.current.onSnapshot?.(snapshot); },
      onUpdate: presentation => {
        fields.current = presentation.fields; setPresentation(presentation);
        validity.current?.(presentation.fieldValuesValid); composition.current?.(presentation.composing);
      },
    });
    view.current = editor;
    snapshots.current.onReader?.(editor.exportSnapshot);
    snapshots.current.onFieldsReader?.(() => fields.current);
    snapshots.current.onPrintReader?.(() => {
      const node = host.current?.querySelector<HTMLElement>(".ProseMirror");
      return node ? { node, rules: layoutRef.current.rules, scope: layoutRef.current.scope } : null;
    });
    return () => { snapshots.current.onReader?.(null); snapshots.current.onFieldsReader?.(null); snapshots.current.onPrintReader?.(null); editor.destroy(); view.current = null; };
  }, []);
  useEffect(() => { view.current!.refreshAccess(); }, [readOnly, canEdit]);
  useEffect(() => {
    view.current!.setDocumentLabel(t("editor.document"));
    view.current!.setPageBreakLabel(page => t("editor.pageBreak", { page }));
    view.current!.setShapeCheckboxLabel(t("editor.shapeCheckbox"));
  }, [t]);
  useEffect(() => {
    if (discoverySnapshot && sourceVersion) setReviewStale(!view.current!.attachDiscovery(discoverySnapshot, sourceVersion, reviewSaved));
  }, [discoverySnapshot, sourceVersion, reviewSaved]);
  // The fill mode's preview follows the live document with a bounded refresh.
  useEffect(() => {
    if (mode !== "fill") return;
    const timer = setTimeout(() => setPreviewTick(value => value + 1), 700);
    return () => clearTimeout(timer);
  }, [mode, presentation]);
  useEffect(() => {
    if (mode !== "fill" || !previewHost.current) return;
    const canvas = host.current?.querySelector(".ProseMirror");
    if (!canvas) return;
    const clone = canvas.cloneNode(true) as HTMLElement;
    clone.querySelectorAll(`.${PAGE_BREAK_CLASS}`).forEach(marker => marker.remove());
    clone.setAttribute("contenteditable", "false");
    clone.removeAttribute("role");
    clone.removeAttribute("aria-label");
    const preview = previewHost.current;
    preview.replaceChildren(clone);
    const viewport = preview.parentElement!;
    const fit = () => {
      // Measure in source pixels, independent of the workspace zoom. Without
      // retained page geometry, use an A4-width canvas rather than reflowing
      // the document to the narrow preview column.
      preview.style.zoom = "1";
      preview.style.width = "794px";
      const page = clone.querySelector<HTMLElement>('section[data-part="word/document.xml"]');
      const width = page?.offsetWidth || 794;
      preview.style.width = `${width}px`;
      paginatePreview(clone, page => t("editor.pageBreak", { page }));
      preview.style.zoom = String(Math.min(1, (viewport.clientWidth || width) / Math.max(width, preview.scrollWidth)));
    };
    fit();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(viewport);
    window.addEventListener("resize", fit);
    return () => { observer?.disconnect(); window.removeEventListener("resize", fit); };
  }, [previewTick, mode, t]);
  // Returning from the hidden canvas recomputes the visual page breaks.
  useEffect(() => {
    if (mode !== "fill") view.current!.setPageBreakLabel(page => t("editor.pageBreak", { page }));
  }, [mode, t]);

  return (
    <div className="document-workbench" data-highlight-fields={highlight} data-mode={mode} style={{ "--document-zoom": zoom || 1 } as CSSProperties}>
      {mode === "fill" && <div className="fill-layout">
        <style>{layout.rules}</style>
        {reviewStale && <div role="alert" className="fill-review-stale"><p>{t("review.stale")}</p>{onReopen && <button type="button" onClick={onReopen}>{t("review.reopen")}</button>}</div>}
        <FillForm format={(format, key) => view.current!.format(format, key)} fields={occurrences} active={active} readOnly={readOnly}
          update={(key, value) => { view.current!.updateField(key, value); }}
          focus={id => { onModeChange?.("document"); view.current!.focusField(id); }} remove={id => { view.current!.removeField(id); }}
          undo={() => view.current!.undo()} redo={() => view.current!.redo()} canUndo={canUndo} canRedo={canRedo} />
        <div className="fill-preview" data-layout={layout.scope} aria-hidden="true">
          <div className="fill-preview-viewport" inert><div className="fill-preview-content document-canvas" ref={previewHost} /></div>
        </div>
      </div>}
      <div className="document-tools">
        <div className="document-actions">
          <button type="button" className="icon-button" title={t("editor.undo")} aria-label={t("editor.undo")} disabled={readOnly || !canUndo}
            onClick={() => view.current!.undo()}><Icon name="undo" /></button>
          <button type="button" className="icon-button" title={t("editor.redo")} aria-label={t("editor.redo")} disabled={readOnly || !canRedo}
            onClick={() => view.current!.redo()}><Icon name="redo" /></button>
        </div>
        <div className="document-format" role="group" aria-label={t("editor.formatSelection")}>
          {textFormats.map(format => <button key={format} type="button" className="icon-button" disabled={readOnly}
            title={t(`editor.${format}`)} aria-label={t(`editor.${format}`)}
            onMouseDown={event => event.preventDefault()}
            onClick={() => view.current!.format(format)}><Icon name={format} /></button>)}
        </div>
        <div className="document-create">
          <input
            aria-label={t("editor.fieldLabel")} placeholder={t("editor.fieldLabel")}
            aria-invalid={creationIssue === "invalid_label" || undefined}
            aria-describedby={creationIssue === "invalid_label" ? creationErrorId : undefined}
            disabled={readOnly}
            value={label}
            onFocus={() => view.current!.retainSelection(true)}
            onChange={(event) => setLabel(event.target.value)}
          />
          <button type="button" disabled={readOnly} title={t("editor.createField")} aria-label={t("editor.createField")}
            onMouseDown={event => event.preventDefault()}
            onClick={() => setCreationIssue(view.current!.createField(label))}>
            {t("editor.addField")}
          </button>
        </div>
        <button type="button" className="document-special-toggle" aria-expanded={specialOpen}
          aria-controls={specialId} onClick={() => setSpecialOpen(open => !open)}>
          <Icon name="checkbox" />{t("editor.special")}<Icon name="down" />
        </button>
        <details className="document-help">
          <summary aria-label={t("editor.help")} title={t("editor.help")}><Icon name="help" /></summary>
          <p>{t("editor.fieldHelp")}</p>
        </details>
        <div className="document-special" id={specialId} hidden={!specialOpen}>
          <div>
            <input type="date" value={date} disabled={readOnly} aria-describedby={dateHelp}
              aria-label={t("editor.boxedDate")} title={t("editor.boxedDate")}
              onChange={event => { setDate(event.target.value); setDateIssue(null); }} />
            <button type="button" disabled={readOnly || !date}
              onClick={() => setDateIssue(view.current!.fillDate(date))}>{t("editor.fillDateBoxes")}</button>
            <p id={dateHelp}>{t("editor.dateBoxesHelp")}</p>
            {dateIssue && <p role="alert">{t(`editor.dateBoxes.${dateIssue}`)}</p>}
          </div>
          <div>
            <button type="button" disabled={readOnly || !glyphCheckbox} aria-describedby={checkboxHelp}
              onClick={() => setCheckboxIssue(view.current!.toggleGlyph())}><Icon name="checkbox" />{t("editor.toggleCheckbox")}</button>
            <p id={checkboxHelp}>{t("editor.checkboxHelp")}</p>
            {checkboxIssue && <p role="alert">{t(`editor.checkbox.${checkboxIssue}`)}</p>}
          </div>
        </div>
        {creationIssue && <p role="alert" id={creationErrorId}>{t(`editor.creation.${creationIssue}`, { labelLimit: new Intl.NumberFormat(i18n.resolvedLanguage).format(FIELD_LABEL_LIMIT), fieldLimit: new Intl.NumberFormat(i18n.resolvedLanguage).format(FIELD_RECORD_LIMIT) })}</p>}
        {unsupported && <p className="document-warning">{t("editor.unsupported")}</p>}
      </div>
      <style>{layout.rules}</style>
      <div ref={host} className="document-canvas" data-layout={layout.scope} />
      <aside aria-label={t("editor.fields")}>
        {reviewStale && <div role="alert"><p>{t("review.stale")}</p>{onReopen && <button type="button" onClick={onReopen}>{t("review.reopen")}</button>}</div>}
        {review && <details className="review-section"><summary>{t("review.title")}</summary>
          <ReviewPanel readOnly={readOnly} review={review} occurrences={occurrences} act={(id, action, options) => view.current!.review(id, action, options)} />
        </details>}
        <FieldSidebar readOnly={readOnly} fields={occurrences} active={active}
          update={(key, value) => { view.current!.updateField(key, value); }}
          focus={id => { view.current!.focusField(id); }} remove={id => { view.current!.removeField(id); }} />
      </aside>
    </div>
  );
}
