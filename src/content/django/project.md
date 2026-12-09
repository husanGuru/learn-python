---
title: "Проект и приложения"
xp: 30
minutes: 15
---

Прежде чем писать код, нужно понять, как Django раскладывает его по папкам. Здесь две сущности, которые новички путают:

- **Проект** — весь сайт целиком: настройки, главный список адресов, точка запуска.
- **Приложение** — один функциональный кусок сайта: блог, магазин, личный кабинет. Приложение можно перенести в другой проект.

Проект один, приложений обычно несколько. Например, проект `shop` может состоять из приложений `catalog`, `cart` и `accounts`.

## Создаём проект

Всё делается командами в терминале (в браузере они не работают, поэтому блоки статические):

```bash static
pip install django
django-admin startproject mysite
cd mysite
python manage.py startapp blog
python manage.py runserver
```

После `startproject` и `startapp` получится такое дерево:

```text static
mysite/
├── manage.py
├── mysite/
│   ├── __init__.py
│   ├── settings.py
│   ├── urls.py
│   ├── asgi.py
│   └── wsgi.py
└── blog/
    ├── __init__.py
    ├── admin.py
    ├── apps.py
    ├── models.py
    ├── tests.py
    ├── views.py
    └── migrations/
        └── __init__.py
```

Что здесь что:

| Файл | Роль |
|---|---|
| `manage.py` | командная строка проекта: `runserver`, `migrate`, `shell` |
| `mysite/settings.py` | все настройки: база, приложения, язык, пути |
| `mysite/urls.py` | корневой список адресов |
| `wsgi.py`, `asgi.py` | точки входа для боевого сервера |
| `blog/models.py` | модели (таблицы) приложения |
| `blog/views.py` | обработчики запросов |
| `blog/admin.py` | подключение моделей к админке |
| `blog/apps.py` | конфигурация самого приложения |

Покажем, что `startproject` — это просто «создай папки и файлы по шаблону». Напишем такой генератор на чистом Python во временной папке:

```python
import tempfile
from pathlib import Path

def start_project(base, name):
    root = Path(base) / name
    inner = root / name
    inner.mkdir(parents=True)
    (root / "manage.py").write_text("# запуск команд\n")
    for f in ["__init__.py", "settings.py", "urls.py", "wsgi.py"]:
        (inner / f).write_text("")
    return root

with tempfile.TemporaryDirectory() as tmp:
    root = start_project(tmp, "mysite")
    for p in sorted(root.rglob("*")):
        print(p.relative_to(tmp))
```

## settings.py

`settings.py` — обычный Python-модуль, в котором лежат переменные с ЗАГЛАВНЫМИ именами. Вот самые важные:

```python static
# mysite/settings.py
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = "django-insecure-..."   # подпись сессий и токенов
DEBUG = True                          # подробные страницы ошибок
ALLOWED_HOSTS = []                    # с каких доменов можно открывать сайт

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "blog",                           # наше приложение
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}

LANGUAGE_CODE = "ru-ru"
TIME_ZONE = "Europe/Moscow"
```

Идея простая: Django импортирует этот модуль и читает из него нужные переменные. Сымитируем это: настройки в словаре, а «ядро» берёт значение или значение по умолчанию.

```python
DEFAULTS = {"DEBUG": False, "LANGUAGE_CODE": "en-us", "ALLOWED_HOSTS": []}
USER = {"DEBUG": True, "LANGUAGE_CODE": "ru-ru"}

class Settings:
    def __init__(self, defaults, user):
        self._data = {**defaults, **user}

    def __getattr__(self, name):
        if name in self._data:
            return self._data[name]
        raise AttributeError(f"Нет настройки {name}")

settings = Settings(DEFAULTS, USER)
print(settings.DEBUG)
print(settings.LANGUAGE_CODE)
print(settings.ALLOWED_HOSTS)
```

Именно так устроен `django.conf.settings`: всё, что ты не задал, берётся из встроенных значений по умолчанию.

```predict
defaults = {"DEBUG": False, "LANG": "en"}
user = {"LANG": "ru"}
merged = {**defaults, **user}
user["DEBUG"] = True
print(merged["DEBUG"], merged["LANG"])
--- explain
`{**defaults, **user}` создаёт новый словарь в момент выполнения строки. Позже добавленный в `user` ключ `DEBUG` в `merged` не попадает, а `LANG` перекрыт пользовательским значением.
```

```warn
`SECRET_KEY` нельзя коммитить в публичный репозиторий, а в продакшне обязательно `DEBUG = False`. Секреты принято читать из переменных окружения.
```

Так это выглядит в коде, который работает и здесь:

```python
import os

os.environ["APP_DEBUG"] = "1"

def env_bool(name, default=False):
    value = os.environ.get(name)
    if value is None:
        return default
    return value.lower() in {"1", "true", "yes", "on"}

print(env_bool("APP_DEBUG"))
print(env_bool("APP_MISSING"))
print(env_bool("APP_MISSING", default=True))
```

## INSTALLED_APPS: приложение надо зарегистрировать

Создать папку `blog/` недостаточно. Пока приложения нет в `INSTALLED_APPS`, Django его не видит: не найдёт модели, шаблоны и миграции. Это самая частая ошибка новичка.

```python
INSTALLED_APPS = ["auth", "sessions", "blog"]

MODELS_BY_APP = {
    "auth": ["User", "Group"],
    "sessions": ["Session"],
    "blog": ["Post", "Comment"],
    "shop": ["Product"],        # папка есть, но не зарегистрирована
}

def all_models():
    result = []
    for app in INSTALLED_APPS:
        for model in MODELS_BY_APP.get(app, []):
            result.append(f"{app}.{model}")
    return result

print(all_models())
```

`Product` в список не попал: приложение `shop` не добавлено в `INSTALLED_APPS`.

## manage.py и runserver

`manage.py` — это тонкая обёртка: читает команду из `sys.argv` и вызывает нужную функцию. Смоделируем диспетчер команд:

```python
def runserver(args):
    port = args[0] if args else "8000"
    return f"Сервер запущен на http://127.0.0.1:{port}/"

def startapp(args):
    return f"Создано приложение {args[0]}"

COMMANDS = {"runserver": runserver, "startapp": startapp}

def manage(argv):
    if len(argv) < 2 or argv[1] not in COMMANDS:
        return "Неизвестная команда"
    return COMMANDS[argv[1]](argv[2:])

print(manage(["manage.py", "runserver"]))
print(manage(["manage.py", "runserver", "9000"]))
print(manage(["manage.py", "startapp", "blog"]))
print(manage(["manage.py", "fly"]))
```

Команда `runserver` поднимает **отладочный** сервер: он сам перезапускается при изменении кода. Для настоящего сайта он не годится, там нужен gunicorn или uvicorn.

```tip
Хочешь другой порт — `python manage.py runserver 8080`. Открыть сайт можно по адресу `http://127.0.0.1:8000/`.
```

```quiz
? Чем приложение отличается от проекта?
- Ничем, это одно и то же
+ Проект — весь сайт, приложение — его самостоятельная часть (блог, магазин), подключаемая в `INSTALLED_APPS`
- Приложение — это файл `manage.py`
> Проект один, приложений может быть много, и каждое можно переиспользовать в другом проекте.
```

```quiz
? Ты создал приложение `shop`, но модели не находятся. Что проверить первым делом?
- Установлен ли Python
+ Добавлено ли `"shop"` в `INSTALLED_APPS`
- Запущен ли `runserver`
> Незарегистрированное приложение Django просто не видит: ни моделей, ни шаблонов, ни миграций.
```

```quiz
? Где хранятся настройки подключения к базе данных?
- В `models.py`
- В `manage.py`
+ В `settings.py`, переменная `DATABASES`
> `settings.py` — единое место для всех настроек проекта.
```

## Практика

```exercise
# Реестр приложений
Напиши функцию `installed_models(installed_apps, models_by_app)`. Она возвращает список строк `"app.Model"` для моделей только тех приложений, которые есть в `installed_apps`, в порядке `installed_apps`. Если у приложения нет записи в словаре, пропусти его.
--- starter
def installed_models(installed_apps, models_by_app):
    return []
--- tests
m = {"blog": ["Post", "Comment"], "shop": ["Product"], "auth": ["User"]}
assert installed_models(["blog"], m) == ["blog.Post", "blog.Comment"], "Модели одного приложения"
assert installed_models(["auth", "blog"], m) == ["auth.User", "blog.Post", "blog.Comment"], "Порядок как в installed_apps"
assert installed_models(["shop2"], m) == [], "Неизвестное приложение пропускается"
assert installed_models([], m) == [], "Пустой список приложений"
assert "shop.Product" not in installed_models(["blog"], m), "shop не установлен"
--- solution
def installed_models(installed_apps, models_by_app):
    result = []
    for app in installed_apps:
        for model in models_by_app.get(app, []):
            result.append(f"{app}.{model}")
    return result
--- hint
Пройди по `installed_apps`, для каждого приложения возьми `models_by_app.get(app, [])` и собери `f"{app}.{model}"`.
```

```exercise
# Настройки с умолчаниями
Напиши функцию `load_settings(defaults, user)`. Она возвращает новый словарь: значения по умолчанию, поверх которых лежат пользовательские. Если `user` содержит ключ, которого нет в `defaults`, а ключ написан не ЗАГЛАВНЫМИ буквами, он игнорируется (в настройках Django имена только заглавные). Исходные словари менять нельзя.
--- starter
def load_settings(defaults, user):
    return defaults
--- tests
d = {"DEBUG": False, "LANG": "en"}
u = {"DEBUG": True, "debug_toolbar": 1, "EXTRA": 5}
res = load_settings(d, u)
assert res == {"DEBUG": True, "LANG": "en", "EXTRA": 5}, "Заглавные ключи берутся, строчные отбрасываются"
assert d == {"DEBUG": False, "LANG": "en"}, "defaults менять нельзя"
assert u == {"DEBUG": True, "debug_toolbar": 1, "EXTRA": 5}, "user менять нельзя"
assert load_settings({"A": 1}, {}) == {"A": 1}, "Без пользовательских — только умолчания"
assert load_settings({}, {"x": 1}) == {}, "Строчный ключ игнорируется"
assert load_settings({"A": 1}, {"A": 2})["A"] == 2, "Пользовательское перекрывает"
--- solution
def load_settings(defaults, user):
    result = dict(defaults)
    for key, value in user.items():
        if key.isupper():
            result[key] = value
    return result
--- hint
Скопируй `defaults` через `dict(...)`, затем добавь из `user` только те ключи, у которых `key.isupper()` истинно.
```

```exercise
# Диспетчер manage.py
Напиши функцию `manage(argv, commands)`. `argv` — список как в `sys.argv` (первый элемент — имя `manage.py`), `commands` — словарь «имя команды → функция, принимающая список аргументов». Верни результат нужной команды. Если команды нет в `argv` или она неизвестна, верни строку `"Usage: manage.py <command>"`. Если неизвестная команда похожа на известную (совпадает первая буква), верни `"Unknown command: X. Did you mean Y?"`, где Y — первая подходящая в порядке словаря.
--- starter
def manage(argv, commands):
    return ""
--- tests
cmds = {"runserver": lambda a: "run " + ",".join(a), "migrate": lambda a: "mig"}
assert manage(["manage.py", "runserver", "80"], cmds) == "run 80", "Аргументы передаются команде"
assert manage(["manage.py", "migrate"], cmds) == "mig", "Команда без аргументов"
assert manage(["manage.py"], cmds) == "Usage: manage.py <command>", "Команда не указана"
assert manage(["manage.py", "fly"], cmds) == "Usage: manage.py <command>", "Неизвестная и непохожая команда"
assert manage(["manage.py", "mig"], cmds) == "Unknown command: mig. Did you mean migrate?", "Подсказка по первой букве"
assert manage(["manage.py", "runs"], cmds) == "Unknown command: runs. Did you mean runserver?", "Подсказка для runs"
assert manage(["manage.py", "runserver"], cmds) == "run ", "Пустой список аргументов"
--- solution
def manage(argv, commands):
    usage = "Usage: manage.py <command>"
    if len(argv) < 2:
        return usage
    name = argv[1]
    if name in commands:
        return commands[name](argv[2:])
    for known in commands:
        if known[0] == name[0]:
            return f"Unknown command: {name}. Did you mean {known}?"
    return usage
--- hint
Сначала проверь длину `argv`, потом `name in commands`. Для подсказки перебери ключи словаря и сравни первые буквы.
```

```exercise bug
# Баг: переменная окружения «0»
Функция `env_bool(env, name, default=False)` читает булеву настройку из словаря окружения. Значения `"1"`, `"true"`, `"yes"`, `"on"` (в любом регистре) означают «включено», всё остальное, включая `"0"` и `"false"`, — «выключено». Если переменной нет или она пустая, возвращается `default`. Сейчас `DEBUG=0` почему-то включает режим отладки. Найди и исправь ошибку.
--- starter
def env_bool(env, name, default=False):
    value = env.get(name)
    if not value:
        return default
    return bool(value)
--- tests
assert env_bool({"D": "1"}, "D") is True, "'1' включает"
assert env_bool({"D": "TRUE"}, "D") is True, "Регистр не важен"
assert env_bool({"D": "0"}, "D") is False, "'0' выключает"
assert env_bool({"D": "false"}, "D") is False, "'false' выключает"
assert env_bool({}, "D") is False, "Нет переменной: default"
assert env_bool({}, "D", default=True) is True, "Нет переменной: default=True"
assert env_bool({"D": ""}, "D", default=True) is True, "Пустая строка: default"
assert env_bool({"D": "off"}, "D", default=True) is False, "Явное 'off' важнее default"
--- solution
def env_bool(env, name, default=False):
    value = env.get(name)
    if not value:
        return default
    return value.lower() in {"1", "true", "yes", "on"}
--- hint
Любая непустая строка (даже `"0"`) в `bool()` даёт `True`. Сравни значение с набором допустимых «включающих» слов.
```

```exercise
# Генератор каркаса приложения
Напиши функцию `app_skeleton(name)`. Она возвращает отсортированный список путей файлов нового приложения (строки с `/`): `name/__init__.py`, `name/admin.py`, `name/apps.py`, `name/models.py`, `name/tests.py`, `name/views.py`, `name/migrations/__init__.py`. Имя должно быть допустимым идентификатором Python (`str.isidentifier()`) и не должно совпадать с ключевым словом; иначе выбрось `ValueError`.
--- starter
def app_skeleton(name):
    return []
--- tests
assert app_skeleton("blog") == [
    "blog/__init__.py", "blog/admin.py", "blog/apps.py",
    "blog/migrations/__init__.py", "blog/models.py", "blog/tests.py", "blog/views.py",
], "Каркас приложения blog"
assert app_skeleton("shop")[0] == "shop/__init__.py", "Имя подставляется в пути"
for bad in ["my-app", "1app", "", "class", "a b"]:
    try:
        app_skeleton(bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"Имя {bad!r} недопустимо, нужен ValueError")
--- solution
import keyword

def app_skeleton(name):
    if not name.isidentifier() or keyword.iskeyword(name):
        raise ValueError(f"Недопустимое имя приложения: {name!r}")
    files = ["__init__.py", "admin.py", "apps.py", "models.py", "tests.py", "views.py", "migrations/__init__.py"]
    return sorted(f"{name}/{f}" for f in files)
--- hint
Проверка имени: `name.isidentifier()` и `keyword.iskeyword(name)` из модуля `keyword`. Список путей собери генератором и отсортируй.
```
