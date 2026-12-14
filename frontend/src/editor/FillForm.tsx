import { Icon } from "../Icon";
import { textFormats, type TextFormat } from "./formatting";
import { useTranslation } from "react-i18next";
import type { FieldSummary } from "./adapter";
import { FieldInput } from "./FieldInput";
import "./fill.css";

/** The filling-focused form: the working fields in document order. */
export function FillForm({ fields, active, update, focus, remove, readOnly, undo, redo, canUndo, canRedo, format }: {
  format: (format: TextFormat, key: string) => void;
  fields: FieldSummary[]; active: string;
  update: (key: string, value: string) => void;
  focus: (id: string) => void; remove: (id: string) => void;
  readOnly: boolean; undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean;
}) {
  const { t, i18n } = useTranslation();
  const numbers = new Intl.NumberFormat(i18n.resolvedLanguage);
  return <div className="fill-form" aria-label={t("workspace.fillTitle")} onKeyDown={event => {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing
      || !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) return;
    const inputs = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"));
    const next = inputs[inputs.indexOf(event.target) + (event.shiftKey ? -1 : 1)];
    // Leave the first/last boundary native so this shortcut never traps focus.
    if (next) { event.preventDefault(); next.focus(); }
  }}>
    <div className="fill-tools">
      <h3>{t("workspace.fillTitle")}</h3>
      <button type="button" className="icon-button" disabled={readOnly || !canUndo} onClick={undo}
        title={t("editor.undo")} aria-label={t("editor.undo")}><Icon name="undo" /></button>
      <button type="button" className="icon-button" disabled={readOnly || !canRedo} onClick={redo}
        title={t("editor.redo")} aria-label={t("editor.redo")}><Icon name="redo" /></button>
    </div>
    {!fields.length ? <p>{t("editor.fillEmpty")}</p> : fields.map((field, number) =>
      <article key={field.id} className="fill-entry" data-active={active === field.id}
        aria-current={active === field.id ? true : undefined}
        aria-label={t("editor.occurrence", { number: numbers.format(number + 1), label: field.label })}>
        <div className="fill-entry-header">
          <h4>{field.label}</h4>
          <span className="field-type">{t(`review.${field.type}`)}</span>
        </div>
        <div className="fill-format-tools" role="group" aria-label={t("editor.formatField", { label: field.label })}>
          {textFormats.map(style => <button key={style} type="button" disabled={readOnly || !field.value}
            className="icon-button" title={t(`editor.${style}`)} aria-label={t(`editor.${style}`)} onClick={() => format(style, field.key)}><Icon name={style} /></button>)}
        </div>
        <FieldInput field={field} readOnly={readOnly} update={update} />
        {fields.some(other => other.key === field.key && other.value !== field.value)
          && <p role="status" className="field-conflict">{t("editor.inconsistent")}</p>}
        <div className="fill-entry-actions">
          <button type="button" className="icon-button" title={t("editor.focus", { label: field.label })} aria-label={t("editor.focus", { label: field.label })}
            onClick={() => focus(field.id)}><Icon name="target" /></button>
          <button type="button" disabled={readOnly} className="icon-button" title={t("editor.remove", { label: field.label })} aria-label={t("editor.remove", { label: field.label })}
            onClick={() => remove(field.id)}><Icon name="trash" /></button>
        </div>
      </article>)}
  </div>;
}
