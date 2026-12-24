import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Named } from "./data";
export function Units({ text }: { text: string }) {
  return (
    <>
      {text.split(/(кг|повт\.)/).map((s, i) =>
        i % 2 ? (
          <span className="unit" key={i}>
            {s}
          </span>
        ) : (
          s
        ),
      )}
    </>
  );
}
export function Field({
  label,
  value,
  set,
  mode = "text",
  multi = false,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  mode?: "text" | "numeric" | "decimal";
  multi?: boolean;
}) {
  return (
    <label className="field">
      {multi ? (
        <textarea
          rows={2}
          value={value}
          placeholder=" "
          onChange={(e) => set(e.target.value)}
        />
      ) : (
        <input
          inputMode={mode}
          placeholder=" "
          value={value}
          onChange={(e) =>
            set(
              mode === "decimal"
                ? e.target.value.replaceAll(",", ".")
                : e.target.value,
            )
          }
        />
      )}
      <span>{label}</span>
    </label>
  );
}
export function Modal({
  title,
  children,
  close,
  save,
  action = "Сохранить",
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  save: () => void;
  action?: string;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="title">{title}</div>
        <div className="fields">{children}</div>
        <div className="actions row">
          <button className="plain" onClick={close}>
            Отмена
          </button>
          <button disabled={disabled} onClick={save}>
            {action}
          </button>
        </div>
      </div>
    </dialog>
  );
}
export function Menu({
  items,
  current,
  choose,
  edit,
}: {
  items: Named[];
  current?: Named;
  choose: (n: number) => void;
  edit?: () => void;
}) {
  const [open, toggle] = useState(false);
  return (
    <div
      className="menu"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <button
        disabled={!items.length}
        aria-expanded={open}
        className={edit ? "plain muted medium" : "outline square row full"}
        onClick={() => toggle(!open)}
      >
        {edit ? (
          "Программы  ▾"
        ) : (
          <>
            <span className="grow">{current?.name ?? "Нет упражнений"}</span>▼
          </>
        )}
      </button>
      {open && (
        <>
          <div className="shade" onClick={() => toggle(false)} />
          <div className="dropdown">
            {items.map((e) => (
              <button
                key={e.id}
                className={"plain " + (current === e ? "" : "muted")}
                onClick={() => {
                  toggle(false);
                  choose(e.id);
                }}
              >
                {e.name}
              </button>
            ))}
            {edit && (
              <>
                <hr />
                <button
                  className="plain"
                  onClick={() => {
                    toggle(false);
                    edit();
                  }}
                >
                  Изменить программу
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
export const tabs = ["Тренировка", "Прогресс", "История", "База"];
export function Icon({ i }: { i: number }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {i === 3 ? (
        [3, 14].flatMap((x) =>
          [3, 14].map((y) => (
            <rect key={x + "/" + y} x={x} y={y} width="7" height="7" rx="1.5" />
          )),
        )
      ) : (
        <path
          d={
            [
              "M2 12H22M6 5V19M18 5V19M3 8V16M21 8V16",
              "M3 18L10 11L14 15L21 6H15M21 6V12",
              "M12 7V12L16 14",
              "",
              "M3,21 L4,16 L16.8,3.2 Q18.2,1.8 19.6,3.2 L20.8,4.4 Q22.2,5.8 20.8,7.2 L8,20 Z M14.5,5.5 L18.5,9.5 M4,16 L8,20",
            ][i]
          }
        />
      )}
      {i === 2 && <circle cx="12" cy="12" r="9" />}
    </svg>
  );
}
