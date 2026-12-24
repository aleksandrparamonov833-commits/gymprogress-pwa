import { useState, Fragment } from "react";
import type { DB, Change } from "./data";
import { label, rm, kilos, show } from "./progression";
import { Menu, Units, Field, Modal } from "./ui";
function date(ms: number, short = false) {
  const d = new Date(ms),
    pad = (n: number) => String(n).padStart(2, "0");
  if (short)
    return [
      pad(d.getDate()),
      pad(d.getMonth() + 1),
      String(d.getFullYear()).slice(-2),
    ].join(".");
  const month = new Intl.DateTimeFormat("ru", {
    month: "short",
    day: "2-digit",
  }).format(d);
  return (
    month +
    " " +
    d.getFullYear() +
    " · " +
    pad(d.getHours()) +
    ":" +
    pad(d.getMinutes())
  );
}
type Point = { date: number; value: number; working?: number };
function Plot({ points: p }: { points: Point[] }) {
  const [index, set] = useState(p.length - 1);
  const a = p[index],
    low = Math.min(...p.map((x) => x.working ?? x.value)),
    high = Math.max(...p.map((x) => x.value)),
    pad = Math.max((high - low) * 0.12, 0.5);
  const bottom = Math.max(0, low - pad),
    top = high + pad;
  const x = (i: number) => (p.length === 1 ? 160 : (i * 320) / (p.length - 1)),
    y = (n: number) => (144 * (top - n)) / (top - bottom);
  function trace(key: "working" | "value", color: string) {
    const h = (i: number) => y(p[i][key]!);
    return (
      <g fill={color}>
        {p.length < 25 &&
          p.map((_, i) => <circle key={i} cx={x(i)} cy={h(i)} r={2.5} />)}
        <polyline
          points={p.map((_, i) => x(i) + "," + h(i)).join(" ")}
          stroke={color}
          strokeWidth="2"
          fill="none"
        />
        <circle cx={x(index)} cy={h(index)} r={6} fill="var(--graphite)" />
        <circle cx={x(index)} cy={h(index)} r={4} />
      </g>
    );
  }
  return (
    <>
      <div className="small">{date(a.date)}</div>
      {a.working ? (
        <>
          <strong>
            <Units text={"●  1RM    " + label(a.value)} />
          </strong>
          <strong className="muted">● Рабочий вес {label(a.working)}</strong>
        </>
      ) : (
        <div className="score">
          <Units text={label(a.value)} />
        </div>
      )}
      <small>{label(top)}</small>
      <svg
        className="plot"
        viewBox="0 0 320 144"
        preserveAspectRatio="none"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          set(
            Math.max(
              0,
              Math.min(
                p.length - 1,
                Math.round(((e.clientX - b.left) / b.width) * (p.length - 1)),
              ),
            ),
          );
        }}
      >
        {[0, 36, 72, 108, 144].map((h) => (
          <path key={h} d={"M0 " + h + "h320"} stroke="var(--edge)" />
        ))}
        <path d={"setMetric" + x(index) + " 0v144"} stroke="var(--muted)" />
        {a.working && trace("working", "var(--muted)")}
        {trace("value", "currentColor")}
      </svg>
      <small>{label(bottom)}</small>
      {p.length > 1 ? (
        <>
          <div className="row muted">
            <span>{date(p[0].date, true)}</span>
            {date(p.at(-1)!.date, true)}
          </div>
          <small>Коснитесь графика, чтобы выбрать запись</small>
        </>
      ) : (
        <small>Линия появится после второй записи</small>
      )}
    </>
  );
}
export function Progress({ db, change }: { db: DB; change: Change }) {
  const [metric, setMetric] = useState(0),
    [input, setInput] = useState("");
  const e =
    db.catalog.find((e) => e.id === metric) ??
    db.catalog.find((e) => db.sets.some((s) => s.exerciseId === e.id)) ??
    db.catalog[0];
  const groups = new Map<number, DB["sets"]>();
  for (const s of db.sets)
    if (s.exerciseId === e?.id) {
      if (!groups.has(s.sessionId)) groups.set(s.sessionId, []);
      groups.get(s.sessionId)!.push(s);
    }
  const points = db.sessions
    .slice()
    .reverse()
    .flatMap((s) => {
      const list = groups.get(s.id);
      return list
        ? [
            {
              date: s.date,
              value: Math.max(...list.map((v) => rm(v.weight, v.reps))),
              working: Math.max(...list.map((v) => v.weight)),
            },
          ]
        : [];
    });
  const kg = kilos(input);
  return (
    <>
      <section>
        <Menu items={db.catalog} current={e} choose={setMetric} />
        {!points.length ? (
          <div className="muted">
            Запишите подход в тренировке, чтобы увидеть график и рекорды.
          </div>
        ) : (
          <>
            <div className="row">
              {(["value", "working"] as const).map((k, i) => (
                <div className="badge grow" key={k}>
                  <div className="small">{i ? "PR · Рабочий" : "PR · 1RM"}</div>
                  <h2>
                    <Units text={label(Math.max(...points.map((p) => p[k])))} />
                  </h2>
                </div>
              ))}
            </div>
            <strong>Лучшие результаты за тренировку</strong>
            <Plot key={e.id + "/" + points.length} points={points} />
          </>
        )}
      </section>
      <section>
        <h2>Вес тела</h2>
        {db.weights.length ? (
          <Plot
            key={db.weights.length}
            points={db.weights
              .slice()
              .reverse()
              .map((w) => ({ date: w.date, value: w.weight }))}
          />
        ) : (
          <div className="muted">Добавьте первое измерение</div>
        )}
        <div className="row">
          <Field label="Вес, кг" mode="decimal" value={input} set={setInput} />
          <button
            className="add"
            disabled={!kg}
            onClick={() => {
              if (
                change((d) => {
                  d.weights.unshift({
                    id: d.next++,
                    date: Date.now(),
                    weight: kg,
                  });
                })
              )
                setInput("");
            }}
          >
            + Добавить
          </button>
        </div>
      </section>
    </>
  );
}
export function History({ db, change }: { db: DB; change: Change }) {
  const [expanded, setExpanded] = useState<number[]>([]),
    [confirm, setConfirm] = useState<{
      title: string;
      text: string;
      remove: () => void;
    }>();
  const groups = new Map<number, DB["sets"]>();
  for (const s of db.sets) {
    if (!groups.has(s.sessionId)) groups.set(s.sessionId, []);
    groups.get(s.sessionId)!.push(s);
  }
  if (!db.sessions.length)
    return <div className="muted">Сохранённых тренировок пока нет.</div>;
  return (
    <>
      {db.sessions.map((s) => {
        const sets = (groups.get(s.id) ?? []).sort(
            (a, b) => a.setNumber - b.setNumber,
          ),
          ids = [...new Set(sets.map((v) => v.exerciseId))];
        const title =
            s.templateName ??
            db.templates.find((t) => t.id === s.templateId)?.name ??
            "Тренировка",
          open = expanded.includes(s.id);
        return (
          <section key={s.id}>
            <div className="muted">{date(s.date)}</div>
            <h2>{title}</h2>
            <div className="score">
              <Units
                text={label(
                  sets.reduce((sum, v) => sum + v.weight * v.reps, 0),
                )}
              />
            </div>
            <small>
              Тоннаж · Подходов {sets.length} · Упражнений {ids.length}
            </small>
            {s.note.trim() && <div className="note">{s.note}</div>}
            {sets.length ? (
              <button
                className="outline"
                onClick={() =>
                  setExpanded(
                    open
                      ? expanded.filter((n) => n !== s.id)
                      : [...expanded, s.id],
                  )
                }
              >
                {open ? "Свернуть" : "Посмотреть подходы"}
              </button>
            ) : (
              <div className="muted">Все подходы удалены</div>
            )}
            <button
              className="plain start"
              onClick={() =>
                setConfirm({
                  title: "Удалить тренировку?",
                  text:
                    "«" +
                    title +
                    "» · " +
                    date(s.date) +
                    "\nВсе подходы и заметка этой тренировки будут удалены. Программа останется в базе.",
                  remove: () =>
                    change((d) => {
                      d.sessions = d.sessions.filter((v) => v.id !== s.id);
                      d.sets = d.sets.filter((v) => v.sessionId !== s.id);
                    }, "Тренировка удалена"),
                })
              }
            >
              Удалить тренировку
            </button>
            {open &&
              ids.map((id) => {
                const list = sets.filter((v) => v.exerciseId === id);
                return (
                  <Fragment key={id}>
                    <hr />
                    <strong>
                      {list[0].exerciseName ||
                        db.catalog.find((e) => e.id === id)?.name}
                    </strong>
                    {list.map((v) => (
                      <div key={v.id} className="row">
                        <span className="note">
                          <Units
                            text={
                              "№ " +
                              v.setNumber +
                              "    " +
                              show(v.weight) +
                              " кг × " +
                              v.reps +
                              " повт."
                            }
                          />
                        </span>
                        <button
                          className="plain muted"
                          onClick={() =>
                            setConfirm({
                              title: "Удалить подход № " + v.setNumber + "?",
                              text:
                                v.exerciseName +
                                " · " +
                                show(v.weight) +
                                " кг × " +
                                v.reps +
                                "\nТоннаж и рекорды будут пересчитаны.",
                              remove: () =>
                                change((d) => {
                                  d.sets = d.sets.filter((x) => x.id !== v.id);
                                }, "Подход удалён"),
                            })
                          }
                        >
                          Удалить
                        </button>
                      </div>
                    ))}
                  </Fragment>
                );
              })}
          </section>
        );
      })}
      {confirm && (
        <Modal
          title={confirm.title}
          close={() => setConfirm(undefined)}
          action="Удалить"
          save={() => {
            confirm.remove();
            setConfirm(undefined);
          }}
        >
          <div className="note">{confirm.text}</div>
        </Modal>
      )}
    </>
  );
}
