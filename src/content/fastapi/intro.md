---
title: "Знакомство с FastAPI"
xp: 30
minutes: 15
---

Ты уже знаешь, что такое REST API, и видел, как устроен Django. **FastAPI** — это фреймворк для тех случаев, когда нужен именно API: принять запрос, проверить данные, вернуть JSON. Он современный, быстрый, построен на аннотациях типов и сам рисует документацию к твоему API.

Главная идея: ты пишешь обычную функцию с подписанными типами, а FastAPI по этим подписям сам достаёт данные из запроса, проверяет их и оформляет ответ. Меньше шаблонного кода, меньше ошибок.

## Первое приложение

Вот целое работающее приложение. Оно показано как `static`: сервер в браузере не запустится, но на своём компьютере ты запустишь его за минуту.

```python static
from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def root():
    return {"message": "Привет, FastAPI!"}

@app.get("/health")
async def health():
    return {"status": "ok"}
```

Что здесь происходит:

- `app = FastAPI()` — объект приложения, центр всего;
- `@app.get("/")` — декоратор: «когда придёт `GET /`, вызови эту функцию»;
- функция возвращает словарь, а FastAPI сам превращает его в JSON с кодом `200`;
- функции бывают обычными (`def`) и асинхронными (`async def`) — обе работают.

Установка и запуск (на своей машине):

```python static
# pip install "fastapi[standard]"
# fastapi dev main.py          # режим разработки с автоперезагрузкой
# uvicorn main:app --reload    # то же самое через uvicorn напрямую
```

Адрес по умолчанию — `http://127.0.0.1:8000`. Запрос `curl http://127.0.0.1:8000/` вернёт `{"message":"Привет, FastAPI!"}`.

```flow
Клиент | отправляет `GET /items/5?q=abc`
uvicorn | ASGI-сервер принимает соединение и вызывает приложение
Маршрутизатор | находит функцию по методу и пути `/items/{item_id}`
Pydantic | достаёт параметры по аннотациям и проверяет их, при ошибке отвечает `422`
Твоя функция | выполняет логику и возвращает словарь или модель
Ответ | FastAPI превращает результат в JSON с кодом `200`
```

## Декоратор-регистратор

Магии в `@app.get` нет. Тебе знакомы декораторы: он просто записывает функцию в таблицу маршрутов. Повторим идею на чистом Python:

```python
class MiniApp:
    def __init__(self):
        self.routes = {}   # (метод, путь) -> функция

    def get(self, path):
        def decorator(func):
            self.routes[("GET", path)] = func
            return func
        return decorator

app = MiniApp()

@app.get("/")
def root():
    return {"message": "Привет!"}

@app.get("/health")
def health():
    return {"status": "ok"}

print(list(app.routes))
print(app.routes[("GET", "/")]())
```

Декоратор запомнил функции и вернул их без изменений. Настоящий FastAPI делает то же самое, только запоминает куда больше: типы параметров, модели, описания.

```predict
routes = []
def get(f):
    routes.append(f.__name__)

@get
def root():
    return 1

print(routes, root)
--- explain
Запись `@get` означает `root = get(root)`. Наш декоратор ничего не вернул, то есть вернул `None`, и имя `root` теперь указывает на `None`. Поэтому декоратор маршрутов всегда должен возвращать исходную функцию.
```

## Обработка запроса: код и тело

Когда приходит запрос, фреймворк ищет подходящий маршрут. Нашёл — вызывает функцию и отдаёт `200`. Не нашёл — отвечает `404`:

```python
routes = {
    ("GET", "/"): lambda: {"message": "Привет!"},
    ("GET", "/health"): lambda: {"status": "ok"},
}

def handle(method, path):
    func = routes.get((method, path))
    if func is None:
        return 404, {"detail": "Not Found"}
    return 200, func()

print(handle("GET", "/"))
print(handle("GET", "/health"))
print(handle("GET", "/nope"))
```

Заметь формат ошибки `{"detail": ...}`: именно так отвечает и настоящий FastAPI.

## ASGI: на чём всё это стоит

Раньше в Django ты видел WSGI: сервер вызывает функцию, ждёт результат, отдаёт ответ. Это синхронно, и один воркер занят, пока идёт запрос. **ASGI** — асинхронный наследник: приложение — это `async`-функция, которой сервер передаёт три вещи:

- `scope` — словарь с описанием запроса (метод, путь, заголовки);
- `receive` — функция для получения тела запроса;
- `send` — функция для отправки ответа по кусочкам.

FastAPI — это ASGI-приложение, а **uvicorn** — ASGI-сервер, который принимает сетевые соединения и вызывает твоё приложение. Раз всё асинхронное, один процесс может обслуживать тысячи ожидающих соединений (помнишь `asyncio`?). Вот игрушечное ASGI-приложение, которое мы вызовем сами, без сервера:

```python
import json

async def app(scope, receive, send):
    body = json.dumps({"path": scope["path"]}).encode()
    await send({"type": "http.response.start", "status": 200,
                "headers": [(b"content-type", b"application/json")]})
    await send({"type": "http.response.body", "body": body})

async def main():
    sent = []
    async def send(message):
        sent.append(message)
    await app({"type": "http", "method": "GET", "path": "/hi"}, None, send)
    for message in sent:
        print(message)

# В браузере свой цикл событий, поэтому «запускаем» корутину вручную.
# Здесь нет настоящих ожиданий, так что она завершается за один шаг.
try:
    main().send(None)
except StopIteration:
    pass
```

Роль uvicorn здесь сыграл наш `main`: он собрал `scope`, подставил `send` и посмотрел, что приложение отправило. Именно так устроены и тесты ASGI-приложений.

```info
FastAPI построен на двух кирпичах: Starlette (маршрутизация и ASGI) и Pydantic (проверка данных). Про Pydantic — в следующем уроке.
```

## Автодокументация

Пока ты пишешь функции с типами, FastAPI собирает по ним описание API в стандарте **OpenAPI**. Бесплатно доступны две страницы:

- `/docs` — Swagger UI: можно прямо в браузере посмотреть все маршруты и нажать «Try it out»;
- `/redoc` — другое оформление той же документации;
- `/openapi.json` — машинное описание, по нему генерируют клиентов на любом языке.

Вот как это могло бы работать: из таблицы маршрутов собираем описание.

```python
def build_docs(routes):
    paths = {}
    for (method, path), func in routes.items():
        paths.setdefault(path, {})[method.lower()] = {
            "summary": func.__name__.replace("_", " ").title(),
            "description": func.__doc__ or "",
        }
    return {"openapi": "3.1.0", "paths": paths}

def list_items():
    """Список всех товаров"""
    return []

def create_item():
    return {}

docs = build_docs({("GET", "/items"): list_items, ("POST", "/items"): create_item})
for path, ops in docs["paths"].items():
    for method, info in ops.items():
        print(method.upper(), path, "-", info["summary"], "|", info["description"])
```

Настоящий FastAPI берёт ещё и типы параметров, модели и коды ответов, но принцип тот же: документация строится из самого кода, поэтому не устаревает.

```tip
Открой `/docs` сразу после первого запуска и пользуйся им как Postman: так ты проверяешь API, не написав ни одного клиента.
```

## FastAPI и Django

| | Django | FastAPI |
|---|---|---|
| Цель | сайты «всё включено» | API и микросервисы |
| Интерфейс | WSGI (и ASGI) | ASGI |
| Проверка данных | формы, serializers | Pydantic по аннотациям |
| ORM и админка | встроены | нет, подключаешь сам |
| Документация API | отдельные пакеты | из коробки |

Одно не лучше другого: Django быстрее даёт готовый сайт с админкой, FastAPI — компактный и строгий API.

```quiz
? Что делает декоратор `@app.get("/items")`?
- Сразу вызывает функцию и печатает результат
+ Регистрирует функцию как обработчик запросов `GET /items`
- Отправляет запрос на сервер `/items`
> Декоратор записывает функцию в таблицу маршрутов приложения. Вызывается она позже, когда придёт подходящий запрос.
```

```quiz
? Чем ASGI отличается от WSGI?
- Он умеет только отдавать статические файлы
+ Приложение асинхронное: один процесс может держать много соединений, пока они чего-то ждут
- Он работает только с Django
> ASGI — асинхронный стандарт связи сервера и приложения; на нём работают FastAPI, Starlette и современный Django.
```

```quiz
? По какому адресу FastAPI по умолчанию показывает интерактивную документацию?
- `/help`
- `/swagger.py`
+ `/docs`
> Swagger UI живёт на `/docs`, ReDoc — на `/redoc`, а JSON-схема — на `/openapi.json`.
```

```exercise
# Текст статуса
Напиши функцию `status_line(code)`: для `200` она возвращает `"200 OK"`, для `201` — `"201 Created"`, для `404` — `"404 Not Found"`, для `422` — `"422 Unprocessable Entity"`. Для любого другого кода верни `"<код> Unknown"`, например `"418 Unknown"`.
--- starter
def status_line(code):
    pass
--- tests
assert status_line(200) == "200 OK", "status_line(200) → '200 OK'"
assert status_line(201) == "201 Created", "status_line(201) → '201 Created'"
assert status_line(404) == "404 Not Found", "status_line(404) → '404 Not Found'"
assert status_line(422) == "422 Unprocessable Entity", "status_line(422) → '422 Unprocessable Entity'"
assert status_line(418) == "418 Unknown", "Неизвестный код → '418 Unknown'"
assert status_line(0) == "0 Unknown", "status_line(0) → '0 Unknown'"
--- solution
def status_line(code):
    names = {200: "OK", 201: "Created", 404: "Not Found", 422: "Unprocessable Entity"}
    return f"{code} {names.get(code, 'Unknown')}"
--- hint
Заведи словарь код → название и возьми из него значение через `.get(code, "Unknown")`.
```

```order
# Обработка запроса
Собери функцию, которая ищет обработчик по методу и пути, и вызови её.
--- lines
def handle(routes, method, path):
    func = routes.get((method, path))
    if func is None:
        return 404, {"detail": "Not Found"}
    return 200, func()
print(handle({("GET", "/"): lambda: "hi"}, "GET", "/"))
--- explain
Сначала ищем обработчик, затем обрабатываем случай «не найден» и только потом вызываем найденную функцию. `print` идёт после определения функции.
```

```exercise
# Мини-приложение
Напиши класс `MiniApp` с методом `get(path)`, который работает как декоратор и регистрирует функцию. Метод `handle(path)` вызывает зарегистрированную функцию и возвращает кортеж `(200, результат)`. Если пути нет — возвращает `(404, {"detail": "Not Found"})`. Декорированная функция должна остаться обычной функцией, которую можно вызвать напрямую.
--- starter
class MiniApp:
    pass
--- tests
app = MiniApp()

@app.get("/")
def root():
    return {"ok": True}

@app.get("/n")
def number():
    return 42

assert app.handle("/") == (200, {"ok": True}), "handle('/') → (200, {'ok': True})"
assert app.handle("/n") == (200, 42), "handle('/n') → (200, 42)"
assert app.handle("/zzz") == (404, {"detail": "Not Found"}), "Неизвестный путь → 404"
assert root() == {"ok": True}, "Декоратор должен вернуть исходную функцию"
other = MiniApp()
assert other.handle("/") == (404, {"detail": "Not Found"}), "У каждого приложения своя таблица маршрутов"
--- solution
class MiniApp:
    def __init__(self):
        self.routes = {}

    def get(self, path):
        def decorator(func):
            self.routes[path] = func
            return func
        return decorator

    def handle(self, path):
        func = self.routes.get(path)
        if func is None:
            return 404, {"detail": "Not Found"}
        return 200, func()
--- hint
В `__init__` создай словарь `self.routes`. `get` возвращает внутреннюю функцию `decorator`, которая кладёт `func` в словарь и возвращает её же.
```

```exercise
# Методы и 405
Расширь приложение: класс `Router` с декораторами `get(path)` и `post(path)`. Метод `handle(method, path)` возвращает `(200, результат)` для `GET` и `(201, результат)` для `POST`. Если путь известен, но для этого метода обработчика нет, верни `(405, {"detail": "Method Not Allowed"})`. Если пути нет совсем — `(404, {"detail": "Not Found"})`. Метод `routes()` возвращает отсортированный список строк вида `"GET /items"`.
--- starter
class Router:
    pass
--- tests
r = Router()

@r.get("/items")
def items():
    return ["a", "b"]

@r.post("/items")
def create():
    return {"id": 1}

@r.get("/ping")
def ping():
    return "pong"

assert r.handle("GET", "/items") == (200, ["a", "b"]), "GET /items → 200"
assert r.handle("POST", "/items") == (201, {"id": 1}), "POST /items → 201"
assert r.handle("POST", "/ping") == (405, {"detail": "Method Not Allowed"}), "POST /ping → 405"
assert r.handle("GET", "/nope") == (404, {"detail": "Not Found"}), "GET /nope → 404"
assert r.handle("DELETE", "/nope") == (404, {"detail": "Not Found"}), "Нет пути вообще → 404, а не 405"
assert r.routes() == ["GET /items", "GET /ping", "POST /items"], "routes() → отсортированный список"
assert Router().routes() == [], "Пустой роутер → пустой список"
--- solution
class Router:
    def __init__(self):
        self.table = {}

    def _register(self, method, path):
        def decorator(func):
            self.table[(method, path)] = func
            return func
        return decorator

    def get(self, path):
        return self._register("GET", path)

    def post(self, path):
        return self._register("POST", path)

    def handle(self, method, path):
        func = self.table.get((method, path))
        if func is not None:
            return (201 if method == "POST" else 200), func()
        if any(p == path for _, p in self.table):
            return 405, {"detail": "Method Not Allowed"}
        return 404, {"detail": "Not Found"}

    def routes(self):
        return sorted(f"{m} {p}" for m, p in self.table)
--- hint
Храни функции в словаре с ключом `(метод, путь)`. Если ключа нет, проверь, встречается ли такой путь с другим методом: тогда 405, иначе 404.
```

```exercise
# Автодокументация
Напиши функцию `make_docs(router_table)`. На вход приходит словарь `{(метод, путь): функция}`. Верни словарь `{путь: {метод_в_нижнем_регистре: описание}}`, где описание — первая строка докстринга функции без пробелов по краям, а если докстринга нет — имя функции. Пути и методы объединяй: у одного пути может быть несколько методов.
--- starter
def make_docs(router_table):
    return {}
--- tests
def list_items():
    """Список товаров
    с подробностями"""

def create_item():
    """  Создать товар  """

def ping():
    pass

table = {("GET", "/items"): list_items, ("POST", "/items"): create_item, ("GET", "/ping"): ping}
assert make_docs(table) == {
    "/items": {"get": "Список товаров", "post": "Создать товар"},
    "/ping": {"get": "ping"},
}, "Методы одного пути собираются вместе, описание берётся из докстринга"
assert make_docs({}) == {}, "Пустая таблица → пустая документация"
--- solution
def make_docs(router_table):
    docs = {}
    for (method, path), func in router_table.items():
        if func.__doc__ and func.__doc__.strip():
            text = func.__doc__.strip().splitlines()[0].strip()
        else:
            text = func.__name__
        docs.setdefault(path, {})[method.lower()] = text
    return docs
--- hint
Докстринг лежит в `func.__doc__` (может быть `None`). Возьми `.strip().splitlines()[0]`, а для вложенного словаря удобен `setdefault(path, {})`.
```
