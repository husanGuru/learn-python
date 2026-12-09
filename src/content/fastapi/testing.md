---
title: "Тестирование API"
xp: 35
minutes: 22
---

API, который проверяется только «открыл `/docs` и потыкал», ломается при каждой правке. Автотесты превращают проверку в одну команду. Во FastAPI это особенно приятно: приложение можно вызывать прямо из теста, без запуска сервера и сети.

В уроке про тестирование ты уже работал с `pytest` и `assert`. Теперь применим это к API:

- **TestClient** делает запросы к приложению «внутри процесса» и возвращает ответ со статусом и JSON;
- **dependency_overrides** подменяет базу, текущего пользователя и всё внешнее;
- **фикстуры** `pytest` готовят чистое окружение для каждого теста.

## Как выглядят тесты на TestClient

`TestClient` и сервер в браузере недоступны, поэтому читаем код:

```python static
# test_items.py
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_read_item():
    response = client.get("/items/1")
    assert response.status_code == 200
    assert response.json() == {"id": 1, "title": "Хлеб"}

def test_item_not_found():
    response = client.get("/items/999")
    assert response.status_code == 404
    assert response.json() == {"detail": "Товар не найден"}

def test_create_item_validation():
    response = client.post("/items", json={"title": ""})
    assert response.status_code == 422

def test_create_item():
    response = client.post("/items", json={"title": "Молоко", "price": 89.9})
    assert response.status_code == 201
    assert response.json()["title"] == "Молоко"
```

`client.get(...)` и `client.post(..., json=...)` повторяют API библиотеки `httpx`. Тест запускается командой `pytest`.

Чтобы понять, что происходит под капотом, соберём игрушечное приложение и клиент.

## Обработчик — обычная функция

Самое простое: обработчик это функция, а значит, её можно проверить без всякого HTTP.

```python
ITEMS = {1: {"id": 1, "title": "Хлеб"}, 2: {"id": 2, "title": "Молоко"}}

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail

def read_item(item_id):
    item = ITEMS.get(item_id)
    if item is None:
        raise HTTPError(404, "Товар не найден")
    return item

assert read_item(1) == {"id": 1, "title": "Хлеб"}

try:
    read_item(99)
except HTTPError as e:
    assert e.status_code == 404
    assert e.detail == "Товар не найден"
else:
    raise AssertionError("ожидали 404")

print("тесты обработчика прошли")
```

Это быстрые тесты. Но они не проверяют маршрутизацию, коды ответов и JSON: для этого нужен клиент.

## Мини-приложение и мини-клиент

```python
import re

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail

class Response:
    def __init__(self, status_code, body):
        self.status_code = status_code
        self._body = body

    def json(self):
        return self._body

class MiniApp:
    def __init__(self):
        self.routes = []

    def route(self, method, path):
        def decorator(func):
            pattern = re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", path)
            self.routes.append((method, re.compile(f"^{pattern}$"), func))
            return func
        return decorator

    def request(self, method, path, json=None):
        path_exists = False
        for m, regex, func in self.routes:
            match = regex.match(path)
            if not match:
                continue
            if m != method:
                path_exists = True
                continue
            kwargs = {k: int(v) if v.isdigit() else v for k, v in match.groupdict().items()}
            if json is not None:
                kwargs["body"] = json
            try:
                return Response(200, func(**kwargs))
            except HTTPError as e:
                return Response(e.status_code, {"detail": e.detail})
        if path_exists:
            return Response(405, {"detail": "Method Not Allowed"})
        return Response(404, {"detail": "Not Found"})

class TestClient:
    def __init__(self, app):
        self.app = app

    def get(self, path):
        return self.app.request("GET", path)

    def post(self, path, json=None):
        return self.app.request("POST", path, json)

app = MiniApp()
ITEMS = {1: "Хлеб"}

@app.route("GET", "/items/{item_id}")
def read_item(item_id):
    if item_id not in ITEMS:
        raise HTTPError(404, "Товар не найден")
    return {"id": item_id, "title": ITEMS[item_id]}

@app.route("POST", "/items")
def create_item(body):
    new_id = max(ITEMS) + 1
    ITEMS[new_id] = body["title"]
    return {"id": new_id, "title": body["title"]}

client = TestClient(app)

r = client.get("/items/1")
assert r.status_code == 200 and r.json() == {"id": 1, "title": "Хлеб"}

assert client.get("/items/42").status_code == 404
assert client.get("/nope").status_code == 404
assert client.post("/items/1").status_code == 405

r = client.post("/items", json={"title": "Молоко"})
assert r.json() == {"id": 2, "title": "Молоко"}
assert client.get("/items/2").json()["title"] == "Молоко"
print("все проверки пройдены")
```

Тест выглядит как обращение к настоящему API, но сети нет: клиент зовёт приложение напрямую. Именно так работает `fastapi.testclient.TestClient`.

## Подмена зависимостей

Тесты не должны ходить в боевую базу и в сеть. Раз обработчик получает базу через `Depends`, в тесте подставляем фальшивую.

```python
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

class App:
    def __init__(self):
        self.handlers = {}
        self.dependency_overrides = {}

    def get(self, path):
        def deco(func):
            self.handlers[path] = func
            return func
        return deco

    def request(self, path):
        func = self.handlers[path]
        kwargs = {}
        for name, p in inspect.signature(func).parameters.items():
            if isinstance(p.default, Depends):
                provider = self.dependency_overrides.get(p.default.func, p.default.func)
                kwargs[name] = provider()
        return func(**kwargs)

def get_db():
    raise RuntimeError("боевая база недоступна в тестах")

app = App()

@app.get("/users")
def list_users(db=Depends(get_db)):
    return sorted(db)

def fake_db():
    return {"Аня": 1, "Борис": 2}

app.dependency_overrides[get_db] = fake_db
assert app.request("/users") == ["Аня", "Борис"]

app.dependency_overrides.clear()
try:
    app.request("/users")
except RuntimeError as e:
    print("без подмены:", e)
print("подмена работает")
```

Во FastAPI это `app.dependency_overrides[get_db] = fake_db`. После теста подмены обязательно очищают, иначе они «протекут» в другие тесты.

```predict
overrides = {}

def get_db():
    return "real"

def call():
    return overrides.get(get_db, get_db)()

overrides[get_db] = lambda: "fake"
first = call()
overrides.clear()
print(first, call())
--- explain
Пока подмена лежала в `overrides`, вызов получал `fake`. После `clear()` словарь пуст, и вместо подмены берётся настоящая функция: `real`. Если забыть `clear()`, фальшивая зависимость «протечёт» в следующие тесты.
```

## Фикстуры: чистое окружение на каждый тест

В `pytest` подготовку и уборку оформляют фикстурой с `yield`. Это тот же приём, что и зависимость с `yield`. Смоделируем:

```python
import sqlite3

def db():
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)")
    try:
        yield con
    finally:
        con.close()

def run_test(test, *fixtures):
    gens, args = [], []
    for fixture in fixtures:
        gen = fixture()
        args.append(next(gen))
        gens.append(gen)
    try:
        test(*args)
    finally:
        for gen in reversed(gens):
            next(gen, None)
    print(test.__name__, "ok")

def test_insert(db):
    db.execute("INSERT INTO users (name) VALUES ('Аня')")
    assert db.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 1

def test_starts_empty(db):
    assert db.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0

run_test(test_insert, db)
run_test(test_starts_empty, db)
```

Второй тест видит пустую таблицу, хотя первый вставил строку: у каждого теста своя свежая база в памяти. Тесты не должны зависеть друг от друга и от порядка запуска.

Настоящая фикстура для FastAPI и SQLAlchemy:

```python static
# conftest.py
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app

@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(engine)

    def override_get_db():
        with TestingSession() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()
```

`StaticPool` нужен, чтобы все подключения делили одну базу `sqlite://` в памяти, иначе каждое соединение увидит пустую.

## Одна проверка, много случаев

Один и тот же тест часто нужно прогнать на разных данных. В `pytest` для этого есть `@pytest.mark.parametrize`, а суть проста: цикл по таблице случаев.

```python
def discount(price, percent):
    if not 0 <= percent <= 100:
        raise ValueError("процент вне диапазона")
    return round(price * (100 - percent) / 100, 2)

cases = [
    ((100, 0), 100),
    ((100, 25), 75),
    ((99.99, 10), 89.99),
    ((0, 50), 0),
    ((100, 100), 0),
]

for args, expected in cases:
    got = discount(*args)
    assert got == expected, f"discount{args}: ждали {expected}, получили {got}"

for bad in (-1, 101):
    try:
        discount(100, bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"{bad}% должно давать ошибку")

print("все случаи прошли")
```

Граничные значения (`0`, `100`, `-1`, `101`) ловят больше ошибок, чем «обычные» числа.

Когда тест падает, сообщение в `assert` помогает быстро понять причину:

```python error
def is_adult(age):
    return age > 18   # ошибка: в 18 лет уже совершеннолетний

assert is_adult(18), "в 18 лет человек уже взрослый"
```

Тесты нашли баг на границе: правильное условие `age >= 18`.

## Что тестировать в API

- **Успешный путь**: статус 200/201 и тело ответа.
- **Ошибки**: 404 для отсутствующего, 422 для неверных данных, 401/403 без токена или без прав.
- **Побочные эффекты**: после `POST` запись действительно видна по `GET`.
- **Границы**: пустой список, нулевая страница, очень длинная строка.

Для защищённых маршрутов токен передают заголовком:

```python static
def test_me_requires_auth(client):
    assert client.get("/me").status_code == 401

def test_me_with_token(client):
    token = client.post("/token", data={"username": "anna", "password": "secret"}).json()["access_token"]
    response = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json()["username"] == "anna"
```

```tip
Тест должен падать по одной понятной причине. Если в одном тесте десять `assert`, а упал пятый, остальные пять останутся непроверенными. Для разных сценариев пиши отдельные тесты.
```

```info
Для асинхронных обработчиков и запросов во время теста используют `httpx.AsyncClient(transport=ASGITransport(app=app), base_url="http://test")` вместе с `pytest-asyncio` или `anyio`. Обычный `TestClient` покрывает большинство случаев и умеет работать и с `async def`-обработчиками.
```

```quiz
? Почему в тестах API удобно подменять зависимость с базой через `dependency_overrides`?
- Чтобы тесты работали с боевыми данными
+ Чтобы тесты шли на изолированной тестовой базе и не трогали настоящие данные
- Потому что без подмены `TestClient` не запускается
> Обработчик получает базу снаружи, поэтому в тесте подставляем безопасную (например, SQLite в памяти) и не меняем код обработчика.
```

```quiz
? Какой статус ожидать, если отправить `POST` с телом, не прошедшим валидацию Pydantic?
- 400
- 404
+ 422
> FastAPI отвечает 422 Unprocessable Entity и описывает, какие поля не прошли проверку.
```

```quiz
? Зачем после теста вызывать `app.dependency_overrides.clear()`?
- Чтобы освободить память
+ Чтобы подмена не повлияла на другие тесты, использующие то же приложение
- Это нужно только для асинхронных тестов
> `app` общий для всех тестов процесса. Забытая подмена приведёт к тому, что следующий тест неожиданно будет работать с фальшивой зависимостью.
```

```exercise
# Проверка JSON по образцу
Напиши `json_contains(actual, expected)`. Она возвращает `True`, если `actual` содержит всё из `expected`. Для словарей: каждый ключ из `expected` должен быть в `actual` и значения должны совпадать по этому же правилу (рекурсивно), а лишние ключи в `actual` допустимы. Для списков: длины равны и элементы совпадают попарно по тому же правилу. Остальные значения сравниваются через `==`.
--- starter
def json_contains(actual, expected):
    return actual == expected
--- tests
assert json_contains({"id": 1, "title": "Хлеб"}, {"id": 1}) is True, "Лишние ключи в ответе допустимы"
assert json_contains({"id": 1}, {"id": 1, "title": "Хлеб"}) is False, "Не хватает ключа title"
assert json_contains({"id": 1}, {"id": 2}) is False, "Значения различаются"
assert json_contains({"user": {"id": 5, "name": "Аня"}}, {"user": {"name": "Аня"}}) is True, "Вложенные словари проверяются рекурсивно"
assert json_contains({"user": {"id": 5}}, {"user": {"name": "Аня"}}) is False, "Во вложенном нет name"
assert json_contains([{"id": 1, "a": 0}, {"id": 2, "a": 0}], [{"id": 1}, {"id": 2}]) is True, "Списки сравниваются попарно"
assert json_contains([{"id": 1}], [{"id": 1}, {"id": 2}]) is False, "Разная длина списков"
assert json_contains([1, 2, 3], [1, 2, 3]) is True, "Списки чисел"
assert json_contains([1, 2], [2, 1]) is False, "Порядок элементов важен"
assert json_contains("a", "a") is True, "Строки сравниваются через =="
assert json_contains(0, False) is True, "Сравнение по == (0 == False)"
assert json_contains({}, {}) is True, "Пустые словари"
--- solution
def json_contains(actual, expected):
    if isinstance(expected, dict):
        if not isinstance(actual, dict):
            return False
        return all(k in actual and json_contains(actual[k], v) for k, v in expected.items())
    if isinstance(expected, list):
        if not isinstance(actual, list) or len(actual) != len(expected):
            return False
        return all(json_contains(a, e) for a, e in zip(actual, expected))
    return actual == expected
--- hint
Разбери три случая: `expected` это словарь, список или что-то простое. Для словаря и списка вызывай `json_contains` рекурсивно для вложенных значений.
```

```order
# Фикстура с уборкой
Собери фикстуру с `yield` и вручную прогони «тест» через неё: после теста должна напечататься уборка.
--- lines
def db():
    items = []
    try:
        yield items
    finally:
        print("cleanup")
gen = db()
items = next(gen)
items.append(1)
next(gen, None)
--- explain
Фикстура готовит данные до `yield` и убирает за собой в `finally` после него. Сначала создаём генератор, берём значение через `next`, «работаем» с ним, а вторым `next` запускаем уборку.
```

```exercise
# Таблица случаев
Напиши `run_cases(func, cases)`. Каждый случай — кортеж `(args, expected)`, где `args` это кортеж аргументов. Если `expected` — класс исключения, случай проходит, когда `func(*args)` выбросила именно такое исключение (или его наследника). Иначе случай проходит, когда результат равен `expected`. Верни список индексов упавших случаев (пустой список, если всё прошло). Исключение, которого не ждали, тоже считается падением, но не должно ломать весь прогон.
--- starter
def run_cases(func, cases):
    return []
--- tests
def div(a, b):
    return a / b

good = [((6, 3), 2), ((1, 4), 0.25), ((1, 0), ZeroDivisionError), ((0, 5), 0)]
assert run_cases(div, good) == [], "Все случаи верны: пустой список"

bad = [((6, 3), 2), ((6, 3), 3), ((1, 0), 5), ((1, 0), ValueError), ((2, 2), ZeroDivisionError)]
assert run_cases(div, bad) == [1, 2, 3, 4], "Упали случаи 1, 2, 3 и 4: " + str(run_cases(div, bad))

assert run_cases(div, []) == [], "Пустая таблица: пустой список"
assert run_cases(div, [((1, 0), ArithmeticError)]) == [], "Наследник исключения подходит"
assert run_cases(str.upper, [(("abc",), "ABC"), (("",), "")]) == [], "Работает с любыми функциями"
assert run_cases(len, [((5,), TypeError), ((5,), 0)]) == [1], "TypeError ожидаем, а 0 нет"
--- solution
def run_cases(func, cases):
    failed = []
    for i, (args, expected) in enumerate(cases):
        try:
            got = func(*args)
        except Exception as e:
            ok = isinstance(expected, type) and issubclass(expected, BaseException) and isinstance(e, expected)
        else:
            ok = not (isinstance(expected, type) and issubclass(expected, BaseException)) and got == expected
        if not ok:
            failed.append(i)
    return failed
--- hint
Используй `enumerate`. Ожидаемое исключение узнаешь по `isinstance(expected, type) and issubclass(expected, BaseException)`. Вызов функции оберни в `try/except Exception`.
```

```exercise
# Свой TestClient
Класс `HTTPError(status_code, detail)` уже написан. Реализуй `MiniApp`. Метод `route(method, path, handler)` регистрирует маршрут; путь может содержать параметры вида `{item_id}`. Метод `request(method, path, json=None)` возвращает кортеж `(status_code, body)`. Обработчик вызывается с именованными аргументами: параметры пути (если значение состоит из цифр, преобразуй в `int`) и `body=json`, если `json` передан. Результат обработчика идёт в тело ответа со статусом 200. Если обработчик выбросил `HTTPError`, ответ `(e.status_code, {"detail": e.detail})`. Нет такого пути — `(404, {"detail": "Not Found"})`; путь есть, но с другим методом — `(405, {"detail": "Method Not Allowed"})`.
--- starter
import re

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail

class MiniApp:
    def __init__(self):
        self.routes = []

    def route(self, method, path, handler):
        pass

    def request(self, method, path, json=None):
        return (500, None)
--- tests
app = MiniApp()
DB = {1: "Хлеб"}

def read_item(item_id):
    if item_id not in DB:
        raise HTTPError(404, "нет такого")
    return {"id": item_id, "title": DB[item_id]}

def create_item(body):
    DB[len(DB) + 1] = body["title"]
    return {"created": body["title"]}

def read_user_item(user, item_id):
    return [user, item_id]

app.route("GET", "/items/{item_id}", read_item)
app.route("POST", "/items", create_item)
app.route("GET", "/users/{user}/items/{item_id}", read_user_item)

assert app.request("GET", "/items/1") == (200, {"id": 1, "title": "Хлеб"}), "Параметр пути приходит как int"
assert app.request("GET", "/items/7") == (404, {"detail": "нет такого"}), "HTTPError из обработчика превращается в ответ"
assert app.request("POST", "/items", json={"title": "Чай"}) == (200, {"created": "Чай"}), "Тело запроса передаётся как body"
assert app.request("GET", "/items/2") == (200, {"id": 2, "title": "Чай"}), "POST действительно изменил данные"
assert app.request("GET", "/users/anna/items/5") == (200, ["anna", 5]), "Несколько параметров: строка остаётся строкой, цифры становятся int"
assert app.request("GET", "/nothing") == (404, {"detail": "Not Found"}), "Нет маршрута: 404"
assert app.request("GET", "/items") == (405, {"detail": "Method Not Allowed"}), "Путь есть, метод другой: 405"
assert app.request("DELETE", "/items/1") == (405, {"detail": "Method Not Allowed"}), "DELETE не зарегистрирован: 405"
assert app.request("GET", "/items/1/extra") == (404, {"detail": "Not Found"}), "Путь должен совпадать целиком"
--- solution
import re

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail

class MiniApp:
    def __init__(self):
        self.routes = []

    def route(self, method, path, handler):
        pattern = re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", path)
        self.routes.append((method, re.compile(f"^{pattern}$"), handler))

    def request(self, method, path, json=None):
        path_exists = False
        for m, regex, handler in self.routes:
            match = regex.match(path)
            if not match:
                continue
            if m != method:
                path_exists = True
                continue
            kwargs = {k: int(v) if v.isdigit() else v for k, v in match.groupdict().items()}
            if json is not None:
                kwargs["body"] = json
            try:
                return 200, handler(**kwargs)
            except HTTPError as e:
                return e.status_code, {"detail": e.detail}
        if path_exists:
            return 405, {"detail": "Method Not Allowed"}
        return 404, {"detail": "Not Found"}
--- hint
Путь превращай в регулярное выражение: `re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", path)`, оберни в `^...$`. Если путь совпал, но метод другой, запомни это и продолжи поиск: в конце вернёшь 405, а иначе 404.
```

```exercise
# Приложение с подменой зависимостей
Классы `Depends` и `HTTPError` уже написаны. Реализуй `App` с атрибутом `dependency_overrides` (словарь `{оригинал: замена}`). Метод `get(path, handler)` регистрирует обработчик без параметров пути. Метод `request(path)` вызывает обработчик и возвращает `(status, body)`. Параметры обработчика, у которых значение по умолчанию `Depends(f)`, разрешаются вызовом `f()` (или замены из `dependency_overrides`, если она есть). Зависимость может быть генератором: тогда берётся значение через `next`, а после ответа (даже при ошибке) генератор нужно продолжить для уборки. `HTTPError` превращается в `(e.status_code, {"detail": e.detail})`, неизвестный путь — `(404, {"detail": "Not Found"})`, успех — `(200, результат)`.
--- starter
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail

class App:
    def __init__(self):
        self.handlers = {}
        self.dependency_overrides = {}

    def get(self, path, handler):
        pass

    def request(self, path):
        return (500, None)
--- tests
log = []

def get_db():
    raise RuntimeError("боевая база недоступна")

def fake_db():
    log.append("open")
    try:
        yield {"Аня": 30, "Борис": 17}
    finally:
        log.append("close")

def users(db=Depends(get_db)):
    return sorted(db)

def adult(db=Depends(get_db)):
    raise HTTPError(403, "нельзя") if len(db) < 5 else None

def plain():
    return "pong"

app = App()
app.get("/users", users)
app.get("/adult", adult)
app.get("/ping", plain)

assert app.request("/ping") == (200, "pong"), "Обработчик без зависимостей"
assert app.request("/nothing") == (404, {"detail": "Not Found"}), "Неизвестный путь: 404"

app.dependency_overrides[get_db] = fake_db
assert app.request("/users") == (200, ["Аня", "Борис"]), "Подмена применяется"
assert log == ["open", "close"], "Генератор закрыт после ответа: " + str(log)

log.clear()
assert app.request("/adult") == (403, {"detail": "нельзя"}), "HTTPError превращается в ответ"
assert log == ["open", "close"], "Генератор закрыт и при ошибке: " + str(log)

app.dependency_overrides.clear()
try:
    app.request("/users")
    raised = False
except RuntimeError:
    raised = True
assert raised, "Без подмены вызывается настоящая зависимость, и её ошибка (не HTTPError) не глотается"
--- solution
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail

class App:
    def __init__(self):
        self.handlers = {}
        self.dependency_overrides = {}

    def get(self, path, handler):
        self.handlers[path] = handler

    def request(self, path):
        handler = self.handlers.get(path)
        if handler is None:
            return 404, {"detail": "Not Found"}
        gens = []
        try:
            kwargs = {}
            for name, p in inspect.signature(handler).parameters.items():
                if isinstance(p.default, Depends):
                    provider = self.dependency_overrides.get(p.default.func, p.default.func)
                    value = provider()
                    if inspect.isgenerator(value):
                        gens.append(value)
                        value = next(value)
                    kwargs[name] = value
            return 200, handler(**kwargs)
        except HTTPError as e:
            return e.status_code, {"detail": e.detail}
        finally:
            for gen in reversed(gens):
                next(gen, None)
--- hint
Внутри `request` собери `kwargs` по `inspect.signature`, для подмены используй `self.dependency_overrides.get(оригинал, оригинал)`. Всё это оберни в `try/except HTTPError/finally`, а в `finally` продолжи запомненные генераторы.
```
