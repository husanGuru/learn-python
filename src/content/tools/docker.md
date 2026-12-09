---
title: "Docker для Python"
xp: 35
minutes: 18
---

«У меня на машине работает» — классическая отмазка. Разные версии Python, разные библиотеки, другая ОС. **Docker** решает это упаковкой: приложение, нужная версия Python и все зависимости собираются в **образ** (image), а запущенный образ называется **контейнером**. Один и тот же образ работает одинаково на твоём ноутбуке, у коллеги и на сервере.

В браузере Docker не запустить, поэтому команды и файлы мы показываем как текст, а идеи моделируем на чистом Python.

## Dockerfile: рецепт образа

`Dockerfile` — список инструкций сверху вниз. Каждая инструкция (`FROM`, `COPY`, `RUN`) создаёт **слой**.

```python static
# Dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0"]
```

- `FROM` — базовый образ (`slim` — урезанный Debian, намного легче полного);
- `WORKDIR` — рабочая папка внутри образа;
- `COPY` — копирует файлы с твоей машины в образ;
- `RUN` — выполняет команду при **сборке** (установка пакетов);
- `CMD` — команда, которая запускается при **старте контейнера**.

Собираем и запускаем:

```python static
# docker build -t myapp:1.0 .
# docker run --rm -p 8000:8000 myapp:1.0
# docker ps                # какие контейнеры работают
# docker images            # какие образы есть
```

```flow
Dockerfile | текстовый рецепт: база, зависимости, код, команда запуска
docker build | инструкции выполняются сверху вниз, каждая даёт слой (с кэшем)
Образ | готовый неизменяемый «слепок» приложения: `myapp:1.0`
docker run | из образа запускается контейнер, выполняется `CMD`
Контейнер | работающее приложение, порты открыты через `-p`
```

## Разбираем Dockerfile программой

Dockerfile — простой текст, и его легко разобрать. Посчитаем инструкции:

```python
from collections import Counter

dockerfile = """
FROM python:3.13-slim
# рабочая папка
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "main.py"]
"""

def parse(text):
    steps = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        name, _, args = line.partition(" ")
        steps.append((name.upper(), args))
    return steps

steps = parse(dockerfile)
for i, (name, args) in enumerate(steps, 1):
    print(i, name, "->", args)
print(Counter(name for name, _ in steps))
```

## Слои и кэш сборки

Docker кэширует слои. Если инструкция и всё, что до неё, не изменились, слой берётся из кэша. Но как только изменился один слой, **все слои после него пересобираются**. Поэтому порядок важен: редкоизменяемое (зависимости) ставим выше, часто изменяемое (твой код) — ниже. Смоделируем:

```python
def build(steps, changed):
    """steps: список (инструкция, какие файлы читает).
    Слой пересобирается, если его файлы изменились или пересобран любой слой выше."""
    rebuild = False
    result = []
    for instr, files in steps:
        if files & changed:
            rebuild = True
        result.append((instr, "BUILD" if rebuild else "cache"))
    return result

good = [
    ("FROM python:3.13-slim", set()),
    ("COPY requirements.txt .", {"requirements.txt"}),
    ("RUN pip install -r requirements.txt", set()),
    ("COPY . .", {"main.py", "utils.py"}),
]

print("Изменили main.py:")
for instr, state in build(good, {"main.py"}):
    print(" ", state, instr)

print("Изменили requirements.txt:")
for instr, state in build(good, {"requirements.txt"}):
    print(" ", state, instr)
```

```predict
steps = [("FROM", []), ("COPY req", ["req.txt"]), ("RUN pip", []), ("COPY src", ["app.py"])]
dirty = False
for name, files in steps:
    if "req.txt" in files:
        dirty = True
    print(name, "BUILD" if dirty else "cache")
--- explain
`FROM` стоит выше изменённого файла, поэтому берётся из кэша. `COPY req` читает `req.txt` и пересобирается, а флаг `dirty` включается навсегда: `RUN pip` и `COPY src` тоже пересобираются, хотя сами не менялись. Именно поэтому зависимости ставят до копирования кода.
```

Видишь: правка кода не трогает долгую установку пакетов. Если бы мы сделали `COPY . .` **до** `pip install`, каждая правка `main.py` ставила бы все зависимости заново.

```warn
Антипаттерн: `COPY . .` на самой первой строке после `FROM`. Любая правка любого файла сбрасывает кэш всех последующих слоёв, и сборка каждый раз идёт минутами.
```

## Многоступенчатая сборка

Для сборки иногда нужны компиляторы и заголовки, а для запуска — нет. В **multi-stage** сборке первая стадия всё готовит, вторая забирает только результат, и итоговый образ получается маленьким:

```python static
# Стадия 1: собираем зависимости в виртуальном окружении
FROM python:3.13-slim AS builder
WORKDIR /app
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Стадия 2: лёгкий итоговый образ
FROM python:3.13-slim
WORKDIR /app
COPY --from=builder /opt/venv /opt/venv
COPY . .
ENV PATH="/opt/venv/bin:$PATH"
USER nobody
CMD ["python", "main.py"]
```

## .dockerignore

Рядом с Dockerfile кладут `.dockerignore`: он исключает мусор из контекста сборки (ускоряет `COPY . .` и не пускает в образ секреты).

```python static
# .dockerignore
.git
.venv
__pycache__/
*.pyc
.env
dist/
tests/
```

## Переменные окружения и .env

Настройки (пароли, адреса БД) не зашивают в код, а передают через переменные окружения. Их удобно хранить в файле `.env` (его **не коммитят**). Формат: `КЛЮЧ=значение`, строки с `#` — комментарии.

```python
def parse_env(text):
    env = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        env[key.strip()] = value.strip().strip('"')
    return env

env_text = """
# настройки приложения
DEBUG=true
DB_URL="postgres://db:5432/app"
PORT=8000
"""

env = parse_env(env_text)
print(env)
print("Порт:", int(env["PORT"]) + 1)
```

```predict
line = "URL=postgres://db/app?ssl=1"
print(line.split("="))
print(line.partition("="))
--- explain
`split("=")` режет по каждому знаку равенства и ломает значение: `['URL', 'postgres://db/app?ssl', '1']`. А `partition` делит только по первому и возвращает тройку: `('URL', '=', 'postgres://db/app?ssl=1')`. Поэтому `.env` разбирают через `partition`.
```

## docker compose

Когда приложению нужна ещё база данных или кэш, их описывают в `compose.yaml` и поднимают одной командой `docker compose up` (современный compose v2 — через пробел, а не `docker-compose`).

```python static
# compose.yaml
services:
  web:
    build: .
    ports:
      - "8000:8000"
    env_file: .env
    depends_on:
      - db
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:

# docker compose up --build    запустить всё
# docker compose down          остановить и убрать
```

```tip
Внутри compose сервисы видят друг друга по имени: приложение подключается к базе как `db:5432`, а не `localhost`.
```

```quiz
? Что произойдёт при изменении файла, скопированного инструкцией `COPY`, на третьем слое из шести?
- Пересоберётся только третий слой
+ Пересоберутся третий и все слои после него
- Пересоберутся все шесть слоёв
> Кэш работает «сверху вниз»: изменился слой — все следующие за ним недействительны. Слои выше берутся из кэша.
```

```quiz
? Чем `RUN` отличается от `CMD`?
+ `RUN` выполняется при сборке образа, `CMD` — при запуске контейнера
- `RUN` запускает контейнер, `CMD` собирает образ
- Они одинаковы, это синонимы
> `RUN` создаёт слой (например, ставит пакеты). `CMD` задаёт команду по умолчанию для старта контейнера.
```

```quiz
? Зачем нужна многоступенчатая сборка?
- Чтобы контейнер работал быстрее
+ Чтобы в итоговый образ не попали инструменты сборки и он стал меньше
- Чтобы запускать несколько контейнеров сразу
> Тяжёлое (компиляторы, кэши) остаётся в стадии `builder`, а в финальный образ копируется только результат.
```

```exercise
# Разбор Dockerfile
Напиши функцию `instructions(text)`: она возвращает список имён инструкций Dockerfile в порядке появления (в верхнем регистре). Пустые строки и комментарии (начинаются с `#`) пропускай.
--- starter
def instructions(text):
    return []
--- tests
text = """
# база
FROM python:3.13-slim

WORKDIR /app
copy . .
RUN pip install -r requirements.txt
CMD ["python", "main.py"]
"""
assert instructions(text) == ["FROM", "WORKDIR", "COPY", "RUN", "CMD"], "Должны вернуться имена по порядку, в верхнем регистре"
assert instructions("") == [], "Пустой Dockerfile — пустой список"
assert instructions("# только комментарий\n\n") == [], "Комментарии пропускаются"
assert instructions("  FROM alpine  ") == ["FROM"], "Отступы вокруг строки игнорируются"
--- solution
def instructions(text):
    result = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        result.append(line.split()[0].upper())
    return result
--- hint
Очисти строку `strip()`, пропусти пустые и комментарии, а имя инструкции — первое слово (`split()[0]`).
```

```exercise bug
# Тег образа с портом реестра
Функция `image_tag(image)` возвращает тег образа Docker: для `python:3.13-slim` это `3.13-slim`. Если тега нет, возвращается `"latest"`. Реестр может содержать порт: у `localhost:5000/app` тега нет, а у `localhost:5000/app:2.0` тег `2.0`. Сейчас для образов с портом ответ неверный. Найди ошибку.
--- starter
def image_tag(image):
    if ":" in image:
        return image.split(":")[1]
    return "latest"
--- tests
assert image_tag("python:3.13-slim") == "3.13-slim", "Обычный тег"
assert image_tag("python") == "latest", "Без тега — latest"
assert image_tag("localhost:5000/app") == "latest", "Двоеточие в порту реестра — не тег"
assert image_tag("localhost:5000/app:2.0") == "2.0", "Тег после порта реестра"
assert image_tag("ghcr.io/user/app:v1") == "v1", "Образ с путём и тегом"
assert image_tag("ghcr.io/user/app") == "latest", "Образ с путём без тега"
assert image_tag("postgres:17") == "17", "Короткий тег"
--- solution
def image_tag(image):
    name = image.rsplit("/", 1)[-1]
    if ":" in name:
        return name.split(":", 1)[1]
    return "latest"
--- hint
Тег может стоять только в последней части имени, после последнего `/`. Сначала отдели её, а уже в ней ищи `:`.
```

```exercise
# Парсер .env
Напиши функцию `parse_env(text)`, которая превращает содержимое `.env` в словарь строк. Формат строки: `KEY=value`. Пропускай пустые строки и комментарии (`#`). Пробелы вокруг ключа и значения убирай. Если значение в двойных кавычках, кавычки убери. Значение может содержать `=` (делить только по первому).
--- starter
def parse_env(text):
    return {}
--- tests
text = """
# комментарий
DEBUG=true
NAME = "My App"
URL=postgres://u:p@db/app?ssl=1&a=b

EMPTY=
"""
env = parse_env(text)
assert env["DEBUG"] == "true", "DEBUG=true"
assert env["NAME"] == "My App", "Пробелы и кавычки убираются"
assert env["URL"] == "postgres://u:p@db/app?ssl=1&a=b", "Делить нужно только по первому ="
assert env["EMPTY"] == "", "Пустое значение — пустая строка"
assert len(env) == 4, "Комментарии и пустые строки пропущены"
assert parse_env("") == {}, "Пустой файл — пустой словарь"
assert parse_env("A=1\nA=2") == {"A": "2"}, "При повторе побеждает последнее значение"
--- solution
def parse_env(text):
    env = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        value = value.strip()
        if len(value) >= 2 and value[0] == '"' and value[-1] == '"':
            value = value[1:-1]
        env[key.strip()] = value
    return env
--- hint
`line.partition("=")` делит по первому знаку равенства. Кавычки убирай, только если значение начинается и заканчивается на `"`.
```

```exercise
# Что пересоберётся
Напиши функцию `rebuilt_layers(layers, changed)`. `layers` — список кортежей `(инструкция, множество_файлов)`, по порядку сверху вниз. `changed` — множество изменённых файлов. Верни список инструкций, которые будут пересобраны: слой пересобирается, если он читает изменённый файл или пересобран любой слой выше него.
--- starter
def rebuilt_layers(layers, changed):
    return []
--- tests
good = [
    ("FROM", set()),
    ("COPY req", {"requirements.txt"}),
    ("RUN pip", set()),
    ("COPY src", {"app.py", "util.py"}),
]
assert rebuilt_layers(good, {"app.py"}) == ["COPY src"], "Правка кода трогает только последний слой"
assert rebuilt_layers(good, {"requirements.txt"}) == ["COPY req", "RUN pip", "COPY src"], "Всё после изменённого слоя пересобирается"
assert rebuilt_layers(good, set()) == [], "Ничего не менялось — всё из кэша"
assert rebuilt_layers(good, {"README.md"}) == [], "Посторонний файл ни на что не влияет"
bad = [("FROM", set()), ("COPY all", {"app.py", "requirements.txt"}), ("RUN pip", set())]
assert rebuilt_layers(bad, {"app.py"}) == ["COPY all", "RUN pip"], "Антипаттерн: правка кода переустанавливает пакеты"
assert rebuilt_layers([], {"a"}) == [], "Нет слоёв — нечего пересобирать"
--- solution
def rebuilt_layers(layers, changed):
    result = []
    dirty = False
    for instr, files in layers:
        if files & changed:
            dirty = True
        if dirty:
            result.append(instr)
    return result
--- hint
Заведи флаг «грязно». Он включается, когда у слоя есть общие файлы с `changed` (`files & changed`), и больше не выключается.
```

```exercise
# Проверка Dockerfile
Напиши функцию `lint_dockerfile(text)`, которая возвращает список проблем (строк). Правила: если первая инструкция не `FROM`, добавь `"нет FROM в начале"`; если в тексте есть `FROM` с образом, заканчивающимся на `:latest` или вообще без тега, добавь `"нужен тег версии"` (один раз); если нет ни одной инструкции `CMD` и `ENTRYPOINT`, добавь `"нет CMD"`. Комментарии и пустые строки игнорируй. Порядок проблем: как перечислено выше. Образ `scratch` тега не требует.
--- starter
def lint_dockerfile(text):
    return None
--- tests
ok = "FROM python:3.13-slim\nCOPY . .\nCMD [\"python\", \"a.py\"]"
assert lint_dockerfile(ok) == [], "Корректный Dockerfile — проблем нет"
assert lint_dockerfile("RUN ls\nCMD x") == ["нет FROM в начале"], "Первая инструкция должна быть FROM"
assert lint_dockerfile("FROM python\nCMD x") == ["нужен тег версии"], "Нет тега — проблема"
assert lint_dockerfile("FROM python:latest\nCMD x") == ["нужен тег версии"], "latest — проблема"
assert lint_dockerfile("FROM python:3.13\nRUN ls") == ["нет CMD"], "Нет CMD и ENTRYPOINT"
assert lint_dockerfile("FROM python:3.13\nENTRYPOINT x") == [], "ENTRYPOINT тоже годится"
assert lint_dockerfile("# c\n\nFROM scratch\nCMD x") == [], "scratch тега не требует, комментарии игнорируются"
assert lint_dockerfile("RUN a\nFROM python\n") == ["нет FROM в начале", "нужен тег версии", "нет CMD"], "Все три проблемы сразу, в заданном порядке"
assert lint_dockerfile("FROM a:1 AS b\nFROM python:3.13\nCMD x") == [], "Несколько стадий с тегами — нормально"
--- solution
def lint_dockerfile(text):
    steps = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        name, _, args = line.partition(" ")
        steps.append((name.upper(), args.strip()))
    problems = []
    if not steps or steps[0][0] != "FROM":
        problems.append("нет FROM в начале")
    untagged = False
    for name, args in steps:
        if name == "FROM":
            image = args.split()[0]
            if image == "scratch":
                continue
            if ":" not in image or image.endswith(":latest"):
                untagged = True
    if untagged:
        problems.append("нужен тег версии")
    if not any(n in ("CMD", "ENTRYPOINT") for n, _ in steps):
        problems.append("нет CMD")
    return problems
--- hint
Сначала разбери строки на пары (инструкция, аргументы). Образ в `FROM` — первое слово аргументов; тега нет, если в нём нет `:`.
```
