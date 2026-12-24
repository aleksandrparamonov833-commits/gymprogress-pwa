import { useEffect, useState } from "react";
import type { DB, Exercise, Draft } from "./data";
import {
  recommend,
  nextSet,
  prepare,
  kilos,
  shift,
  show,
  rm,
  label,
  select,
} from "./progression";
import { Units } from "./ui";
function Stepper({
  decimal = false,
  value,
  minus,
  plus,
  set,
}: {
  decimal?: boolean;
  value: string;
  minus: number;
  plus: number;
  set: (v: string) => void;
}) {
  const title = decimal ? "Вес, кг" : "Повторы";
  return (
    <div className="row">
      <button
        className="step"
        aria-label={"Уменьшить · " + title}
        disabled={!minus}
        onClick={() => set(show(minus))}
      >
        −
      </button>
      <label className="grow center small">
        {title}
        <input
          className="score"
          value={value}
          inputMode={decimal ? "decimal" : "numeric"}
          placeholder="—"
          onChange={(e) => {
            const v = e.target.value.replaceAll(",", ".");
            if (v.length <= 7 && (decimal ? /^\d*\.?\d*$/ : /^\d*$/).test(v))
              set(v);
          }}
        />
      </label>
      <button
        className="step"
        aria-label={"Увеличить · " + title}
        onClick={() => set(plus ? show(plus) : value)}
      >
        +
      </button>
    </div>
  );
}
export function Workout({
  db,
  e,
  k,
  update,
}: {
  db: DB;
  e: Exercise;
  k: string;
  update: (d: Draft, start?: boolean) => void;
}) {
  const old = db.drafts[k],
    history = db.sets.filter((s) => s.exerciseId === e.id);
  const last = db.sessions.find((s) =>
    history.some((h) => h.sessionId === s.id),
  );
  const latest = old?.done.at(-1);
  const { goal, text } = latest
    ? nextSet(e, latest)
    : recommend(
        e,
        history
          .filter((h) => h.sessionId === last?.id)
          .sort((a, b) => a.setNumber - b.setNumber)
          .map((h) => ({ kg: h.weight, reps: h.reps })),
      );
  const d = prepare(old, goal, e.minReps);
  const { done, index, editing } = d,
    correct = index < done.length,
    kg = kilos(d.kg),
    reps = +d.reps;
  const max = Math.max(0, ...done.map((s) => s.kg)),
    working = done.filter((s) => s.kg === max).length;
  const pr = Math.max(max, ...history.map((s) => s.weight)),
    entry = editing || correct ? { kg, reps } : done.at(-1);
  const valid = kg > 0 && reps > 0 && reps <= 2147483647;
  function commit() {
    if (!valid) return;
    const list = done.slice();
    list[index] = { kg, reps };
    update(select(list), !correct);
  }
  return (
    <section>
      <div className="row">
        <h2 className="grow">{e.name}</h2>
        <strong>
          {working} / {e.targetSets}
        </strong>
      </div>
      {working < done.length && (
        <small>
          Рабочие подходы · {working} из {done.length} выполненных
        </small>
      )}
      <div className="banner" aria-live="polite" aria-atomic="true">
        <Units text={text} />
      </div>
      {!!done.length && (
        <div className="sets">
          {done.map((s, i) => (
            <button
              key={i}
              className={index === i ? "chosen" : ""}
              disabled={editing}
              onClick={() => update(select(done, i))}
            >
              <span>✓ № {i + 1}</span>
              {show(s.kg)} × {s.reps}
            </button>
          ))}
        </div>
      )}
      {(working < e.targetSets || correct || editing) && (
        <>
          <Stepper
            decimal
            value={d.kg}
            minus={shift(kg, -e.weightStep)}
            plus={shift(kg, e.weightStep)}
            set={(kg) => update({ ...d, kg, editing: true })}
          />
          <Stepper
            value={d.reps}
            minus={reps > 1 ? reps - 1 : 0}
            plus={reps + 1}
            set={(reps) => update({ ...d, reps, editing: true })}
          />
          {correct ? (
            <div className="row">
              <button
                className="plain"
                onClick={() =>
                  update(select(done.filter((_, i) => i !== index)))
                }
              >
                Удалить
              </button>
              <button
                className="grow square"
                disabled={!valid}
                onClick={commit}
              >
                Обновить № {index + 1}
              </button>
            </div>
          ) : (
            <button
              role="checkbox"
              aria-checked="false"
              className="commit row medium"
              disabled={!valid}
              onClick={commit}
            >
              <i />
              Подход № {index + 1} выполнен
            </button>
          )}
          {(editing || correct) && (
            <button
              className="plain start"
              onClick={() => update(select(done))}
            >
              Отменить изменения
            </button>
          )}
        </>
      )}
      <hr />
      <div className="row stats">
        <div className="grow">
          <div className="small">
            {correct || editing ? "1RM · ввод" : "1RM · последний"}
          </div>
          <h2>
            <Units
              text={
                entry?.kg && entry.reps ? label(rm(entry.kg, entry.reps)) : "—"
              }
            />
          </h2>
        </div>
        <div className="grow">
          <div className="small">PR · рабочий вес</div>
          <h2>
            <Units text={pr ? show(pr) + " кг" : "—"} />
          </h2>
        </div>
      </div>
    </section>
  );
}
export function Timer({ until, stop }: { until: number; stop: () => void }) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const tick = () => set(Date.now());
    tick();
    const id = setInterval(tick, 300);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [until]);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  return (
    <div className="row">
      <strong role="timer">
        {left
          ? "Отдых · " +
            Math.floor(left / 60) +
            ":" +
            String(left % 60).padStart(2, "0")
          : "Отдых завершён"}
      </strong>
      <button className="plain" onClick={stop}>
        {left ? "Пропустить" : "Закрыть"}
      </button>
    </div>
  );
}
