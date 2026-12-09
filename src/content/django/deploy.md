---
title: "Деплой Django"
xp: 35
minutes: 25
---

Проект работает на твоём ноутбуке с `runserver`, `DEBUG = True` и SQLite. Для настоящих пользователей этого недостаточно: нужен надёжный сервер приложений, нормальная база, раздача статики и, главное, **безопасные настройки**. Эта тема про то, как перейти от «работает у меня» к «работает для всех и не взломан».

Django, gunicorn и nginx в браузере не запускаются, поэтому их код — `static`, а логику настроек мы моделируем на чистом Python. Контейнеры и CI/CD появятся в других треках курса (tools), а FastAPI-версия деплоя будет в треке fastapi.

## Чем опасен DEBUG = True

С `DEBUG = True` Django показывает страницу ошибки с кодом, переменными и **настройками**, а ещё хранит все SQL-запросы в памяти. Для разработки отлично, для сайта в интернете — утечка внутренностей. В продакшене должно быть `DEBUG = False`, а ошибки уходят в логи и в почту администраторам.

При `DEBUG = False` Django требует `ALLOWED_HOSTS` — список доменов, для которых он готов отвечать (защита от подмены заголовка `Host`).

```python static
# settings.py (только для разработки!)
DEBUG = True
ALLOWED_HOSTS = []
SECRET_KEY = "django-insecure-abc123..."

# settings.py для продакшена
DEBUG = False
ALLOWED_HOSTS = ["example.com", "www.example.com"]
SECRET_KEY = "длинный-случайный-ключ-из-окружения"
```

```warn
`SECRET_KEY` подписывает сессии, токены сброса пароля и cookie. Тот, кто его узнал, может подделывать подписанные данные. Никогда не коммить его в Git и не публикуй в чатах.
```

## Конфигурация из окружения

Секреты и всё, что отличается на разных серверах, берут из **переменных окружения** (принцип «12 factors»). В коде остаются только безопасные значения по умолчанию, а на сервере настройки задаются снаружи:

```python static
# settings.py
import os

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]          # нет переменной — падаем при старте
DEBUG = os.environ.get("DJANGO_DEBUG", "0") == "1"    # по умолчанию выключено
ALLOWED_HOSTS = [h for h in os.environ.get("DJANGO_ALLOWED_HOSTS", "").split(",") if h]
```

Заметь два разных стиля: секрет читается через `os.environ[...]` и роняет запуск, если его нет, а необязательные флаги — через `.get()` со значением по умолчанию. Падать громко лучше, чем тихо запуститься с пустым ключом. Эту логику легко потренировать на чистом Python:

```python
def load_settings(env):
    if "DJANGO_SECRET_KEY" not in env:
        raise RuntimeError("DJANGO_SECRET_KEY не задан")
    return {
        "SECRET_KEY": env["DJANGO_SECRET_KEY"],
        "DEBUG": env.get("DJANGO_DEBUG", "0") == "1",
        "ALLOWED_HOSTS": [h.strip() for h in env.get("DJANGO_ALLOWED_HOSTS", "").split(",") if h.strip()],
    }

print(load_settings({"DJANGO_SECRET_KEY": "x" * 50, "DJANGO_ALLOWED_HOSTS": "example.com, www.example.com"}))
print(load_settings({"DJANGO_SECRET_KEY": "k", "DJANGO_DEBUG": "1"})["DEBUG"])
```

```predict
env = {"DJANGO_DEBUG": "True"}
debug = env.get("DJANGO_DEBUG", "0") == "1"
hosts = [h for h in "a.com,,b.com".split(",") if h]
print(debug, hosts)
--- explain
Переменные окружения — всегда строки, а сравнение `"True" == "1"` ложно, поэтому `DEBUG` остался выключенным. Поэтому формат флагов («1», «true» или «yes») нужно оговорить заранее. Пустой элемент между запятыми отфильтрован условием `if h`.
```

Здесь вместо настоящего `os.environ` передан обычный словарь, так функцию легко тестировать. А вот и вариант с реальным окружением:

```python
import os

os.environ["APP_MODE"] = "production"   # на сервере это сделал бы systemd или панель хостинга
print(os.environ.get("APP_MODE"))
print(os.environ.get("MISSING", "значение по умолчанию"))
```

## Статика и collectstatic

В разработке `runserver` сам раздаёт CSS и JS. В продакшене этим занимается nginx или CDN, а Django только собирает все файлы в одно место командой `collectstatic`:

```python static
# settings.py
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"     # сюда collectstatic копирует файлы

# python manage.py collectstatic --noinput
```

Если сервер приложений один и nginx не нужен, популярное решение — WhiteNoise. Это middleware, который сам раздаёт собранную статику из Python-процесса.

## gunicorn вместо runserver

`runserver` не предназначен для нагрузки: это отладочный сервер без аудита безопасности и без управления воркерами. В продакшене Django запускают через WSGI-сервер, например **gunicorn**. Он держит несколько процессов-воркеров и обрабатывает запросы параллельно. Перед ним обычно стоит nginx: терминирует HTTPS, отдаёт статику и пересылает остальное в gunicorn.

```flow
Браузер | открывает `https://example.com/books/`
nginx | терминирует HTTPS, сам отдаёт `/static/`, остальное проксирует
gunicorn | один из воркеров принимает запрос и вызывает `config.wsgi:application`
Django | middleware, `urls.py`, view и шаблон готовят ответ
PostgreSQL | view через ORM читает данные, соединение берётся из настроек окружения
Ответ | идёт обратно: Django → gunicorn → nginx → браузер
```

```python static
# Запуск приложения (файл config/wsgi.py создаёт startproject)
# gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3

# /etc/nginx/sites-available/example
# server {
#     listen 80;
#     server_name example.com;
#
#     location /static/ {
#         alias /srv/app/staticfiles/;
#     }
#
#     location / {
#         proxy_pass http://127.0.0.1:8000;
#         proxy_set_header Host $host;
#         proxy_set_header X-Forwarded-Proto $scheme;
#     }
# }
```

Количество воркеров обычно прикидывают по формуле `2 × CPU + 1`:

```python
def gunicorn_workers(cpu_count):
    if cpu_count < 1:
        raise ValueError("нужен хотя бы один процессор")
    return 2 * cpu_count + 1

for cpus in (1, 2, 4):
    print(cpus, "CPU ->", gunicorn_workers(cpus), "воркеров")
```

## PostgreSQL

SQLite отлично подходит для учебы, но в продакшене её заменяют на **PostgreSQL**: он справляется с одновременной записью многих пользователей, умеет транзакции любой сложности и имеет богатые типы данных. Подключается драйвером `psycopg` (`pip install "psycopg[binary]"`). Параметры подключения берут из окружения; удобный формат — одна строка URL:

```python static
# settings.py
import os
import dj_database_url   # pip install dj-database-url

DATABASES = {
    "default": dj_database_url.config(
        default="sqlite:///db.sqlite3",
        conn_max_age=600,          # переиспользовать соединения
    )
}
# DATABASE_URL=postgres://app:пароль@db.internal:5432/appdb
```

Разбор такой строки сводится к стандартной библиотеке:

```python
from urllib.parse import urlparse

def parse_database_url(url):
    parts = urlparse(url)
    return {
        "ENGINE": parts.scheme,
        "NAME": parts.path.lstrip("/"),
        "USER": parts.username,
        "HOST": parts.hostname,
        "PORT": parts.port,
    }

print(parse_database_url("postgres://app:secret@db.internal:5432/appdb"))
```

## python manage.py check --deploy

Перед выкладкой запускай `python manage.py check --deploy --settings=config.settings_prod`. Эта команда сверяет настройки с чек-листом безопасности и выводит предупреждения. Основные пункты:

- `DEBUG = False`;
- `SECRET_KEY` длинный (не меньше 50 символов), не «django-insecure-...»;
- `ALLOWED_HOSTS` не пуст;
- `SECURE_SSL_REDIRECT = True`: HTTP перенаправляется на HTTPS;
- `SESSION_COOKIE_SECURE` и `CSRF_COOKIE_SECURE = True`: cookie ходят только по HTTPS;
- `SECURE_HSTS_SECONDS` > 0: браузер запоминает, что сайт только по HTTPS.

```python static
# settings_prod.py
DEBUG = False
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 31536000          # год
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")  # мы за nginx
```

Свою мини-версию проверки написать несложно: функция получает словарь настроек и возвращает список замечаний.

```python
def check_deploy(settings):
    problems = []
    if settings.get("DEBUG"):
        problems.append("DEBUG включён")
    key = settings.get("SECRET_KEY", "")
    if len(key) < 50 or key.startswith("django-insecure"):
        problems.append("SECRET_KEY слабый")
    if not settings.get("ALLOWED_HOSTS"):
        problems.append("ALLOWED_HOSTS пуст")
    if not settings.get("SESSION_COOKIE_SECURE"):
        problems.append("SESSION_COOKIE_SECURE выключен")
    return problems

dev = {"DEBUG": True, "SECRET_KEY": "django-insecure-abc", "ALLOWED_HOSTS": []}
prod = {"DEBUG": False, "SECRET_KEY": "k" * 60, "ALLOWED_HOSTS": ["example.com"], "SESSION_COOKIE_SECURE": True}

print(check_deploy(dev))
print(check_deploy(prod))
```

```tip
Заведи отдельные `settings/base.py`, `dev.py`, `prod.py`: в `prod.py` импортируй базовые и переопредели небезопасное. Модуль выбирает переменная окружения `DJANGO_SETTINGS_MODULE`.
```

```info
Чек-лист выкладки: `git pull` → `pip install -r requirements.txt` → `python manage.py migrate` → `python manage.py collectstatic --noinput` → перезапуск gunicorn. Эти шаги обычно автоматизируют скриптом или CI.
```

```quiz
? Почему на продакшене нельзя оставлять `DEBUG = True`?
- Сайт будет работать медленнее в два раза
+ При ошибке посетителям показываются код, переменные и настройки, а это утечка секретов
- Django откажется запускаться
> Страница отладки раскрывает внутренности приложения. Кроме того, `DEBUG` копит запросы в памяти.
```

```quiz
? Как правильно задавать `SECRET_KEY` в продакшене?
- Прописать в `settings.py` и закоммитить в репозиторий
+ Прочитать из переменной окружения, которую задают на сервере
- Генерировать новый случайный ключ при каждом старте
> Ключ должен быть секретным и стабильным: если он меняется при перезапуске, все сессии и токены становятся недействительными.
```

```quiz
? Что делает команда `collectstatic`?
- Сжимает изображения
+ Копирует статические файлы всех приложений в `STATIC_ROOT`, откуда их раздаёт веб-сервер
- Загружает статику на CDN автоматически
> Для раздачи статики в продакшене все файлы собирают в одну папку.
```

```exercise
# Настройки из окружения
Напиши функцию `settings_from_env(env)`, которая принимает словарь переменных окружения и возвращает словарь настроек. Если `DJANGO_SECRET_KEY` отсутствует или пуст, бросай `RuntimeError`. `SECRET_KEY` берётся из `DJANGO_SECRET_KEY`. `DEBUG` равно `True`, только если `DJANGO_DEBUG` равно `"1"`, `"true"` или `"yes"` (в любом регистре), иначе `False`. `ALLOWED_HOSTS` — список из `DJANGO_ALLOWED_HOSTS`, разделённых запятыми, без пробелов вокруг и без пустых элементов (если переменной нет, список пуст). `DATABASE_URL`, если задан, попадает в `DATABASE_URL`, иначе используется `"sqlite:///db.sqlite3"`.
--- starter
def settings_from_env(env):
    return {}
--- tests
s = settings_from_env({"DJANGO_SECRET_KEY": "abc"})
assert s["SECRET_KEY"] == "abc", "Ключ берётся из DJANGO_SECRET_KEY"
assert s["DEBUG"] is False, "DEBUG по умолчанию выключен"
assert s["ALLOWED_HOSTS"] == [], "Без переменной список хостов пуст"
assert s["DATABASE_URL"] == "sqlite:///db.sqlite3", "База по умолчанию — SQLite"
for v in ("1", "true", "YES", "True"):
    assert settings_from_env({"DJANGO_SECRET_KEY": "k", "DJANGO_DEBUG": v})["DEBUG"] is True, f"DJANGO_DEBUG={v} включает DEBUG"
for v in ("0", "false", "", "no", "2"):
    assert settings_from_env({"DJANGO_SECRET_KEY": "k", "DJANGO_DEBUG": v})["DEBUG"] is False, f"DJANGO_DEBUG={v!r} не включает DEBUG"
hosts = settings_from_env({"DJANGO_SECRET_KEY": "k", "DJANGO_ALLOWED_HOSTS": " a.com, b.com ,,c.com,"})["ALLOWED_HOSTS"]
assert hosts == ["a.com", "b.com", "c.com"], "Хосты разбираются без пробелов и пустых элементов"
db = settings_from_env({"DJANGO_SECRET_KEY": "k", "DATABASE_URL": "postgres://u:p@h/db"})["DATABASE_URL"]
assert db == "postgres://u:p@h/db", "DATABASE_URL берётся из окружения"
for bad in ({}, {"DJANGO_SECRET_KEY": ""}):
    raised = False
    try:
        settings_from_env(bad)
    except RuntimeError:
        raised = True
    assert raised, f"Без ключа ({bad}) нужен RuntimeError"
--- solution
def settings_from_env(env):
    key = env.get("DJANGO_SECRET_KEY", "")
    if not key:
        raise RuntimeError("DJANGO_SECRET_KEY не задан")
    debug = env.get("DJANGO_DEBUG", "").lower() in ("1", "true", "yes")
    hosts = [h.strip() for h in env.get("DJANGO_ALLOWED_HOSTS", "").split(",") if h.strip()]
    return {
        "SECRET_KEY": key,
        "DEBUG": debug,
        "ALLOWED_HOSTS": hosts,
        "DATABASE_URL": env.get("DATABASE_URL", "sqlite:///db.sqlite3"),
    }
--- hint
Для `DEBUG` приведи строку к нижнему регистру и проверь вхождение в кортеж `("1", "true", "yes")`. Для хостов: `split(",")`, затем `strip()` и фильтр на непустые.
```

```exercise
# Свой check --deploy
Напиши функцию `check_deploy(settings)`, принимающую словарь настроек и возвращающую список кодов проблем (строк) в таком порядке: `"debug"` — если `DEBUG` истинно; `"secret_key"` — если `SECRET_KEY` короче 50 символов или начинается с `"django-insecure"`; `"allowed_hosts"` — если `ALLOWED_HOSTS` пуст, отсутствует или содержит `"*"`; `"ssl_redirect"` — если `SECURE_SSL_REDIRECT` не истинно; `"session_cookie"` — если `SESSION_COOKIE_SECURE` не истинно; `"csrf_cookie"` — если `CSRF_COOKIE_SECURE` не истинно; `"hsts"` — если `SECURE_HSTS_SECONDS` отсутствует или не больше 0. Для безопасных настроек вернётся пустой список. Отсутствующие ключи считаются небезопасными.
--- starter
def check_deploy(settings):
    return []
--- tests
good = {
    "DEBUG": False, "SECRET_KEY": "k" * 60, "ALLOWED_HOSTS": ["example.com"],
    "SECURE_SSL_REDIRECT": True, "SESSION_COOKIE_SECURE": True,
    "CSRF_COOKIE_SECURE": True, "SECURE_HSTS_SECONDS": 3600,
}
assert check_deploy(good) == [], "Безопасные настройки — пустой список"
assert check_deploy({}) == ["secret_key", "allowed_hosts", "ssl_redirect", "session_cookie", "csrf_cookie", "hsts"], "Пустые настройки: всё небезопасно, кроме DEBUG (его нет)"
assert check_deploy(dict(good, DEBUG=True)) == ["debug"], "DEBUG=True → debug"
assert check_deploy(dict(good, SECRET_KEY="k" * 49)) == ["secret_key"], "49 символов — мало"
assert check_deploy(dict(good, SECRET_KEY="k" * 50)) == [], "50 символов — достаточно"
assert check_deploy(dict(good, SECRET_KEY="django-insecure-" + "x" * 60)) == ["secret_key"], "django-insecure — небезопасный ключ"
assert check_deploy(dict(good, ALLOWED_HOSTS=[])) == ["allowed_hosts"], "Пустой ALLOWED_HOSTS"
assert check_deploy(dict(good, ALLOWED_HOSTS=["a.com", "*"])) == ["allowed_hosts"], "Звёздочка в ALLOWED_HOSTS"
assert check_deploy(dict(good, SECURE_HSTS_SECONDS=0)) == ["hsts"], "HSTS=0"
assert check_deploy(dict(good, SESSION_COOKIE_SECURE=False, CSRF_COOKIE_SECURE=False)) == ["session_cookie", "csrf_cookie"], "Порядок кодов сохраняется"
assert check_deploy(dict(good, DEBUG=True, SECURE_SSL_REDIRECT=False)) == ["debug", "ssl_redirect"], "Несколько проблем сразу"
--- solution
def check_deploy(settings):
    problems = []
    if settings.get("DEBUG"):
        problems.append("debug")
    key = settings.get("SECRET_KEY") or ""
    if len(key) < 50 or key.startswith("django-insecure"):
        problems.append("secret_key")
    hosts = settings.get("ALLOWED_HOSTS") or []
    if not hosts or "*" in hosts:
        problems.append("allowed_hosts")
    if not settings.get("SECURE_SSL_REDIRECT"):
        problems.append("ssl_redirect")
    if not settings.get("SESSION_COOKIE_SECURE"):
        problems.append("session_cookie")
    if not settings.get("CSRF_COOKIE_SECURE"):
        problems.append("csrf_cookie")
    if (settings.get("SECURE_HSTS_SECONDS") or 0) <= 0:
        problems.append("hsts")
    return problems
--- hint
Идём по проверкам в указанном порядке и добавляем код в список. Для отсутствующих ключей удобно `settings.get(ключ)` и значения по умолчанию через `or`.
```

```order
# Разбор адреса базы
Собери функцию, которая достаёт имя базы и хост из `DATABASE_URL`, и напечатай результат.
--- lines
from urllib.parse import urlparse
def parse_database_url(url):
    parts = urlparse(url)
    return {
        "NAME": parts.path.lstrip("/"),
        "HOST": parts.hostname,
    }
print(parse_database_url("postgres://u:p@db.internal/appdb"))
--- explain
Импорт идёт первым, затем функция: сначала разбор адреса, потом словарь из его частей. Вызов с `print` ставится после определения.
```

```exercise
# Разбор DATABASE_URL
Напиши функцию `parse_database_url(url)`, которая превращает строку вида `postgres://user:pass@host:5432/dbname` в словарь с ключами `ENGINE`, `NAME`, `USER`, `PASSWORD`, `HOST`, `PORT`. Схема `postgres` или `postgresql` даёт `ENGINE` равный `"django.db.backends.postgresql"`, схема `sqlite` — `"django.db.backends.sqlite3"`. Если пользователь, пароль, хост или порт не указаны, значение `""` (для порта тоже пустая строка, а если порт есть — число `int`). `NAME` — путь без ведущего `/`. Для `sqlite:///db.sqlite3` имя — `db.sqlite3`. Для неизвестной схемы бросай `ValueError`.
--- starter
def parse_database_url(url):
    return {}
--- tests
r = parse_database_url("postgres://app:secret@db.internal:5432/appdb")
assert r == {"ENGINE": "django.db.backends.postgresql", "NAME": "appdb", "USER": "app", "PASSWORD": "secret", "HOST": "db.internal", "PORT": 5432}, "Полный адрес PostgreSQL"
r = parse_database_url("postgresql://u@localhost/shop")
assert r == {"ENGINE": "django.db.backends.postgresql", "NAME": "shop", "USER": "u", "PASSWORD": "", "HOST": "localhost", "PORT": ""}, "Без пароля и порта"
r = parse_database_url("sqlite:///db.sqlite3")
assert r["ENGINE"] == "django.db.backends.sqlite3" and r["NAME"] == "db.sqlite3", "SQLite"
assert r["USER"] == "" and r["HOST"] == "" and r["PORT"] == "", "У SQLite нет пользователя, хоста и порта"
assert parse_database_url("postgres://a:b@h:6543/x")["PORT"] == 6543, "Порт — число"
raised = False
try:
    parse_database_url("mysql2://a:b@h/x")
except ValueError:
    raised = True
assert raised, "Неизвестная схема → ValueError"
--- solution
from urllib.parse import urlparse

def parse_database_url(url):
    engines = {
        "postgres": "django.db.backends.postgresql",
        "postgresql": "django.db.backends.postgresql",
        "sqlite": "django.db.backends.sqlite3",
    }
    parts = urlparse(url)
    if parts.scheme not in engines:
        raise ValueError(f"Неизвестная схема: {parts.scheme}")
    return {
        "ENGINE": engines[parts.scheme],
        "NAME": parts.path.lstrip("/"),
        "USER": parts.username or "",
        "PASSWORD": parts.password or "",
        "HOST": parts.hostname or "",
        "PORT": parts.port or "",
    }
--- hint
`urllib.parse.urlparse` уже даёт `scheme`, `username`, `password`, `hostname`, `port` и `path`. Пустые значения (`None`) замени на `""` через `or ""`.
```
