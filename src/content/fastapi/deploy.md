---
title: "Деплой: uvicorn и Docker"
xp: 35
minutes: 22
---

Приложение работает у тебя на ноутбуке, а пользователям нужно, чтобы оно жило на сервере: запускалось само, читало настройки из окружения, отвечало на проверки «живо ли оно» и одинаково вело себя везде. В этом уроке разберём, как довести FastAPI-проект до продакшена.

## uvicorn: сервер для FastAPI

FastAPI сам не принимает соединения. Он описывает приложение по стандарту ASGI, а принимать запросы должен ASGI-сервер. Самый популярный — **uvicorn**.

```bash
# разработка: перезапуск при изменении файлов
uvicorn app.main:app --reload

# боевой запуск: слушаем все интерфейсы, несколько процессов
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4

# современный вариант: команда fastapi
fastapi dev app/main.py     # режим разработки с авто-перезапуском
fastapi run app/main.py     # боевой режим
```

`app.main:app` читается так: модуль `app/main.py`, в нём переменная `app`. Ключ `--reload` нужен только в разработке: он следит за файлами и тратит ресурсы. `--workers N` запускает несколько процессов, чтобы использовать все ядра процессора.

```warn
`--reload` на продакшене включать нельзя. Хост `127.0.0.1` доступен только с самой машины; чтобы достучаться снаружи (в том числе из контейнера), нужно `--host 0.0.0.0`.
```

```flow
Клиент | открывает `https://api.example.com/items`
nginx | прокси на сервере: терминирует HTTPS и пересылает запрос на `127.0.0.1:8000`
uvicorn | ASGI-сервер, один из воркеров принимает запрос
FastAPI-приложение | маршрутизация, проверка данных, зависимости и обработчик
База данных | сессия из зависимости читает и пишет данные по `DATABASE_URL`
Ответ | идёт обратно: приложение → uvicorn → nginx → клиент
```

## Настройки из окружения

Одно и то же приложение работает в трёх местах: у тебя, на тестовом стенде и в продакшене. Различаются адрес базы, секретный ключ, режим отладки. Их **не пишут в коде**, а читают из переменных окружения (принцип «12-factor app»).

```python
import os

os.environ["APP_PORT"] = "9000"
os.environ["APP_DEBUG"] = "true"
os.environ["ALLOWED_ORIGINS"] = "https://a.example, https://b.example"

port = int(os.environ.get("APP_PORT", "8000"))
debug = os.environ.get("APP_DEBUG", "false").lower() in ("1", "true", "yes")
origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
database_url = os.environ.get("DATABASE_URL", "sqlite:///dev.db")

print(port, debug)
print(origins)
print(database_url)
```

Все переменные приходят строками, поэтому числа и флаги надо преобразовывать вручную. Для значения по умолчанию используем `.get(ключ, значение)`.

В реальном проекте это делает `pydantic-settings`: он читает окружение и файл `.env` и приводит типы по аннотациям.

```python static
from functools import lru_cache
from typing import Annotated
from fastapi import Depends, FastAPI
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")

    database_url: str = "sqlite:///dev.db"
    secret_key: str                    # обязательная: без неё приложение не стартует
    debug: bool = False
    allowed_origins: list[str] = []

@lru_cache
def get_settings() -> Settings:
    return Settings()

app = FastAPI()

@app.get("/info")
def info(settings: Annotated[Settings, Depends(get_settings)]):
    return {"debug": settings.debug}
```

Настройки получаем через зависимость, а значит, в тестах их можно подменить через `dependency_overrides`, как мы делали раньше.

## Файл .env

Локально переменные удобно держать в файле `.env` (его **добавляют в `.gitignore`**). Формат простой: `КЛЮЧ=значение`. Напишем свой разбор, чтобы увидеть, что происходит:

```python
text = """
# настройки разработки
DATABASE_URL=sqlite:///dev.db
SECRET_KEY="dev-secret"
DEBUG=true

URL_WITH_EQUALS=postgres://u:p@h/db?sslmode=require
"""

def parse_env(text):
    result = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        result[key.strip()] = value.strip().strip('"').strip("'")
    return result

env = parse_env(text)
for k, v in env.items():
    print(k, "->", v)
```

Метод `partition("=")` режет строку только по первому знаку равенства, поэтому значения со вторым `=` (адреса с параметрами) не ломаются.

```predict
line = "URL=postgres://u:p@h/db?a=b"
key, _, value = line.partition("=")
print(key, value)
print(line.split("=")[1])
--- explain
`partition` режет только по первому `=`, поэтому значение целиком: `postgres://u:p@h/db?a=b`. `split("=")` режет по всем знакам, и второй элемент обрывается на `?a`. Для строк `КЛЮЧ=значение` надёжнее `partition`.
```

## Проверка здоровья

Оркестраторам (Docker, Kubernetes) и балансировщикам нужен адрес, который отвечает «я жив и готов работать». Обычно это `/health`. Хорошая проверка не только отвечает 200, но и убеждается, что база доступна:

```python
import sqlite3

def check_db():
    con = sqlite3.connect(":memory:")
    try:
        return con.execute("SELECT 1").fetchone() == (1,)
    finally:
        con.close()

def check_cache():
    raise ConnectionError("кэш недоступен")

def health(checks):
    results = {}
    for name, check in checks.items():
        try:
            results[name] = "ok" if check() else "fail"
        except Exception:
            results[name] = "fail"
    healthy = all(v == "ok" for v in results.values())
    return (200 if healthy else 503), {"status": "ok" if healthy else "unavailable", "checks": results}

print(health({"db": check_db}))
print(health({"db": check_db, "cache": check_cache}))
```

Код **503 Service Unavailable** говорит балансировщику: не присылай сюда трафик, пока не оживу.

## Запуск и остановка: lifespan

Бывает, что при старте надо что-то подготовить (создать пул соединений, загрузить модель), а при остановке аккуратно прибрать. Во FastAPI для этого есть `lifespan`: асинхронный менеджер контекста, где всё до `yield` выполняется при старте, а после — при остановке.

```python static
from contextlib import asynccontextmanager
from fastapi import FastAPI

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.db_pool = await create_pool()     # старт
    yield
    await app.state.db_pool.close()             # остановка

app = FastAPI(lifespan=lifespan)
```

Идея знакома: тот же `yield` посередине, что в зависимостях и фикстурах. Смоделируем на обычном контекстном менеджере:

```python
from contextlib import contextmanager

state = {}
log = []

@contextmanager
def lifespan(state):
    state["pool"] = ["conn1", "conn2"]
    log.append("старт: пул создан")
    try:
        yield
    finally:
        state["pool"].clear()
        log.append("остановка: пул закрыт")

with lifespan(state):
    log.append(f"работаем, соединений: {len(state['pool'])}")

print("\n".join(log))
print(state)
```

## Логи: пиши в stdout

Контейнеры собирают логи из стандартного вывода. Файлы и ротацию оставь инфраструктуре, а приложение пусть просто пишет в `stdout` через `logging`:

```python
import logging
import sys

logging.basicConfig(stream=sys.stdout, level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("app.orders")

log.debug("это не покажется: уровень выше")
log.info("заказ %s создан", 42)
log.warning("на складе осталось %d шт.", 3)
try:
    1 / 0
except ZeroDivisionError:
    log.error("не удалось посчитать скидку")
```

Вместо `print` логгер даёт уровни (`INFO`, `WARNING`, `ERROR`) и единый формат, а в продакшене уровень регулируют настройкой, не правя код.

## Docker: упаковываем приложение

Сервер, где «у меня работало», отличается версией Python и пакетами. **Docker** решает это: приложение упаковывается в образ вместе с окружением и запускается одинаково везде. Подробно Docker мы разберём в отдельном треке, а здесь нужен минимальный `Dockerfile`:

```dockerfile
FROM python:3.13-slim

WORKDIR /code

# сначала зависимости: этот слой кэшируется, пока requirements.txt не менялся
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY ./app ./app

EXPOSE 8000
CMD ["fastapi", "run", "app/main.py", "--host", "0.0.0.0", "--port", "8000"]
```

Строка за строкой:

- `FROM` выбирает базовый образ с Python;
- `COPY requirements.txt` + `RUN pip install` ставят зависимости до копирования кода: пока список пакетов не менялся, Docker использует кэш и сборка быстрая;
- `COPY ./app` кладёт код;
- `CMD` в форме списка запускает сервер (без оболочки, чтобы сигналы остановки доходили до приложения).

Сборка и запуск:

```bash
docker build -t my-api .
docker run -p 8000:8000 -e SECRET_KEY=prod-secret -e DATABASE_URL=postgresql://... my-api
```

`-p 8000:8000` пробрасывает порт контейнера на хост, `-e` передаёт переменные окружения. Секреты передаём именно так, а не зашиваем в образ. Рядом кладут `.dockerignore` (`.git`, `.venv`, `__pycache__`, `.env`), чтобы лишнее не попало в образ.

Когда рядом нужна база, поднимают всё вместе через `docker compose`:

```dockerfile
# compose.yaml
services:
  api:
    build: .
    ports: ["8000:8000"]
    environment:
      DATABASE_URL: postgresql://app:app@db/app
      SECRET_KEY: ${SECRET_KEY}
    depends_on: [db]
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
      POSTGRES_DB: app
```

## Чек-лист перед выкладкой

- секреты и адреса только из окружения, `.env` не в репозитории;
- `debug` выключен, `--reload` не используется;
- есть `/health`, настроены логи в stdout;
- включён HTTPS (обычно его терминирует прокси: nginx, Caddy или облачный балансировщик);
- CORS разрешает только нужные источники, а не `*`;
- зависимости зафиксированы версиями (`requirements.txt` или lock-файл).

```tip
Запускай в контейнере не от root: добавь в `Dockerfile` `RUN useradd -m app` и `USER app`. Если приложение взломают, у атакующего будет меньше прав.
```

```info
На PaaS-платформах (Render, Fly.io, Railway и подобные) `Dockerfile` часто даже не нужен: платформа сама ставит зависимости, а ты указываешь команду запуска и переменные окружения. Принципы остаются теми же.
```

```quiz
? Где правильно хранить `SECRET_KEY` и пароль базы данных?
- Прямо в коде, в константе
- В репозитории, в файле `settings.py`
+ В переменных окружения (или секретах платформы), не в репозитории
> Секреты, попавшие в репозиторий, считаются скомпрометированными. Окружение позволяет менять их без пересборки и коммитов.
```

```quiz
? Зачем в Dockerfile сначала копируют `requirements.txt` и ставят пакеты, и только потом копируют код?
- Так требует синтаксис Docker
+ Слой с зависимостями кэшируется и не пересобирается, пока список пакетов не изменился
- Чтобы код нельзя было прочитать
> Docker кэширует слои. Код меняется часто, зависимости редко, поэтому такой порядок сильно ускоряет сборку.
```

```quiz
? Что означает `--host 0.0.0.0` в команде запуска сервера?
- Сервер запускается в тестовом режиме
+ Сервер принимает соединения на всех сетевых интерфейсах, а не только с локальной машины
- Сервер отключает логирование
> `127.0.0.1` доступен только изнутри машины или контейнера. Чтобы порт можно было пробросить наружу, нужен `0.0.0.0`.
```

```exercise
# Разбор .env
Напиши `parse_env(text)`, превращающую содержимое файла `.env` в словарь. Правила: пустые строки и строки, начинающиеся с `#`, пропускаются; строка делится на ключ и значение по первому `=`; пробелы вокруг ключа и значения убираются; если значение целиком обёрнуто в одинарные или двойные кавычки, кавычки снимаются; строки без `=` пропускаются.
--- starter
def parse_env(text):
    return {}
--- tests
assert parse_env("A=1\nB=2") == {"A": "1", "B": "2"}, "Простые пары"
assert parse_env("# комментарий\n\nA=1\n   \n") == {"A": "1"}, "Комментарии и пустые строки пропускаются"
assert parse_env("  KEY  =  value  ") == {"KEY": "value"}, "Пробелы убираются"
assert parse_env('A="hello world"\nB=\'x\'') == {"A": "hello world", "B": "x"}, "Кавычки снимаются"
assert parse_env("URL=postgres://u:p@h/db?a=b") == {"URL": "postgres://u:p@h/db?a=b"}, "Значение может содержать =" 
assert parse_env("EMPTY=") == {"EMPTY": ""}, "Пустое значение допустимо"
assert parse_env("garbage line\nA=1") == {"A": "1"}, "Строки без = пропускаются"
assert parse_env("A=1\nA=2") == {"A": "2"}, "Повтор ключа: побеждает последний"
assert parse_env("") == {}, "Пустой текст: пустой словарь"
assert parse_env('Q="a b" # не комментарий внутри') == {"Q": '"a b" # не комментарий внутри'}, "Кавычки снимаются только если обёрнуто всё значение"
--- solution
def parse_env(text):
    result = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        result[key] = value
    return result
--- hint
Для каждой строки: `strip`, пропусти лишнее, потом `partition("=")`. Кавычки снимай, только если первый и последний символ значения одинаковые кавычки.
```

```order
# Команда запуска
Собери функцию, которая строит команду запуска uvicorn, и напечатай её одной строкой.
--- lines
def build_command(host, port):
    cmd = ["uvicorn", "app.main:app"]
    cmd += ["--host", host]
    cmd += ["--port", str(port)]
    return cmd
print(" ".join(build_command("0.0.0.0", 8000)))
--- explain
Сначала создаём начало команды, потом добавляем хост и порт (порт приводим к строке) и возвращаем список. `print` вызывается после определения функции.
```

```exercise
# Класс настроек
Напиши функцию `load_settings(env)`, принимающую словарь окружения и возвращающую словарь настроек. Поля: `SECRET_KEY` (строка, обязательна: если нет или пустая, выбрось `ValueError`); `PORT` (int, по умолчанию 8000; если не число или вне диапазона 1..65535, выбрось `ValueError`); `DEBUG` (bool: значения `1`, `true`, `yes` в любом регистре дают `True`, всё остальное и отсутствие значения дают `False`); `ALLOWED_ORIGINS` (список строк из значения через запятую, пробелы убираются, пустые элементы отбрасываются; по умолчанию пустой список). Ключи результата называй в нижнем регистре: `secret_key`, `port`, `debug`, `allowed_origins`.
--- starter
def load_settings(env):
    return {}
--- tests
base = {"SECRET_KEY": "abc"}

s = load_settings(base)
assert s == {"secret_key": "abc", "port": 8000, "debug": False, "allowed_origins": []}, "Значения по умолчанию: " + str(s)

s = load_settings({"SECRET_KEY": "k", "PORT": "9001", "DEBUG": "True", "ALLOWED_ORIGINS": "https://a.io, https://b.io ,,"})
assert s["port"] == 9001, "PORT преобразуется в int"
assert s["debug"] is True, "DEBUG=True (любой регистр) даёт True"
assert s["allowed_origins"] == ["https://a.io", "https://b.io"], "Origins разобраны: " + str(s["allowed_origins"])

for val in ("1", "yes", "YES", "true"):
    assert load_settings({**base, "DEBUG": val})["debug"] is True, f"DEBUG={val} → True"
for val in ("0", "false", "no", "", "2"):
    assert load_settings({**base, "DEBUG": val})["debug"] is False, f"DEBUG={val!r} → False"

def raises(env):
    try:
        load_settings(env)
    except ValueError:
        return True
    return False

assert raises({}), "Нет SECRET_KEY: ValueError"
assert raises({"SECRET_KEY": ""}), "Пустой SECRET_KEY: ValueError"
assert raises({**base, "PORT": "abc"}), "PORT не число: ValueError"
assert raises({**base, "PORT": "0"}), "PORT=0 вне диапазона"
assert raises({**base, "PORT": "70000"}), "PORT=70000 вне диапазона"
assert load_settings({**base, "PORT": "65535"})["port"] == 65535, "Граница 65535 допустима"
assert load_settings({**base, "ALLOWED_ORIGINS": ""})["allowed_origins"] == [], "Пустая строка origins: пустой список"
--- solution
def load_settings(env):
    secret = env.get("SECRET_KEY", "")
    if not secret:
        raise ValueError("SECRET_KEY обязателен")
    try:
        port = int(env.get("PORT", "8000"))
    except ValueError:
        raise ValueError("PORT должен быть числом")
    if not 1 <= port <= 65535:
        raise ValueError("PORT вне диапазона")
    debug = env.get("DEBUG", "").lower() in ("1", "true", "yes")
    origins = [o.strip() for o in env.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
    return {"secret_key": secret, "port": port, "debug": debug, "allowed_origins": origins}
--- hint
Для каждого поля используй `env.get(ключ, значение_по_умолчанию)`. Ошибку преобразования `int(...)` перехвати через `try/except ValueError` и выбрось свой `ValueError`.
```

```exercise
# Эндпоинт /health
Напиши `health(checks)`. Аргумент `checks` — словарь `{имя: функция_проверки}`. Каждая проверка вызывается без аргументов: результат `True` означает «ок»; `False`, любое другое ложное значение или исключение означает «сбой». Верни кортеж `(код, тело)`. Если всё в порядке, код 200 и тело `{"status": "ok", "checks": {имя: "ok", ...}}`. Если хотя бы одна проверка не прошла, код 503, `"status": "unavailable"`, а в `checks` у упавших стоит `"fail"`. Одна упавшая проверка не должна мешать выполнить остальные. Пустой словарь проверок считается успехом.
--- starter
def health(checks):
    return 500, {}
--- tests
def ok():
    return True

def bad():
    return False

def boom():
    raise ConnectionError("нет связи")

assert health({"db": ok}) == (200, {"status": "ok", "checks": {"db": "ok"}}), "Все проверки прошли"
assert health({}) == (200, {"status": "ok", "checks": {}}), "Пустой набор: успех"

code, body = health({"db": ok, "cache": bad})
assert code == 503, "Одна проверка вернула False: 503"
assert body == {"status": "unavailable", "checks": {"db": "ok", "cache": "fail"}}, "Тело ответа: " + str(body)

code, body = health({"a": boom, "b": ok})
assert code == 503 and body["checks"] == {"a": "fail", "b": "ok"}, "Исключение считается сбоем и не мешает остальным: " + str(body)

called = []
def spy(name):
    def check():
        called.append(name)
        return name != "x"
    return check
health({"x": spy("x"), "y": spy("y"), "z": spy("z")})
assert called == ["x", "y", "z"], "Все проверки должны быть вызваны, даже после сбоя: " + str(called)
assert health({"n": lambda: None})[0] == 503, "None — ложное значение: сбой"
assert health({"n": lambda: 1})[0] == 503, "Ровно True означает успех, а не любое истинное"
--- solution
def health(checks):
    results = {}
    for name, check in checks.items():
        try:
            results[name] = "ok" if check() is True else "fail"
        except Exception:
            results[name] = "fail"
    healthy = all(v == "ok" for v in results.values())
    status = "ok" if healthy else "unavailable"
    return (200 if healthy else 503), {"status": status, "checks": results}
--- hint
Пройди по `checks.items()`, вызывая каждую функцию внутри `try/except Exception`. Успехом считай результат `is True`. Потом `all(...)` по итогам определит код и статус.
```

```exercise
# Команда запуска сервера
Напиши `build_command(config)`, которая собирает команду запуска uvicorn в виде списка строк. В `config` есть `app` (например, `"app.main:app"`) и необязательные поля: `host` (по умолчанию `"127.0.0.1"`), `port` (по умолчанию 8000), `debug` (по умолчанию `False`), `workers` (по умолчанию 1). Результат начинается так: `["uvicorn", app, "--host", host, "--port", "порт-строкой"]`. Если `debug` истинно, добавь `"--reload"` (число процессов при этом игнорируется). Иначе, если `workers` больше 1, добавь `"--workers", "число-строкой"`. Если `workers` меньше 1 или порт вне диапазона 1..65535, выбрось `ValueError`.
--- starter
def build_command(config):
    return []
--- tests
assert build_command({"app": "app.main:app"}) == ["uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"], "Значения по умолчанию"
assert build_command({"app": "m:a", "host": "0.0.0.0", "port": 80}) == ["uvicorn", "m:a", "--host", "0.0.0.0", "--port", "80"], "Свои хост и порт"
assert build_command({"app": "m:a", "debug": True})[-1] == "--reload", "В режиме debug добавляется --reload"
cmd = build_command({"app": "m:a", "debug": True, "workers": 4})
assert "--workers" not in cmd and "--reload" in cmd, "В debug workers игнорируется: " + str(cmd)
cmd = build_command({"app": "m:a", "workers": 4})
assert cmd[-2:] == ["--workers", "4"], "Несколько процессов: " + str(cmd)
assert "--reload" not in cmd, "Без debug нет --reload"
assert "--workers" not in build_command({"app": "m:a", "workers": 1}), "Один процесс: флаг не нужен"

def raises(cfg):
    try:
        build_command(cfg)
    except ValueError:
        return True
    return False

assert raises({"app": "m:a", "workers": 0}), "workers=0: ValueError"
assert raises({"app": "m:a", "port": 0}), "port=0: ValueError"
assert raises({"app": "m:a", "port": 65536}), "port=65536: ValueError"
assert all(isinstance(x, str) for x in build_command({"app": "m:a", "port": 5000, "workers": 3})), "Все элементы команды должны быть строками"
--- solution
def build_command(config):
    host = config.get("host", "127.0.0.1")
    port = config.get("port", 8000)
    debug = config.get("debug", False)
    workers = config.get("workers", 1)
    if not 1 <= port <= 65535:
        raise ValueError("порт вне диапазона")
    if workers < 1:
        raise ValueError("workers должен быть не меньше 1")
    cmd = ["uvicorn", config["app"], "--host", host, "--port", str(port)]
    if debug:
        cmd.append("--reload")
    elif workers > 1:
        cmd += ["--workers", str(workers)]
    return cmd
--- hint
Достань значения через `config.get(ключ, по_умолчанию)`, сначала проверь ошибки, потом собери базовый список и допиши `--reload` или `--workers`. Числа превращай в строки через `str(...)`.
```
