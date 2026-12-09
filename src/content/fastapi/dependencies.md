---
title: "Внедрение зависимостей"
xp: 35
minutes: 20
---

Почти каждому обработчику нужно одно и то же: подключение к базе, текущий пользователь, настройки, параметры пагинации. Если писать это в каждой функции, получится копипаста, а тестировать такой код больно.

В FastAPI для этого есть **зависимости** (`Depends`). Обработчик просто объявляет в параметрах: «мне нужно вот это». Фреймворк сам вызывает нужные функции, собирает результаты и подаёт их в обработчик. Такой приём называется **внедрением зависимостей** (dependency injection, DI).

## Как это выглядит во FastAPI

Сервер в браузере не запустится, поэтому настоящий код пока только читаем:

```python static
from typing import Annotated
from fastapi import Depends, FastAPI

app = FastAPI()

def pagination(skip: int = 0, limit: int = 10) -> dict:
    return {"skip": skip, "limit": min(limit, 100)}

Pagination = Annotated[dict, Depends(pagination)]

@app.get("/items")
def list_items(page: Pagination):
    return {"page": page}

@app.get("/users")
def list_users(page: Pagination):
    return {"page": page}
```

`skip` и `limit` в зависимости — это обычные query-параметры, FastAPI достанет их из `?skip=5&limit=20`. А `Annotated[dict, Depends(pagination)]` мы один раз назвали `Pagination` и теперь используем где угодно.

Чтобы понять магию, соберём такой механизм сами.

## Без зависимостей: копипаста

```python
def get_settings():
    return {"db": "app.db", "debug": True}

def handler_a(query):
    settings = get_settings()
    limit = min(int(query.get("limit", 10)), 100)
    return f"A: db={settings['db']}, limit={limit}"

def handler_b(query):
    settings = get_settings()
    limit = min(int(query.get("limit", 10)), 100)
    return f"B: db={settings['db']}, limit={limit}"

print(handler_a({"limit": "500"}))
print(handler_b({}))
```

Одни и те же три строки в каждом обработчике. Забудешь `min(..., 100)` в одном месте — получишь дыру.

```flow
Запрос | приходит `GET /users/1`, FastAPI находит обработчик `read_user`
Сигнатура | читаются параметры обработчика и их `Depends(...)`, строится дерево зависимостей
get_db | вызывается первой: открывает сессию и отдаёт её через `yield`
get_current_user | получает `db` из кэша запроса и возвращает пользователя
Обработчик | вызывается с готовыми значениями и возвращает результат
После yield | `finally` в зависимостях закрывает сессию, ответ уходит клиенту
```

## Мини-контейнер: смотрим на сигнатуру

Главный трюк FastAPI: он читает параметры функции через `inspect.signature` и решает, что подставить. Сделаем свой `Depends` и резолвер:

```python
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

def solve(func, query):
    kwargs = {}
    for name, param in inspect.signature(func).parameters.items():
        if isinstance(param.default, Depends):
            kwargs[name] = solve(param.default.func, query)
        elif name in query:
            kwargs[name] = query[name]
    return func(**kwargs)

def pagination(skip=0, limit=10):
    return {"skip": int(skip), "limit": min(int(limit), 100)}

def list_items(page=Depends(pagination), q=""):
    return f"поиск {q!r}, страница {page}"

print(solve(list_items, {"q": "кот", "limit": "500"}))
print(solve(list_items, {}))
```

Резолвер сам решил: для `page` вызвать `pagination`, для `q` взять значение из запроса. Обработчик не знает, откуда что взялось.

## Вложенные зависимости и кэш

Зависимость сама может зависеть от других: «текущий пользователь» нуждается в «соединении с базой». Если одна зависимость нужна дважды за запрос, FastAPI вызывает её **один раз** и переиспользует результат (кэш на время запроса).

```python
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

calls = []

def solve(func, cache):
    kwargs = {}
    for name, param in inspect.signature(func).parameters.items():
        if isinstance(param.default, Depends):
            dep = param.default.func
            if dep not in cache:
                cache[dep] = solve(dep, cache)
            kwargs[name] = cache[dep]
    return func(**kwargs)

def get_db():
    calls.append("get_db")
    return "соединение"

def get_user(db=Depends(get_db)):
    calls.append("get_user")
    return f"пользователь из {db}"

def get_orders(db=Depends(get_db)):
    calls.append("get_orders")
    return f"заказы из {db}"

def handler(user=Depends(get_user), orders=Depends(get_orders)):
    return user, orders

print(solve(handler, {}))
print(calls)
```

`get_db` нужна и пользователю, и заказам, но в списке вызовов она одна.

## Зависимости с yield: открыть и закрыть

Сессию БД надо не только открыть, но и закрыть, даже если обработчик упал. Для этого зависимость пишут как генератор: до `yield` — подготовка, после — уборка.

```python
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

log = []

def get_session():
    log.append("открыли сессию")
    try:
        yield "SESSION"
    finally:
        log.append("закрыли сессию")

def run(handler):
    stack = []
    kwargs = {}
    for name, param in inspect.signature(handler).parameters.items():
        if isinstance(param.default, Depends):
            result = param.default.func()
            if inspect.isgenerator(result):
                stack.append(result)
                result = next(result)
            kwargs[name] = result
    try:
        return handler(**kwargs)
    finally:
        for gen in reversed(stack):
            next(gen, None)

def good(session=Depends(get_session)):
    log.append(f"работаем с {session}")
    return "ок"

def bad(session=Depends(get_session)):
    raise ValueError("сломались")

print(run(good))
try:
    run(bad)
except ValueError as e:
    print("ошибка:", e)
print(log)
```

В журнале сессия закрыта оба раза: `finally` после `yield` выполняется и при успехе, и при ошибке. Во FastAPI это записывается так:

```python static
from collections.abc import Generator
from typing import Annotated
from fastapi import Depends, FastAPI
from sqlalchemy.orm import Session

app = FastAPI()

def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

DbDep = Annotated[Session, Depends(get_db)]

@app.get("/users/{user_id}")
def read_user(user_id: int, db: DbDep):
    return db.get(User, user_id)
```

```predict
log = []

def dep(name):
    log.append("open " + name)
    yield name
    log.append("close " + name)

gens = [dep("db"), dep("session")]
for g in gens:
    next(g)
for g in reversed(gens):
    next(g, None)
print(log)
--- explain
Зависимости открываются в порядке объявления, а закрываются в обратном: как вложенные `with`. Сначала закрывается `session`, которая могла использовать `db`, и только потом сама `db`.
```

## Подмена зависимостей в тестах

Главная награда от DI: обработчик не создаёт зависимости сам, поэтому в тесте их легко заменить. Во FastAPI для этого есть `app.dependency_overrides`:

```python static
def fake_db():
    return {"1": "Аня"}

app.dependency_overrides[get_db] = fake_db
```

Смоделируем: тот же резолвер, но с таблицей подмен.

```python
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

overrides = {}

def solve(func):
    kwargs = {}
    for name, param in inspect.signature(func).parameters.items():
        if isinstance(param.default, Depends):
            dep = overrides.get(param.default.func, param.default.func)
            kwargs[name] = solve(dep)
    return func(**kwargs)

def real_db():
    raise RuntimeError("нет доступа к боевой базе")

def fake_db():
    return {"1": "Аня"}

def read_user(db=Depends(real_db)):
    return db["1"]

overrides[real_db] = fake_db
print(solve(read_user))
```

Ни строчки в `read_user` менять не пришлось.

## Зависимости на весь роутер

Если проверка нужна всем маршрутам группы (например, ключ API), её вешают на роутер, а значение результата не используют:

```python static
from typing import Annotated
from fastapi import APIRouter, Depends, Header, HTTPException

def require_api_key(x_api_key: Annotated[str, Header()]):
    if x_api_key != "secret":
        raise HTTPException(status_code=401, detail="Неверный ключ")

router = APIRouter(prefix="/admin", dependencies=[Depends(require_api_key)])

@router.get("/stats")
def stats():
    return {"users": 42}
```

```tip
Используй `Annotated[Тип, Depends(...)]` и давай такому псевдониму имя (`DbDep`, `CurrentUser`). Сигнатуры обработчиков остаются короткими, а зависимости можно переиспользовать.
```

```info
FastAPI кэширует результат зависимости в рамках одного запроса. Если нужен свежий вызов каждый раз, пишут `Depends(func, use_cache=False)`.
```

```quiz
? Что делает код после `yield` в зависимости-генераторе?
- Выполняется до обработчика, подготавливает ресурс
+ Выполняется после обработки запроса, обычно закрывает ресурс
- Никогда не выполняется
> Всё до `yield` — подготовка, значение после `yield` уходит в обработчик, а остаток функции отрабатывает по завершении запроса.
```

```quiz
? Две зависимости обработчика используют `Depends(get_db)`. Сколько раз за запрос вызовется `get_db`?
- Дважды, по разу на каждую
+ Один раз, результат берётся из кэша запроса
- Ни разу, FastAPI вызывает только обработчик
> Результат зависимости кэшируется на время запроса, поэтому соединение создаётся один раз.
```

```quiz
? Зачем нужен `app.dependency_overrides`?
- Чтобы ускорить сервер
+ Чтобы в тестах подменять настоящие зависимости (например, базу) на поддельные
- Чтобы запретить использование `Depends`
> Обработчик получает зависимости снаружи, поэтому в тестах их можно заменить, не трогая код обработчика.
```

```exercise
# Зависимость пагинации
Напиши функцию `pagination(skip=0, limit=10)`, возвращающую словарь `{"skip": ..., "limit": ...}`. Отрицательный `skip` заменяется на 0, `limit` меньше 1 заменяется на 1, больше 100 — на 100.
--- starter
def pagination(skip=0, limit=10):
    pass
--- tests
assert pagination() == {"skip": 0, "limit": 10}, "Значения по умолчанию: skip=0, limit=10"
assert pagination(5, 20) == {"skip": 5, "limit": 20}, "pagination(5, 20) возвращает те же значения"
assert pagination(-3, 10)["skip"] == 0, "Отрицательный skip становится 0"
assert pagination(0, 500)["limit"] == 100, "limit больше 100 обрезается до 100"
assert pagination(0, 0)["limit"] == 1, "limit меньше 1 становится 1"
assert pagination(0, -7)["limit"] == 1, "Отрицательный limit тоже становится 1"
assert pagination(0, 100)["limit"] == 100, "100 допустимо"
--- solution
def pagination(skip=0, limit=10):
    skip = max(skip, 0)
    limit = min(max(limit, 1), 100)
    return {"skip": skip, "limit": limit}
--- hint
Используй `max(skip, 0)` для нижней границы и `min(max(limit, 1), 100)` для зажатия лимита в диапазон.
```

```exercise
# Резолвер с вложенными зависимостями
Класс `Depends` уже готов. Напиши `solve(func, **params)`: для каждого параметра `func` через `inspect.signature` — если значение по умолчанию это `Depends`, рекурсивно вызови `solve` для его функции и передай результат; иначе, если имя есть в `params`, передай значение оттуда; иначе оставь значение по умолчанию. В конце вызови `func` и верни результат.
--- starter
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

def solve(func, **params):
    pass
--- tests
def base():
    return 10

def doubled(b=Depends(base)):
    return b * 2

def handler(d=Depends(doubled), x=1, y=5):
    return d + x + y

assert solve(base) == 10, "Функция без параметров просто вызывается"
assert solve(doubled) == 20, "Зависимость подставляется"
assert solve(handler) == 26, "Вложенные зависимости и значения по умолчанию: 20 + 1 + 5"
assert solve(handler, x=100) == 125, "Параметр x берётся из params"
assert solve(handler, x=0, y=0) == 20, "Нулевые значения из params не теряются"
def other(name, d=Depends(base)):
    return f"{name}:{d}"
assert solve(other, name="Аня") == "Аня:10", "Обязательный параметр приходит из params"
--- solution
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

def solve(func, **params):
    kwargs = {}
    for name, p in inspect.signature(func).parameters.items():
        if isinstance(p.default, Depends):
            kwargs[name] = solve(p.default.func, **params)
        elif name in params:
            kwargs[name] = params[name]
    return func(**kwargs)
--- hint
Пройди по `inspect.signature(func).parameters.items()`, собери словарь `kwargs`, затем верни `func(**kwargs)`. Для `Depends` вызови `solve` рекурсивно.
```

```exercise
# Зависимости с закрытием ресурса
Напиши `run(handler)`. Параметры `handler` со значением `Depends(...)` разрешаются так: вызови функцию зависимости (у неё нет своих зависимостей); если вернулся генератор, возьми значение через `next` и запомни генератор. После работы обработчика (даже если он выбросил исключение) продолжи запомненные генераторы в обратном порядке, чтобы выполнилась уборка. Верни результат обработчика.
--- starter
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

def run(handler):
    pass
--- tests
log = []

def conn():
    log.append("open conn")
    try:
        yield "C"
    finally:
        log.append("close conn")

def session():
    log.append("open session")
    try:
        yield "S"
    finally:
        log.append("close session")

def plain():
    return "P"

def ok(c=Depends(conn), s=Depends(session), p=Depends(plain)):
    log.append("handler")
    return c + s + p

assert run(ok) == "CSP", "Обработчик получает значения зависимостей"
assert log == ["open conn", "open session", "handler", "close session", "close conn"], "Закрытие идёт в обратном порядке: " + str(log)

log.clear()
def boom(c=Depends(conn)):
    raise KeyError("x")

try:
    run(boom)
    raised = False
except KeyError:
    raised = True
assert raised, "Исключение обработчика должно пройти наружу"
assert log == ["open conn", "close conn"], "Ресурс закрыт даже при ошибке: " + str(log)
def empty():
    return 7
assert run(empty) == 7, "Обработчик без зависимостей работает"
--- solution
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

def run(handler):
    stack = []
    kwargs = {}
    try:
        for name, p in inspect.signature(handler).parameters.items():
            if isinstance(p.default, Depends):
                result = p.default.func()
                if inspect.isgenerator(result):
                    stack.append(result)
                    result = next(result)
                kwargs[name] = result
        return handler(**kwargs)
    finally:
        for gen in reversed(stack):
            next(gen, None)
--- hint
Список `stack` для генераторов, а `try/finally` вокруг вызова обработчика. В `finally`: `for gen in reversed(stack): next(gen, None)`.
```

```exercise bug
# Баг: сессия не закрывается при ошибке
Функция `run(handler, open_session)` открывает «сессию» (`open_session()`), передаёт её в `handler` и возвращает результат. Сессия обязана закрываться методом `close()` всегда, в том числе когда `handler` выбросил исключение. Сейчас при ошибке сессия остаётся открытой (утечка соединений). Исправь, не глотая исключение: оно должно дойти до вызывающего.
--- starter
def run(handler, open_session):
    session = open_session()
    result = handler(session)
    session.close()
    return result
--- tests
class Session:
    opened = 0
    def __init__(self):
        self.closed = False
        Session.opened += 1
    def close(self):
        self.closed = True

made = []
def open_session():
    s = Session()
    made.append(s)
    return s

assert run(lambda s: "ok", open_session) == "ok", "Результат обработчика возвращается"
assert made[0].closed is True, "После успеха сессия закрыта"

def boom(s):
    raise ValueError("упал")

try:
    run(boom, open_session)
    raised = False
except ValueError as e:
    raised = str(e) == "упал"
assert raised, "Исключение обработчика проходит наружу без изменений"
assert made[1].closed is True, "После ошибки сессия тоже закрыта"
assert run(lambda s: s is made[2], open_session) is True, "Обработчик получает именно открытую сессию"
assert all(s.closed for s in made), "Ни одна сессия не осталась открытой"
--- solution
def run(handler, open_session):
    session = open_session()
    try:
        return handler(session)
    finally:
        session.close()
--- hint
Закрытие ресурса помести в блок `finally`: он выполняется и при успехе, и при исключении. `return` внутри `try` не мешает `finally`.
```

```order
# Зависимость с yield
Собери генератор-зависимость и пройди его до конца вручную: должно напечататься `open`, затем `close`.
--- lines
def get_session():
    print("open")
    try:
        yield "S"
    finally:
        print("close")
gen = get_session()
next(gen)
next(gen, None)
--- explain
Код до `yield` — подготовка, поэтому `print("open")` идёт первым. `finally` стоит после `yield` и сработает, когда генератор продолжат вторым `next`. Создаётся генератор, затем первый `next` открывает сессию, второй закрывает.
```

```exercise
# Контейнер с подменами
Напиши класс `Container` с атрибутом `overrides` (словарь `{оригинальная_функция: замена}`, вначале пустой) и методом `call(func)`. Метод резолвит зависимости `Depends` рекурсивно, как FastAPI: результат каждой зависимости кэшируется в пределах одного вызова `call` (одна функция вызывается один раз), а если для зависимости есть запись в `overrides`, вместо неё вызывается замена. Кэш ключуется по оригинальной функции. Новый вызов `call` начинает с пустым кэшем.
--- starter
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

class Container:
    def __init__(self):
        self.overrides = {}

    def call(self, func):
        pass
--- tests
calls = []

def get_db():
    calls.append("db")
    return "real-db"

def get_user(db=Depends(get_db)):
    calls.append("user")
    return "user@" + db

def get_orders(db=Depends(get_db)):
    calls.append("orders")
    return "orders@" + db

def handler(u=Depends(get_user), o=Depends(get_orders)):
    return u, o

c = Container()
assert c.call(handler) == ("user@real-db", "orders@real-db"), "Зависимости разрешаются"
assert calls.count("db") == 1, "get_db вызвана один раз за вызов call: " + str(calls)

calls.clear()
c.call(handler)
assert calls.count("db") == 1, "Новый call начинает с чистого кэша"

def fake_db():
    return "fake-db"
c.overrides[get_db] = fake_db
calls.clear()
assert c.call(handler) == ("user@fake-db", "orders@fake-db"), "Подмена применена на всех уровнях"
assert "db" not in calls, "Оригинальная get_db не вызывалась"
assert Container().overrides == {}, "У нового контейнера нет подмен"
--- solution
import inspect

class Depends:
    def __init__(self, func):
        self.func = func

class Container:
    def __init__(self):
        self.overrides = {}

    def call(self, func):
        cache = {}

        def build(f):
            kwargs = {}
            for name, p in inspect.signature(f).parameters.items():
                if isinstance(p.default, Depends):
                    key = p.default.func
                    if key not in cache:
                        impl = self.overrides.get(key, key)
                        cache[key] = impl(**build(impl))
                    kwargs[name] = cache[key]
            return kwargs

        return func(**build(func))
--- hint
Внутри `call` заведи словарь `cache` и вложенную функцию `build(f)`, которая собирает `kwargs`. Реализацию бери через `self.overrides.get(key, key)`, а в кэше храни результат под оригинальным ключом.
```
