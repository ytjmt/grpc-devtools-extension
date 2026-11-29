import { useRef, useState } from "react";
import type { SchemaSource } from "../core/storage";
import { t } from "../i18n";
import type { SchemaEntry, useSchemas } from "./useSchemas";

export function SchemasView({ schemas }: { schemas: ReturnType<typeof useSchemas> }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<SchemaSource>(undefined);
  const [url, setUrl] = useState("");
  const [dragging, setDragging] = useState(false);

  return (
    <div className="schemas">
      <div
        className={`dropzone ${dragging ? "dragging" : ""}`}
        onDragOver={(e) => (e.preventDefault(), setDragging(true))}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          // Schema actions never reject; failures show up in schemas.error.
          void schemas.addFiles([...e.dataTransfer.files]);
        }}
      >
        <p>
          {t("schemas.drop")} <button onClick={() => fileInput.current?.click()}>{t("schemas.chooseFile")}</button>
        </p>
        <pre>
          {`buf build -o descriptor.binpb
# ${t("schemas.or")}
protoc -I proto --include_imports --descriptor_set_out=descriptor.binpb proto/**/*.proto`}
        </pre>
        <input
          ref={fileInput}
          data-testid="schema-file-input"
          type="file"
          multiple
          hidden
          onChange={(e) => {
            void schemas.addFiles([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>

      <form
        className="url-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (url.trim()) void schemas.addUrl(url.trim()).then((ok) => ok && setUrl(""));
        }}
      >
        <input
          type="url"
          placeholder={t("schemas.urlPlaceholder")}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button type="submit">{t("schemas.addUrl")}</button>
        <span className="hint">{t("schemas.urlHint")}</span>
      </form>

      {schemas.error && (
        <div className="error" role="alert">
          {schemas.error}{" "}
          <button aria-label={t("schemas.dismissError")} title={t("schemas.dismissError")} onClick={schemas.clearError}>
            ✕
          </button>
        </div>
      )}

      <input
        ref={replaceInput}
        type="file"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && replaceTarget.current) void schemas.replaceFile(replaceTarget.current, f);
          e.target.value = "";
        }}
      />

      {schemas.entries.length === 0 ? (
        <div className="empty">{t("schemas.empty")}</div>
      ) : (
        schemas.entries.map((entry) => (
          <SchemaCard
            key={entry.source.id}
            entry={entry}
            others={schemas.entries.filter((e) => e !== entry && e.source.enabled)}
            schemas={schemas}
            onReplace={() => {
              replaceTarget.current = entry.source;
              replaceInput.current?.click();
            }}
          />
        ))
      )}
    </div>
  );
}

function SchemaCard({
  entry: { source, loaded, error },
  others,
  schemas,
  onReplace,
}: {
  entry: SchemaEntry;
  others: SchemaEntry[];
  schemas: ReturnType<typeof useSchemas>;
  onReplace: () => void;
}) {
  // Services shared with another enabled schema.
  const duplicates =
    source.enabled && loaded
      ? others.flatMap((o) => {
          const shared = loaded.services.filter((svc) => o.loaded?.services.includes(svc));
          return shared.length ? [{ name: o.source.name, shared }] : [];
        })
      : [];

  return (
    <div className={`schema ${source.enabled ? "" : "disabled"}`}>
      <div className="schema-header">
        <input
          type="checkbox"
          aria-label={t("schemas.enable", { name: source.name })}
          checked={source.enabled}
          onChange={() => schemas.toggle(source)}
        />
        <strong>{source.name}</strong>
        <span className="badge">{source.kind}</span>
        <span className="muted">
          {t("schemas.updated", { date: new Date(source.updatedAt).toLocaleString("en-US") })}
        </span>
        <span className="spacer" />
        {source.kind === "url" ? (
          <button onClick={() => schemas.refresh(source)}>{t("schemas.refresh")}</button>
        ) : (
          <button onClick={onReplace}>{t("schemas.replace")}</button>
        )}
        <button onClick={() => schemas.remove(source)}>{t("schemas.delete")}</button>
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {loaded && (
        <ul className="services">
          {loaded.services.map((svc) => (
            <li key={svc}>{svc}</li>
          ))}
          {loaded.services.length === 0 && <li className="muted">{t("schemas.noServices")}</li>}
        </ul>
      )}
      {loaded && loaded.skipped.length > 0 && (
        <div className="warning" role="note">
          {t("schemas.skipped", { files: loaded.skipped.join(", ") })}
        </div>
      )}
      {duplicates.map((d) => (
        <div key={d.name} className="warning" role="note">
          {t("schemas.duplicateServices", { schemas: d.name, services: d.shared.join(", ") })}
        </div>
      ))}
    </div>
  );
}
