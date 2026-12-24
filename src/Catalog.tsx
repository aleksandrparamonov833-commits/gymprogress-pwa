import { useRef, useState } from "react";
import {
  members,
  prune,
  parse,
  type Change,
  type DB,
  type Named,
  type Exercise,
} from "./data";
import { kilos, show } from "./progression";
import { Field, Icon, Modal, Units } from "./ui";

function ExerciseEditor({
  original,
  close,
  save,
  remove,
}: {
  original?: Exercise;
  close: () => void;
  save: (e: Exercise) => void;
  remove?: () => void;
}) {
  const [name, setName] = useState(original?.name || ""),
    [group, setGroup] = useState(original?.muscleGroup || ""),
    [step, setStep] = useState(show(original?.weightStep ?? 2.5)),
    [count, setCount] = useState(original?.targetSets ?? 3),
    [min, setMin] = useState(String(original?.minReps ?? 6)),
    [max, setMax] = useState(String(original?.maxReps ?? 8));
  const kg = kilos(step);
  const valid = (s: string) => /^\d+$/.test(s) && +s >= 1 && +s <= 2147483647;
  const error = !name.trim()
    ? "Введите название упражнения"
    : !kg
      ? "Шаг веса должен быть больше нуля"
      : count < 1
        ? "Нужен хотя бы один подход"
        : !valid(min) || !valid(max)
          ? "Укажите положительное число повторений"
          : +max < +min
            ? "Минимум не может превышать максимум"
            : "";
  return (
    <Modal
      title={original ? "Изменить упражнение" : "Новое упражнение"}
      close={close}
      disabled={!!error}
      save={() =>
        save({
          id: original?.id ?? 0,
          name: name.trim(),
          muscleGroup: group.trim() || "Без группы",
          weightStep: kg,
          targetSets: count,
          minReps: +min,
          maxReps: +max,
        })
      }
    >
      <Field label="Название" value={name} set={setName} />
      <Field label="Группа мышц" value={group} set={setGroup} />
      <strong>Шаг веса</strong>
      <div className="chips">
        {[1.25, 2, 2.5, 4, 5].map((n) => (
          <button
            key={n}
            className={kg === n ? "" : "off"}
            onClick={() => setStep(String(n))}
          >
            {Number.isInteger(n) ? n.toFixed(1) : n} кг
          </button>
        ))}
      </div>
      <Field label="Свой шаг, кг" mode="decimal" value={step} set={setStep} />
      <strong>Целевое число подходов</strong>
      <div className="row">
        <button
          className="step"
          aria-label="Уменьшить число подходов"
          disabled={count <= 1}
          onClick={() => setCount(count - 1)}
        >
          −
        </button>
        <span className="score">{count}</span>
        <button
          className="step"
          aria-label="Увеличить число подходов"
          disabled={count >= 2147483647}
          onClick={() => setCount(count + 1)}
        >
          +
        </button>
      </div>
      <strong>Повторения</strong>
      <div className="row">
        <Field label="Минимум" mode="numeric" value={min} set={setMin} />–
        <Field label="Максимум" mode="numeric" value={max} set={setMax} />
      </div>
      {error && (original || name) && <div>{error}</div>}
      {original && (
        <>
          <hr />
          <button className="outline" onClick={remove}>
            Удалить
          </button>
        </>
      )}
    </Modal>
  );
}
export function ProgramEditor({
  db,
  id,
  change,
  close,
  reset,
}: {
  db: DB;
  id: number;
  change: Change;
  close: () => void;
  reset: () => void;
}) {
  const [name, setName] = useState(
      db.templates.find((t) => t.id === id)?.name || "",
    ),
    [ids, setIds] = useState(() => members(db, id).map((e) => e.id)),
    [adding, setAdding] = useState(false);
  const move = (i: number, delta: number) => {
    const list = ids.slice();
    list.splice(i, 1);
    list.splice(i + delta, 0, ids[i]);
    setIds(list);
  };
  function save() {
    if (
      change((d) => {
        const templateId = id || d.next++;
        if (id) d.templates.find((t) => t.id === id)!.name = name.trim();
        else d.templates.push({ id: templateId, name: name.trim() });
        d.selected = templateId;
        d.links = d.links
          .filter((l) => l.templateId !== id)
          .concat(
            ids.map((exerciseId, position) => ({
              exerciseId,
              position,
              templateId,
            })),
          );
        prune(d);
      })
    ) {
      close();
      reset();
    }
  }
  return (
    <>
      <Modal
        title={id ? "Изменить программу" : "Новая программа"}
        close={close}
        save={save}
        disabled={!name.trim()}
      >
        <Field label="Название программы / дня" value={name} set={setName} />
        <div>Порядок упражнений</div>
        {!ids.length && (
          <div className="muted">
            Можно сохранить пустой день и добавить упражнения позже.
          </div>
        )}
        {ids.map((x, i) => {
          const label = db.catalog.find((e) => e.id === x)!.name;
          return (
            <div key={x}>
              <hr />
              <div className="order">
                {i + 1}. {label}
              </div>
              <div className="row">
                <button
                  className="plain arrow"
                  aria-label={label + " вверх"}
                  disabled={!i}
                  onClick={() => move(i, -1)}
                >
                  ↑
                </button>
                <button
                  className="plain arrow"
                  aria-label={label + " вниз"}
                  disabled={i === ids.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
                <span className="grow" />
                <button
                  className="plain"
                  onClick={() => setIds(ids.filter((v) => v !== x))}
                >
                  Убрать
                </button>
              </div>
            </div>
          );
        })}
        {members(db, id).some(
          (e) => !ids.includes(e.id) && db.drafts[id + "/" + e.id],
        ) && (
          <div>
            При сохранении пропадут незавершённые подходы убранных упражнений.
          </div>
        )}
        <hr />
        Добавить из базы
        <button className="outline" onClick={() => setAdding(true)}>
          + Создать упражнение
        </button>
        {db.catalog
          .filter((e) => !ids.includes(e.id))
          .map((e) => (
            <button
              key={e.id}
              className="row plain"
              onClick={() => setIds([...ids, e.id])}
            >
              {e.name}
              <span className="arrow">+</span>
            </button>
          ))}
      </Modal>
      {adding && (
        <ExerciseEditor
          close={() => setAdding(false)}
          save={(e) => {
            if (
              change((d) => {
                d.catalog.push({ ...e, id: d.next++ });
              })
            ) {
              setIds([...ids, db.next]);
              setAdding(false);
            }
          }}
        />
      )}
    </>
  );
}
type Props = {
  db: DB;
  change: Change;
  edit: (id: number) => void;
  programs: boolean;
  toggle: (v: boolean) => void;
};
export function Catalog({ db, change, edit, programs, toggle }: Props) {
  const [exercise, setExercise] = useState<number | null>(null),
    [deleting, setDeleting] = useState<{
      item: Named;
      program: boolean;
    } | null>(null);
  const original = db.catalog.find((e) => e.id === exercise);
  function remove() {
    if (!deleting) return;
    const {
      item: { id },
      program,
    } = deleting;
    if (
      change(
        (d) => {
          if (program) {
            d.templates = d.templates.filter((t) => t.id !== id);
            delete d.notes[id];
            if (d.selected === id) d.selected = null;
            for (const s of d.sessions)
              if (s.templateId === id) s.templateId = null;
          } else d.catalog = d.catalog.filter((e) => e.id !== id);
          d.links = d.links.filter(
            (l) => (program ? l.templateId : l.exerciseId) !== id,
          );
          prune(d);
        },
        program ? "Программа удалена" : "Упражнение удалено",
      )
    ) {
      setDeleting(null);
      setExercise(null);
    }
  }
  function pencil(e: Exercise) {
    return (
      <span
        className="pencil"
        aria-label={"Изменить упражнение «" + e.name + "»"}
      >
        <Icon i={4} />
      </span>
    );
  }
  return (
    <>
      <div className="controls">
        <div className="row">
          {["Упражнения", "Программы"].map((s, i) => (
            <button
              className={
                "medium square grow " + (programs === !!i ? "" : "inactive")
              }
              key={s}
              onClick={() => toggle(!!i)}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          className="outline square"
          onClick={() => (programs ? edit(0) : setExercise(0))}
        >
          {programs ? "+ Создать программу" : "+ Создать упражнение"}
        </button>
      </div>
      {programs ? (
        db.templates.length ? (
          db.templates.map((t) => {
            const list = members(db, t.id);
            return (
              <section key={t.id}>
                <h2>{t.name}</h2>
                {!list.length && <div className="muted">Нет упражнений</div>}
                {list.map((e) => (
                  <button
                    className="plain row member"
                    key={e.id}
                    onClick={() => setExercise(e.id)}
                  >
                    {e.name}
                    {pencil(e)}
                  </button>
                ))}
                <hr />
                <div className="row">
                  <button className="outline" onClick={() => edit(t.id)}>
                    Изменить
                  </button>
                  <button
                    className="plain"
                    onClick={() => setDeleting({ item: t, program: true })}
                  >
                    Удалить
                  </button>
                </div>
              </section>
            );
          })
        ) : (
          <div className="muted">Программ пока нет</div>
        )
      ) : db.catalog.length ? (
        db.catalog.map((e) => (
          <button
            key={e.id}
            className="panel"
            onClick={() => setExercise(e.id)}
          >
            <span className="row">
              <span className="grow">
                <span className="h2">{e.name}</span>
                <span className="muted">{e.muscleGroup}</span>
              </span>
              {pencil(e)}
            </span>
            <span className="line" />
            <strong>
              <Units
                text={
                  "Шаг " +
                  show(e.weightStep) +
                  " кг   ·   " +
                  e.targetSets +
                  " × " +
                  e.minReps +
                  "–" +
                  e.maxReps +
                  " повт."
                }
              />
            </strong>
          </button>
        ))
      ) : (
        <div className="muted">Упражнений пока нет</div>
      )}
      <Extras db={db} change={change} />
      {exercise !== null && (
        <ExerciseEditor
          original={original}
          close={() => setExercise(null)}
          remove={() => setDeleting({ item: original!, program: false })}
          save={(e) => {
            if (
              change((d) => {
                if (e.id)
                  d.catalog = d.catalog.map((x) => (e.id === x.id ? e : x));
                else d.catalog.push({ ...e, id: d.next++ });
              })
            )
              setExercise(null);
          }}
        />
      )}
      {deleting && (
        <Modal
          title={
            deleting.program ? "Удалить программу?" : "Удалить упражнение?"
          }
          close={() => setDeleting(null)}
          action="Удалить"
          save={remove}
        >
          <div>
            «{deleting.item.name}»<br />
            {deleting.program
              ? "Упражнения останутся в базе."
              : "Упражнение исчезнет из всех программ."}{" "}
            Несохранённые подходы будут потеряны. История тренировок сохранится.
          </div>
        </Modal>
      )}
    </>
  );
}
function Extras({ db, change }: { db: DB; change: Change }) {
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<DB>(),
    [error, setError] = useState(false),
    [seconds, setSeconds] = useState(String(db.rest));
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }),
    );
    a.download =
      "GymProgress-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  return (
    <section>
      <h2>Таймер отдыха</h2>
      <small>После каждого нового подхода. 0 — выключен.</small>
      <div className="row">
        <Field
          label="Секунды"
          mode="numeric"
          value={seconds}
          set={setSeconds}
        />
        <button
          disabled={
            !/^\d+$/.test(seconds) || +seconds > 86400 || +seconds === db.rest
          }
          onClick={() =>
            change((d) => {
              d.rest = +seconds;
              d.until = 0;
            })
          }
        >
          Сохранить
        </button>
      </div>
      <hr />
      <h2>Резервная копия</h2>
      <button className="outline" onClick={download}>
        Экспорт JSON
      </button>
      <button className="outline" onClick={() => file.current?.click()}>
        Импорт JSON
      </button>
      <input
        type="file"
        hidden
        ref={file}
        accept=".json,application/json"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            setBackup(parse(await f.text()));
            setError(false);
          } catch {
            setError(true);
          }
        }}
      />
      {error && (
        <div role="alert">
          Не удалось прочитать копию GymProgress. Данные не изменены.
        </div>
      )}
      {backup && (
        <Modal
          title="Восстановить данные?"
          action="Восстановить"
          close={() => setBackup(undefined)}
          save={() => {
            if (change((d) => Object.assign(d, backup))) location.reload();
          }}
        >
          <div>
            Программ · {backup.templates.length}
            <br />
            Тренировок · {backup.sessions.length}
            <br />
            Все текущие данные, включая незавершённые подходы, будут заменены.
            Сначала сохраните их через «Экспорт JSON».
          </div>
        </Modal>
      )}
    </section>
  );
}
