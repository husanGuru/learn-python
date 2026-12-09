---
title: "Проект: список дел"
xp: 40
minutes: 30
---

Второй проект — менеджер задач. Такая программа есть у каждого: добавил дело, отметил выполненным, удалил ненужное, посмотрел, что осталось. Мы построим её ядро из функций, научим сохраняться в файл и в конце обернём всё в мини-«консоль», понимающую текстовые команды.

Как хранить задачи? Каждая задача — словарь, а все задачи — список словарей:

```python
tasks = [
    {"id": 1, "title": "купить хлеб", "done": False},
    {"id": 2, "title": "выучить Python", "done": True},
]
for task in tasks:
    mark = "x" if task["done"] else " "
    print(f"[{mark}] {task['id']} {task['title']}")
```

План сборки:

1. `add_task` — добавить задачу;
2. `complete_task` и `remove_task` — отметить и удалить;
3. `list_tasks` — показать задачи с фильтром по статусу;
4. `save_tasks` и `load_tasks` — сохранить в JSON-файл и загрузить обратно;
5. `run_commands` — консоль, которая выполняет команды вроде `add купить молоко`.

```tip
Все функции принимают список `tasks` первым аргументом и меняют его «на месте» (кроме `list_tasks`, которая только смотрит). Так состояние программы хранится в одном месте, а функции остаются маленькими и независимыми.
```

## Шаг 1. Добавление

У каждой задачи должен быть уникальный `id`. Проще всего брать максимальный существующий `id` плюс один (для пустого списка — `1`). Не используй `len(tasks) + 1`: после удаления задач он начнёт выдавать уже занятые номера.

```exercise
# Шаг 1: add_task
Напиши функцию `add_task(tasks, title)`. Она убирает пробелы по краям `title`, создаёт словарь `{"id": ..., "title": ..., "done": False}`, добавляет его в конец списка `tasks` и возвращает этот словарь. Новый `id` — максимальный `id` в списке плюс 1 (для пустого списка — 1). Если название пустое или состоит из пробелов, выбрось `ValueError`.
--- starter
def add_task(tasks, title):
    pass
--- tests
tasks = []
t = add_task(tasks, "  купить хлеб ")
assert t == {"id": 1, "title": "купить хлеб", "done": False}, "Первая задача: id 1, название без пробелов по краям, done False"
assert tasks == [t], "Задача добавлена в переданный список"
add_task(tasks, "позвонить")
add_task(tasks, "учиться")
assert [x["id"] for x in tasks] == [1, 2, 3], "Идентификаторы идут по порядку: 1, 2, 3"
tasks.pop()
assert add_task(tasks, "снова")["id"] == 3, "После удаления последней id 3 снова свободен"
tasks.pop(0)
assert add_task(tasks, "ещё")["id"] == 4, "Новый id — максимум плюс один, а не длина списка"
try:
    add_task(tasks, "   ")
    raised = False
except ValueError:
    raised = True
assert raised, "Пустое название должно вызывать ValueError"
try:
    add_task(tasks, "")
    raised = False
except ValueError:
    raised = True
assert raised, "Пустая строка тоже вызывает ValueError"
--- solution
def add_task(tasks, title):
    title = title.strip()
    if not title:
        raise ValueError("пустое название")
    new_id = max((t["id"] for t in tasks), default=0) + 1
    task = {"id": new_id, "title": title, "done": False}
    tasks.append(task)
    return task
--- hint
`max((t["id"] for t in tasks), default=0) + 1` даёт новый `id` и работает на пустом списке. Не забудь проверку `if not title:` до создания словаря.
```

```predict
ids = [1, 2, 3]
ids.remove(1)
print(len(ids) + 1, max(ids) + 1)
--- explain
После удаления в списке `[2, 3]`. `len + 1` даёт `3`, а такой `id` уже занят. `max + 1` даёт `4`, свободный номер. Поэтому в `add_task` берут максимум.
```

## Шаг 2. Выполнить и удалить

Обе операции начинаются с поиска задачи по `id`. Если такой нет — это не катастрофа: вернём `False`, а вызывающий код решит, что с этим делать. Успех — `True`.

```python
def find(tasks, task_id):
    for task in tasks:
        if task["id"] == task_id:
            return task
    return None

tasks = [{"id": 1, "title": "a", "done": False}]
print(find(tasks, 1))
print(find(tasks, 5))
```

```exercise
# Шаг 2: complete_task и remove_task
Напиши две функции. `complete_task(tasks, task_id)` ставит у задачи с таким `id` `done = True` и возвращает `True`; если задачи нет — возвращает `False`. `remove_task(tasks, task_id)` удаляет задачу из списка и возвращает `True`; если задачи нет — `False`. Оба списка меняются на месте.
--- starter
def complete_task(tasks, task_id):
    pass

def remove_task(tasks, task_id):
    pass
--- tests
def fresh():
    return [
        {"id": 1, "title": "a", "done": False},
        {"id": 2, "title": "b", "done": False},
        {"id": 5, "title": "c", "done": False},
    ]

tasks = fresh()
assert complete_task(tasks, 2) is True, "Существующую задачу можно выполнить: True"
assert tasks[1]["done"] is True and tasks[0]["done"] is False, "Выполнена только задача 2"
assert complete_task(tasks, 99) is False, "Несуществующая задача: False"
assert complete_task(tasks, 2) is True, "Повторное выполнение не ошибка"

tasks = fresh()
assert remove_task(tasks, 2) is True, "Существующую задачу можно удалить: True"
assert [t["id"] for t in tasks] == [1, 5], "Остались задачи 1 и 5"
assert remove_task(tasks, 2) is False, "Повторное удаление: False"
assert remove_task(tasks, 5) is True and len(tasks) == 1, "Удаление последней по порядку"
assert remove_task([], 1) is False, "Из пустого списка удалить нечего"
assert complete_task([], 1) is False, "В пустом списке выполнять нечего"
--- solution
def complete_task(tasks, task_id):
    for task in tasks:
        if task["id"] == task_id:
            task["done"] = True
            return True
    return False

def remove_task(tasks, task_id):
    for i, task in enumerate(tasks):
        if task["id"] == task_id:
            del tasks[i]
            return True
    return False
--- hint
Пройди по списку циклом. Нашёл нужный `id` — измени или удали и сразу `return True`. Если цикл закончился ничем — `return False`. Для удаления удобно `enumerate`.
```

```warn
Не удаляй элементы из списка, пока идёшь по нему обычным `for task in tasks`: Python начнёт пропускать элементы. Здесь это безопасно только потому, что после удаления мы сразу выходим из функции через `return`.
```

```exercise bug
# Очистка выполненных
Функция `clear_done(tasks)` должна удалить из списка `tasks` (на месте) все выполненные задачи и вернуть, сколько их было удалено. Сейчас она пропускает задачи, а счётчик показывает неверное число. Найди и исправь две ошибки.
--- starter
def clear_done(tasks):
    removed = 0
    for task in tasks:
        if task["done"]:
            tasks.remove(task)
        removed += 1
    return removed
--- tests
def mk(flags):
    return [{"id": i, "title": "t", "done": d} for i, d in enumerate(flags, start=1)]
tasks = mk([True, True, False, True])
same = tasks
n = clear_done(tasks)
assert n == 3, f"Удалено должно быть 3 задачи, а функция вернула {n}"
assert [t["id"] for t in tasks] == [3], "Должна остаться только невыполненная задача 3"
assert tasks is same, "Список меняется на месте, а не заменяется новым"
tasks = mk([False, False])
assert clear_done(tasks) == 0 and len(tasks) == 2, "Нет выполненных — ничего не удаляется, результат 0"
tasks = mk([True, True, True])
assert clear_done(tasks) == 3 and tasks == [], "Все выполнены — список становится пустым"
assert clear_done([]) == 0, "Пустой список — 0"
--- solution
def clear_done(tasks):
    removed = 0
    for task in list(tasks):
        if task["done"]:
            tasks.remove(task)
            removed += 1
    return removed
--- hint
Нельзя менять список, по которому идёшь циклом: иди по копии `list(tasks)`. А `removed += 1` должно выполняться только внутри `if`.
```

## Шаг 3. Список с фильтром

Нам нужно уметь показывать все задачи, только невыполненные (`"active"`) или только выполненные (`"done"`). Функция `list_tasks(tasks, status="all")` вернёт **новый** список подходящих задач. Неизвестный статус — ошибка программиста, значит `ValueError`.

```python
tasks = [
    {"id": 1, "title": "хлеб", "done": True},
    {"id": 2, "title": "молоко", "done": False},
]
print([t["title"] for t in tasks if t["done"]])
print([t["title"] for t in tasks if not t["done"]])
```

```exercise
# Шаг 3: list_tasks
Напиши функцию `list_tasks(tasks, status="all")`. При `"all"` она возвращает все задачи, при `"done"` — только выполненные, при `"active"` — только невыполненные. Порядок сохраняется. Возвращается новый список (изменение результата не должно менять `tasks`). Для другого значения `status` выбрось `ValueError`.
--- starter
def list_tasks(tasks, status="all"):
    pass
--- tests
tasks = [
    {"id": 1, "title": "a", "done": True},
    {"id": 2, "title": "b", "done": False},
    {"id": 3, "title": "c", "done": True},
]
assert [t["id"] for t in list_tasks(tasks)] == [1, 2, 3], "По умолчанию возвращаются все задачи"
assert [t["id"] for t in list_tasks(tasks, "all")] == [1, 2, 3], "Статус 'all' — все задачи"
assert [t["id"] for t in list_tasks(tasks, "done")] == [1, 3], "Статус 'done' — выполненные, по порядку"
assert [t["id"] for t in list_tasks(tasks, "active")] == [2], "Статус 'active' — невыполненные"
assert list_tasks([], "done") == [], "Для пустого списка — пустой результат"
res = list_tasks(tasks)
res.clear()
assert len(tasks) == 3, "Результат — новый список: очистка результата не трогает исходный"
try:
    list_tasks(tasks, "что-то")
    raised = False
except ValueError:
    raised = True
assert raised, "Неизвестный статус должен вызывать ValueError"
--- solution
def list_tasks(tasks, status="all"):
    if status == "all":
        return list(tasks)
    if status == "done":
        return [t for t in tasks if t["done"]]
    if status == "active":
        return [t for t in tasks if not t["done"]]
    raise ValueError(f"неизвестный статус: {status}")
--- hint
Для каждого статуса свой `return`, а в конце — `raise ValueError(...)`. Для `"all"` верни копию: `list(tasks)`.
```

```predict
tasks = [{"id": 1, "done": False}]
same = tasks
copy = list(tasks)
copy.append({"id": 2, "done": False})
same[0]["done"] = True
print(len(tasks), len(copy), copy[0]["done"])
--- explain
`same` — второе имя того же списка, `copy` — новый список (длина 2, а у `tasks` по-прежнему 1). Но внутри лежат те же словари: изменение через `same[0]` видно и в `copy[0]`. `list()` делает «поверхностную» копию.
```

```quiz
? Почему в `list_tasks` для статуса `"all"` лучше вернуть `list(tasks)`, а не сам `tasks`?
- Так работает быстрее
+ Чтобы вызывающий код, изменив результат, случайно не испортил исходный список
- Иначе Python выдаст ошибку
> `return tasks` отдал бы ту же самую «коробку». Копия защищает данные от неожиданных побочных эффектов.
```

## Шаг 4. Сохранение в JSON

Пока программа закрывается, задачи пропадают. Сохраним их в файл. Формат — **JSON**: текстовая запись данных, очень похожая на списки и словари Python. Его понимают практически все языки, поэтому JSON — стандарт обмена данными.

Модуль `json` умеет:

- `json.dump(данные, файл)` — записать данные в открытый файл;
- `json.load(файл)` — прочитать данные из файла;
- `json.dumps(данные)` и `json.loads(текст)` — то же самое, но с обычной строкой вместо файла.

```python
import json

tasks = [{"id": 1, "title": "купить хлеб", "done": False}]

print(json.dumps(tasks))
print(json.dumps(tasks, ensure_ascii=False, indent=2))

with open("tasks.json", "w", encoding="utf-8") as f:
    json.dump(tasks, f, ensure_ascii=False, indent=2)

with open("tasks.json", encoding="utf-8") as f:
    loaded = json.load(f)

print(loaded)
print(loaded == tasks)
```

Что важно знать:

- `ensure_ascii=False` оставляет русские буквы читаемыми (иначе они превратятся в последовательности вида `\u043a`);
- `indent=2` делает файл красивым и удобным для глаз;
- `True`/`False`/`None` превращаются в `true`/`false`/`null` и возвращаются обратно;
- кортежи станут списками, а нестроковые ключи словарей — строками.

```info
Напомним: в браузере файл живёт в памяти страницы и пропадёт после перезагрузки. На обычном компьютере `tasks.json` остался бы лежать рядом с программой.
```

Если файла ещё нет (первый запуск) или он испорчен, загрузка не должна ломать программу: вернём пустой список. Испорченный JSON вызывает `json.JSONDecodeError`, а это подкласс `ValueError`.

```exercise
# Шаг 4: save_tasks и load_tasks
Напиши функции `save_tasks(tasks, path)` — записывает список в JSON-файл (в кодировке utf-8, с `ensure_ascii=False`), и `load_tasks(path)` — читает список из файла. Если файла нет или в нём некорректный JSON, `load_tasks` возвращает пустой список.
--- starter
import json

def save_tasks(tasks, path):
    pass

def load_tasks(path):
    return None
--- tests
assert load_tasks("nope_tasks.json") == [], "Нет файла — пустой список"
data = [
    {"id": 1, "title": "купить хлеб", "done": False},
    {"id": 2, "title": "выучить Python", "done": True},
]
save_tasks(data, "t.json")
assert load_tasks("t.json") == data, "После сохранения и загрузки данные совпадают"
raw = open("t.json", encoding="utf-8").read()
assert "купить хлеб" in raw, "Русский текст в файле читаем (ensure_ascii=False)"
save_tasks([], "t.json")
assert load_tasks("t.json") == [], "Пустой список сохраняется и загружается"
with open("broken.json", "w", encoding="utf-8") as f:
    f.write("{это не json")
assert load_tasks("broken.json") == [], "Испорченный файл — пустой список"
--- solution
import json

def save_tasks(tasks, path):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(tasks, f, ensure_ascii=False, indent=2)

def load_tasks(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):
        return []
--- hint
`json.dump(tasks, f, ensure_ascii=False, indent=2)` для записи, `json.load(f)` для чтения. В `load_tasks` перехвати `FileNotFoundError` и `ValueError` (его подкласс — ошибка разбора JSON).
```

## Шаг 5. Консоль команд

Остался интерфейс. Настоящая консоль читает команды через `input()` в цикле, но мы построим её ядро как функцию `run_commands(commands)`, которая принимает список строк-команд и возвращает список строк-ответов. Так её можно проверить тестами, а подключить `input()` потом — дело трёх строк.

Команды:

| Команда | Ответ |
|---------|-------|
| `add текст` | `Добавлено: <id>` (пустой текст: `Ошибка: пустое название`) |
| `done N` | `Выполнено: N` или `Не найдено: N` |
| `del N` | `Удалено: N` или `Не найдено: N` |
| `list`, `list done`, `list active` | по строке на задачу вида `[x] 2 текст` / `[ ] 1 текст`, а если пусто — `Список пуст` |
| что-то другое | `Неизвестная команда: <слово>` |

Если после `done`/`del` не число — `Ошибка: нужен номер задачи`; если у `list` неизвестный фильтр — `Ошибка: неизвестный фильтр`. Пустые строки в списке команд пропускаются. Сначала команду разбираем так: первое слово — команда, всё остальное — аргумент.

```python
line = "add купить молоко и хлеб"
parts = line.split(maxsplit=1)
print(parts)
command, arg = parts[0], parts[1]
print(command, "|", arg)
```

Весь предыдущий код уже в заготовке, дело за самой консолью.

```exercise
# Шаг 5: run_commands
Напиши функцию `run_commands(commands)`. Она начинает с пустого списка задач, по очереди выполняет команды из списка строк, используя уже готовые функции, и возвращает список строк-ответов в формате из таблицы выше. Каждая команда даёт ровно один ответ, кроме `list`, который даёт по строке на каждую задачу.
--- starter
def add_task(tasks, title):
    title = title.strip()
    if not title:
        raise ValueError("пустое название")
    new_id = max((t["id"] for t in tasks), default=0) + 1
    task = {"id": new_id, "title": title, "done": False}
    tasks.append(task)
    return task

def complete_task(tasks, task_id):
    for task in tasks:
        if task["id"] == task_id:
            task["done"] = True
            return True
    return False

def remove_task(tasks, task_id):
    for i, task in enumerate(tasks):
        if task["id"] == task_id:
            del tasks[i]
            return True
    return False

def list_tasks(tasks, status="all"):
    if status == "all":
        return list(tasks)
    if status == "done":
        return [t for t in tasks if t["done"]]
    if status == "active":
        return [t for t in tasks if not t["done"]]
    raise ValueError(f"неизвестный статус: {status}")

def format_task(task):
    mark = "x" if task["done"] else " "
    return f"[{mark}] {task['id']} {task['title']}"

def run_commands(commands):
    return []
--- tests
out = run_commands(["add хлеб", "add молоко", "list"])
assert out == ["Добавлено: 1", "Добавлено: 2", "[ ] 1 хлеб", "[ ] 2 молоко"], "Добавление и вывод списка"
out = run_commands(["add хлеб", "add молоко", "done 1", "list done", "list active"])
assert out == ["Добавлено: 1", "Добавлено: 2", "Выполнено: 1", "[x] 1 хлеб", "[ ] 2 молоко"], "Фильтры done и active"
out = run_commands(["add a", "del 1", "del 1", "list"])
assert out == ["Добавлено: 1", "Удалено: 1", "Не найдено: 1", "Список пуст"], "Удаление, повторное удаление и пустой список"
assert run_commands([]) == [], "Нет команд — нет ответов"
assert run_commands(["list"]) == ["Список пуст"], "Пустой список задач"
assert run_commands(["done 7"]) == ["Не найдено: 7"], "Выполнить несуществующую"
assert run_commands(["add", "add    "]) == ["Ошибка: пустое название"] * 2, "Пустое название — ошибка"
assert run_commands(["done abc", "del"]) == ["Ошибка: нужен номер задачи"] * 2, "Без номера или не число — ошибка"
assert run_commands(["list всё"]) == ["Ошибка: неизвестный фильтр"], "Неизвестный фильтр у list"
assert run_commands(["fly away"]) == ["Неизвестная команда: fly"], "Неизвестная команда называется по первому слову"
assert run_commands(["", "   ", "list"]) == ["Список пуст"], "Пустые строки пропускаются"
assert run_commands(["add  купить   хлеб  ", "list"])[1] == "[ ] 1 купить   хлеб", "Название сохраняется целиком, лишние пробелы по краям убираются"
--- solution
def add_task(tasks, title):
    title = title.strip()
    if not title:
        raise ValueError("пустое название")
    new_id = max((t["id"] for t in tasks), default=0) + 1
    task = {"id": new_id, "title": title, "done": False}
    tasks.append(task)
    return task

def complete_task(tasks, task_id):
    for task in tasks:
        if task["id"] == task_id:
            task["done"] = True
            return True
    return False

def remove_task(tasks, task_id):
    for i, task in enumerate(tasks):
        if task["id"] == task_id:
            del tasks[i]
            return True
    return False

def list_tasks(tasks, status="all"):
    if status == "all":
        return list(tasks)
    if status == "done":
        return [t for t in tasks if t["done"]]
    if status == "active":
        return [t for t in tasks if not t["done"]]
    raise ValueError(f"неизвестный статус: {status}")

def format_task(task):
    mark = "x" if task["done"] else " "
    return f"[{mark}] {task['id']} {task['title']}"

def run_commands(commands):
    tasks = []
    out = []
    for line in commands:
        parts = line.strip().split(maxsplit=1)
        if not parts:
            continue
        cmd = parts[0]
        arg = parts[1].strip() if len(parts) > 1 else ""
        if cmd == "add":
            if not arg:
                out.append("Ошибка: пустое название")
            else:
                task = add_task(tasks, arg)
                out.append(f"Добавлено: {task['id']}")
        elif cmd in ("done", "del"):
            if not arg.isdigit():
                out.append("Ошибка: нужен номер задачи")
            else:
                n = int(arg)
                if cmd == "done":
                    ok = complete_task(tasks, n)
                    word = "Выполнено"
                else:
                    ok = remove_task(tasks, n)
                    word = "Удалено"
                out.append(f"{word}: {n}" if ok else f"Не найдено: {n}")
        elif cmd == "list":
            try:
                found = list_tasks(tasks, arg or "all")
            except ValueError:
                out.append("Ошибка: неизвестный фильтр")
            else:
                if not found:
                    out.append("Список пуст")
                else:
                    out.extend(format_task(t) for t in found)
        else:
            out.append(f"Неизвестная команда: {cmd}")
    return out
--- hint
В цикле разбери строку: `parts = line.strip().split(maxsplit=1)`; пустой `parts` — пропусти. Дальше цепочка `if/elif` по первому слову. Для `done`/`del` проверь `arg.isdigit()`, для `list` оберни `list_tasks` в `try/except ValueError`.
```

Настоящая интерактивная версия — это тот же `run_commands`, только команды приходят из `input()`. Идея (код `static`, потому что берёт функции из твоих решений):

```python static
tasks = load_tasks("tasks.json")      # начинаем с сохранённого
while True:
    line = input("> ")
    if line == "exit":
        break
    for answer in run_commands([line]):   # в этой версии tasks надо хранить снаружи
        print(answer)
save_tasks(tasks, "tasks.json")       # сохраняем при выходе
```

Заметь, что для такой версии `tasks` нужно создавать вне `run_commands` и передавать внутрь: это хорошее упражнение на рефакторинг (см. идеи ниже).

```quiz
? Что произойдёт, если в `add_task` вместо `max(...) + 1` брать `len(tasks) + 1`?
- Ничего, результат всегда одинаковый
+ После удаления задач можно получить повторяющиеся `id`
- `id` станут строками
> Пусть в списке `id` 1, 2, 3, и задачу 1 удалили: `len` равен 2, новый `id` будет 3 и совпадёт с уже существующим. Максимум плюс один такого не допускает.
```

## Что можно добавить самому

- Команда `edit N новый текст` для переименования задачи.
- Приоритеты (`"high"`, `"normal"`, `"low"`) и сортировка списка по ним.
- Сроки выполнения: поле `"due"` и команда `list overdue` для просроченных (пригодится модуль `datetime`).
- Автосохранение: `run_commands` принимает путь к файлу, загружает задачи в начале и сохраняет после каждой команды.
- Команда `clear done`, удаляющая все выполненные задачи разом.
- Рефакторинг: пусть `run_commands(tasks, commands)` принимает список задач снаружи, и собери настоящую консоль на `input()` в цикле `while True` с командой `exit`.
- Поиск `find слово` по подстроке в названии без учёта регистра.
