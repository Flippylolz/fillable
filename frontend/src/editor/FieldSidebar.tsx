import { Icon } from "../Icon";
import { useTranslation } from "react-i18next";
import type { FieldSummary } from "./adapter";
import { FieldInput } from "./FieldInput";
import "./sidebar.css";

export function FieldSidebar({ fields, active, update, focus, remove, readOnly = false }: {
  readOnly?: boolean;
  fields: FieldSummary[]; active: string;
  update: (key: string, value: string) => void;
  focus: (id: string) => void; remove: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const numbers = new Intl.NumberFormat(i18n.resolvedLanguage);
  const index = fields.findIndex(field => field.id === active);
  return <section className="field-sidebar" aria-label={t("editor.values")}>
    <h3>{t("editor.values")}</h3>
    {!fields.length ? <p>{t("editor.noFields")}</p> : <>
      <div className="field-navigation" role="group" aria-label={t("editor.navigation")}>
        <p role="status">{index < 0 ? t("editor.chooseLocation") : t("editor.position", { current: numbers.format(index + 1), total: numbers.format(fields.length) })}</p>
        <button type="button" disabled={index === 0} onClick={() => focus(fields[index < 0 ? fields.length - 1 : index - 1].id)} title={t("editor.previousField")} aria-label={t("editor.previousField")}><Icon name="back" /></button>
        <button type="button" disabled={index === fields.length - 1} onClick={() => focus(fields[index + 1].id)} title={t("editor.nextField")} aria-label={t("editor.nextField")}><Icon name="next" /></button>
      </div>
      {fields.map((field, number) => {
        return <article key={field.id} className="field-value-card" data-active={active === field.id}
          aria-current={active === field.id ? true : undefined}
          aria-label={t("editor.occurrence", { number: numbers.format(number + 1), label: field.label })}>
          <div className="field-card-header">
            <span className="field-type">{t(`review.${field.type}`)}</span>
            {active === field.id && <span className="field-active">{t("editor.activeField")}</span>}
          </div>
          <label>{field.label}<FieldInput field={field} readOnly={readOnly} update={update} /></label>
          <div className="field-actions">
            <button type="button" className="icon-button" title={t("editor.focus", { label: field.label })} aria-label={t("editor.focus", { label: field.label })}
            onClick={() => focus(field.id)}><Icon name="target" /></button>
            <button type="button" disabled={readOnly} className="icon-button" title={t("editor.remove", { label: field.label })} aria-label={t("editor.remove", { label: field.label })}
            onClick={() => remove(field.id)}><Icon name="trash" /></button>
          </div>
          {fields.some(other => other.key === field.key && other.value !== field.value) && <p role="status" className="field-conflict">{t("editor.inconsistent")}</p>}
        </article>;
      })}
    </>}
  </section>;
}
