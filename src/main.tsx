import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  finish,
  key,
  members,
  parse,
  seed,
  type Change,
  type DB,
} from "./data";
import { Field, Icon, Menu, tabs } from "./ui";
import { Timer, Workout } from "./Workout";
import { Catalog, ProgramEditor } from "./Catalog";
import { History, Progress } from "./Stats";
import "./styles.css";

function App({ initial }: { initial: DB }) {
  const [db, set] = useState(initial),
    [tab, setTab] = useState(0),
    [programs, setPrograms] = useState(false),
    [edit, setEdit] = useState<number | null>(null),
    [message, setMessage] = useState("");
  const train = useRef<HTMLElement>(null),
    timeout = useRef<number>(0);
  const reset = () => train.current?.scrollTo(0, 0);
  function notify(text: string) {
    setMessage(text);
    clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setMessage(""), 3000);
  }
  const change: Change = (edit, message = "Сохранено") => {
    try {
      const next = structuredClone(db);
      edit(next);
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      if (message) notify(message);
      return true;
    } catch {
      notify("Не удалось изменить данные. Повторите попытку.");
      return false;
    }
  };
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === key && e.newValue) {
        set(parse(e.newValue));
        setEdit(null);
      }
    };
    const back = () => setTab(0);
    window.addEventListener("storage", sync);
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("popstate", back);
    };
  }, []);
  const day = db.templates.find((t) => t.id === db.selected) ?? db.templates[0];
  const list = day ? members(db, day.id) : [],
    prefix = day?.id + "/";
  const drafts = list.map((e) => db.drafts[prefix + e.id]);
  const pending = drafts.some((d) => d?.editing);
  return (
    <>
      {tab === 0 && day && (
        <header>
          <div className="row">
            <Menu
              items={db.templates}
              current={day}
              choose={(id) => {
                change((d) => {
                  d.selected = id;
                }, "");
                reset();
              }}
              edit={() => setEdit(day.id)}
            />
            <button
              className="square"
              disabled={pending || !drafts.some((d) => d?.done.length)}
              onClick={() => {
                if (change((d) => finish(d, day))) reset();
              }}
            >
              Завершить
            </button>
          </div>
          <h1>{day.name}</h1>
          {pending && <small>Подтвердите подход или отмените изменения</small>}
          {!!db.until && (
            <Timer
              until={db.until}
              stop={() =>
                change((d) => {
                  d.until = 0;
                }, "")
              }
            />
          )}
        </header>
      )}
      <main ref={train} hidden={tab !== 0}>
        {!day ? (
          <>
            <h1>Тренировка</h1>
            <section>
              <h2>Программ пока нет</h2>
              <div className="muted">
                Дайте дню название и добавьте свои упражнения.
              </div>
              <button onClick={() => setEdit(0)}>
                Создать первую программу
              </button>
            </section>
          </>
        ) : !list.length ? (
          <section>
            <strong>В программе пока нет упражнений</strong>
            <button className="start" onClick={() => setEdit(day.id)}>
              Добавить упражнения
            </button>
          </section>
        ) : (
          <>
            {list.map((e) => {
              const k = prefix + e.id;
              return (
                <Workout
                  key={k}
                  db={db}
                  e={e}
                  k={k}
                  update={(draft, start) =>
                    change((d) => {
                      if (!draft.done.length && !draft.editing)
                        delete d.drafts[k];
                      else d.drafts[k] = draft;
                      if (start && d.rest) d.until = Date.now() + d.rest * 1000;
                    }, "")
                  }
                />
              );
            })}
            <Field
              multi
              label="Заметка"
              value={db.notes[day.id] || ""}
              set={(text) =>
                change((d) => {
                  d.notes[day.id] = text;
                }, "")
              }
            />
          </>
        )}
      </main>
      <main hidden={tab !== 1}>
        <h1>Прогресс</h1>
        <Progress db={db} change={change} />
      </main>
      <main hidden={tab !== 2}>
        <h1>История</h1>
        <History db={db} change={change} />
      </main>
      <main hidden={tab !== 3}>
        <h1>База</h1>
        <Catalog
          db={db}
          programs={programs}
          toggle={setPrograms}
          edit={setEdit}
          change={change}
        />
      </main>
      <nav>
        {tabs.map((name, i) => (
          <button
            key={name}
            aria-current={tab === i ? "page" : undefined}
            onClick={() => {
              if (!tab && i) history.pushState({ tab: true }, "");
              if (tab && !i && history.state?.tab) history.back();
              setTab(i);
            }}
          >
            <Icon i={i} />
            {name}
          </button>
        ))}
      </nav>
      {edit !== null && (
        <ProgramEditor
          id={edit}
          db={db}
          change={change}
          close={() => setEdit(null)}
          reset={reset}
        />
      )}
      {message && <div role="status">{message}</div>}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
try {
  const saved = localStorage.getItem(key);
  root.render(<App initial={saved === null ? seed() : parse(saved)} />);
} catch {
  root.render(
    <main>
      Не удалось открыть данные GymProgress. Проверьте доступ к хранилищу
      Safari. Сохранённые данные не изменены.
      <button onClick={() => location.reload()}>Повторить</button>
    </main>,
  );
}
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {
    document
      .getElementById("root")
      ?.insertAdjacentHTML(
        "afterend",
        '<div role="status">Не удалось включить офлайн-режим. Обновите страницу при подключении к интернету.</div>',
      );
  });
