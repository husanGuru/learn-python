---
title: "Тело запроса и ответы"
xp: 40
minutes: 20
---

Параметры в адресе подходят для фильтров и номеров. Но чтобы **создать** пользователя или заказ, нужно передать целый объект: клиент отправляет JSON в теле запроса (метод `POST`, `PUT` или `PATCH`). В FastAPI тело описывают моделью Pydantic, а ответ тоже можно описать моделью. В этом уроке свяжем всё воедино: тело, модель ответа, статус-коды и ошибки.

## Модель тела запроса

Если аргумент функции — модель Pydantic, FastAPI поймёт, что его нужно читать из JSON-тела:

```python static
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI()

class ItemIn(BaseModel):
    title: str = Field(min_length=1)
    price: float = Field(gt=0)
    tags: list[str] = []

@app.post("/items")
def create_item(item: ItemIn):
    return {"id": 1, **item.model_dump()}
```

Что FastAPI делает за тебя:

1. читает тело запроса и разбирает JSON;
2. проверяет его по модели `ItemIn`: типы, ограничения, обязательные поля;
3. при ошибке сам отвечает `422` со списком проблем, а твоя функция не вызывается;
4. иначе передаёт в функцию готовый объект `item` с автодополнением в редакторе;
5. превращает возвращённый словарь в JSON.

Можно сочетать всё вместе: `PUT /items/{item_id}?notify=true` с телом. Правило такое: имя из пути — path, модель — тело, простой тип с другим именем — query.

```python static
@app.put("/items/{item_id}")
def update_item(item_id: int, item: ItemIn, notify: bool = False):
    return {"id": item_id, "notify": notify, **item.model_dump()}
```

## Модель ответа: response_model

Часто то, что хранится, и то, что отдают наружу, различается. Классический пример: у пользователя есть пароль, но в ответе его быть не должно. Для этого вводят две модели и указывают `response_model`:

```python static
class UserIn(BaseModel):
    name: str
    email: str
    password: str

class UserOut(BaseModel):
    id: int
    name: str
    email: str

@app.post("/users", response_model=UserOut, status_code=201)
def create_user(user: UserIn):
    saved = {"id": 1, **user.model_dump()}
    return saved   # пароль внутри, но наружу он не уйдёт
```

FastAPI пропустит возвращённый словарь через `UserOut`: лишние поля (`password`) отбросит, а недостающие обязательные поля вызовут ошибку сервера. Это защита от случайной утечки данных и ещё одна строка в документации. Сделаем то же самое на чистом Python:

```python
def apply_response_model(data, fields):
    return {name: data[name] for name in fields}

saved = {"id": 1, "name": "Аня", "email": "a@x.ru", "password": "secret"}
print(apply_response_model(saved, ["id", "name", "email"]))
```

Для списков пишут `response_model=list[UserOut]`.

Модель ответа можно указать и аннотацией возвращаемого значения: `def create_user(user: UserIn) -> UserOut:` работает так же, как `response_model=UserOut`.

## Статус-коды

По умолчанию FastAPI отвечает `200`. Правильный код задают параметром `status_code`:

| Ситуация | Код |
|---|---|
| успешное чтение или изменение | 200 |
| ресурс создан (`POST`) | 201 |
| успех без тела (`DELETE`) | 204 |
| клиент ошибся в данных | 400 / 422 |
| ресурс не найден | 404 |
| ошибка в самом сервере | 500 |

```python static
from fastapi import status

@app.post("/items", status_code=status.HTTP_201_CREATED)
def create_item(item: ItemIn):
    ...

@app.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_id: int):
    ...
```

Модуль `status` хранит именованные константы вроде `HTTP_404_NOT_FOUND`: читаются лучше, чем голые числа.

## HTTPException: ошибка с кодом

Когда ресурса нет или запрос недопустим, функция «прерывается» исключением `HTTPException`. FastAPI ловит его и формирует ответ с нужным кодом и телом `{"detail": ...}`:

```python static
from fastapi import HTTPException

items = {1: {"id": 1, "title": "Чай"}}

@app.get("/items/{item_id}")
def get_item(item_id: int):
    if item_id not in items:
        raise HTTPException(status_code=404, detail="Товар не найден")
    return items[item_id]
```

Идея знакома: исключение прерывает функцию, а тот, кто её вызвал, превращает его в ответ. Собственный мини-вариант:

```python
class HTTPException(Exception):
    def __init__(self, status_code, detail):
        self.status_code = status_code
        self.detail = detail

items = {1: {"id": 1, "title": "Чай"}}

def get_item(item_id):
    if item_id not in items:
        raise HTTPException(404, "Товар не найден")
    return items[item_id]

def handle(func, *args):
    try:
        return 200, func(*args)
    except HTTPException as e:
        return e.status_code, {"detail": e.detail}

print(handle(get_item, 1))
print(handle(get_item, 99))
```

Функция `handle` играет роль фреймворка: если всё хорошо, то `200`, а исключение превращает в ответ с кодом.

## Хранилище в памяти

Базы данных будут позже, а пока достаточно словаря. Соберём минимальный CRUD так, как он выглядит внутри обработчиков:

```python
items = {}
next_id = 1

def create(data):
    global next_id
    item = {"id": next_id, **data}
    items[next_id] = item
    next_id += 1
    return 201, item

def read(item_id):
    if item_id not in items:
        return 404, {"detail": "Not Found"}
    return 200, items[item_id]

def delete(item_id):
    if items.pop(item_id, None) is None:
        return 404, {"detail": "Not Found"}
    return 204, None

print(create({"title": "Чай", "price": 99}))
print(create({"title": "Кофе", "price": 199}))
print(read(2))
print(delete(1))
print(read(1))
print(delete(1))
```

После удаления повторный `GET` и `DELETE` дают `404`: ресурса нет.

## Валидация тела

Когда клиент прислал плохое тело, FastAPI вернёт `422` с описанием: где именно ошибка. Покажем идею: проверяем словарь по схеме и собираем ошибки в формате `loc` и `msg`:

```python
def validate_body(body, schema):
    errors = []
    for name, tp in schema.items():
        if name not in body:
            errors.append({"loc": ["body", name], "msg": "Field required"})
        elif not isinstance(body[name], tp):
            errors.append({"loc": ["body", name], "msg": f"Input should be {tp.__name__}"})
    return errors

schema = {"title": str, "price": float}
for body in [{"title": "Чай", "price": 9.5}, {"price": "много"}]:
    errors = validate_body(body, schema)
    print((422, {"detail": errors}) if errors else (201, body))
```

Список ошибок помогает клиентскому разработчику: он видит и какое поле, и что с ним не так.

```predict
items = {1: "чай"}

def get(item_id):
    if not isinstance(item_id, int):
        return 422
    return 200 if item_id in items else 404

print(get(1), get(2), get("1"))
--- explain
Сначала проверяется форма данных: строка `"1"` не число, это `422`, даже если в словаре есть ключ `1`. Только после этого идёт поиск: существующий id даёт `200`, а отсутствующий — `404`.
```

```tip
Различай 422 и 404. `422` значит «твои данные не годятся по форме», `404` — «форма верна, но такого ресурса нет». А `400` оставляют для ошибок бизнес-логики, например «такой email уже занят» (часто для этого берут и `409`).
```

```warn
Никогда не возвращай модель, в которой есть пароли, токены и внутренние поля. Надёжный способ — отдельная модель ответа (`response_model`), как `UserOut`.
```

```quiz
? Как FastAPI понимает, что аргумент `item: ItemIn` нужно читать из тела запроса?
- Если имя аргумента `item`
+ Тип аргумента — модель Pydantic (подкласс `BaseModel`)
- Только если метод `GET`
> Простые типы (`int`, `str`) считаются query-параметрами или path, а модели Pydantic — телом запроса.
```

```quiz
? Для чего нужен `response_model=UserOut`?
- Он проверяет только входящее тело
+ Фильтрует и проверяет ответ: лишние поля (например, пароль) в клиента не попадут
- Меняет код ответа на 201
> Ответ пропускается через модель: вне модели ничего не уйдёт, а структура попадает в документацию.
```

```quiz
? Какой код правильно вернуть после успешного создания ресурса через `POST`?
- 200
+ 201
- 204
> `201 Created` означает, что ресурс создан. `204` — для успеха без тела (обычно после `DELETE`).
```

```exercise
# Фильтр ответа
Напиши функцию `to_response(data, fields)`, которая возвращает новый словарь только с теми ключами из `fields` (в порядке `fields`), которые есть в `data`. Остальные ключи (например, пароль) отбрасываются. Если какого-то поля из `fields` нет в `data`, пропусти его без ошибки. Исходный словарь менять нельзя.
--- starter
def to_response(data, fields):
    return data
--- tests
user = {"id": 1, "name": "Аня", "email": "a@x.ru", "password": "secret"}
out = to_response(user, ["id", "name", "email"])
assert out == {"id": 1, "name": "Аня", "email": "a@x.ru"}, "Пароль не должен попасть в ответ"
assert list(out) == ["id", "name", "email"], "Порядок ключей — как в fields"
assert "password" in user, "Исходный словарь не меняется"
assert to_response(user, ["name", "age"]) == {"name": "Аня"}, "Отсутствующее поле пропускается"
assert to_response({}, ["id"]) == {}, "Пустые данные → пустой ответ"
assert to_response(user, []) == {}, "Пустой список полей → пустой ответ"
--- solution
def to_response(data, fields):
    return {name: data[name] for name in fields if name in data}
--- hint
Словарное включение `{name: data[name] for name in fields if name in data}` делает всё сразу.
```

```exercise
# Исключение с кодом
Напиши класс `HTTPError(Exception)` с атрибутами `status_code` и `detail`, а также функцию `find_user(users, user_id)`. Если пользователь с таким `id` есть в списке словарей `users`, функция возвращает его. Иначе бросает `HTTPError(404, "Пользователь не найден")`. Если `user_id` отрицательный или не `int`, бросает `HTTPError(422, "Некорректный id")` (проверка идёт раньше поиска).
--- starter
class HTTPError(Exception):
    pass

def find_user(users, user_id):
    return None
--- tests
users = [{"id": 1, "name": "Аня"}, {"id": 2, "name": "Борис"}]
assert find_user(users, 2) == {"id": 2, "name": "Борис"}, "Найденный пользователь возвращается"
try:
    find_user(users, 7)
    assert False, "Для несуществующего id должно быть исключение"
except HTTPError as e:
    assert e.status_code == 404 and e.detail == "Пользователь не найден", "404 и текст 'Пользователь не найден'"
try:
    find_user(users, -1)
    assert False, "Для отрицательного id нужна ошибка"
except HTTPError as e:
    assert e.status_code == 422 and e.detail == "Некорректный id", "422 для отрицательного id"
try:
    find_user(users, "1")
    assert False, "Для строки нужна ошибка"
except HTTPError as e:
    assert e.status_code == 422, "422 для не-int"
try:
    find_user([], 1)
    assert False, "В пустом списке никого нет"
except HTTPError as e:
    assert e.status_code == 404, "Пустой список → 404"
assert issubclass(HTTPError, Exception), "HTTPError должен наследоваться от Exception"
--- solution
class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail

def find_user(users, user_id):
    if not isinstance(user_id, int) or isinstance(user_id, bool) or user_id < 0:
        raise HTTPError(422, "Некорректный id")
    for user in users:
        if user["id"] == user_id:
            return user
    raise HTTPError(404, "Пользователь не найден")
--- hint
В `__init__` сохрани `status_code` и `detail` (и вызови `super().__init__(detail)`). В `find_user` сначала проверь тип и знак `user_id`, потом ищи в цикле.
```

```exercise
# Создание ресурса
Напиши функцию `create_item(store, body)`. `store` — словарь `{"items": {}, "next_id": 1}`, `body` — словарь с полями `title` (непустая строка) и `price` (число больше 0, не `bool`). Если тело корректно: сохрани в `store["items"][id]` словарь `{"id": id, "title": ..., "price": ...}`, увеличь `store["next_id"]` и верни `(201, этот словарь)`. Если нет — верни `(422, {"detail": [список имён плохих полей в порядке title, price]})`, а хранилище не меняй.
--- starter
def create_item(store, body):
    return 422, {"detail": []}
--- tests
store = {"items": {}, "next_id": 1}
assert create_item(store, {"title": "Чай", "price": 99}) == (201, {"id": 1, "title": "Чай", "price": 99}), "Создание → 201 и запись с id"
assert create_item(store, {"title": "Кофе", "price": 5.5}) == (201, {"id": 2, "title": "Кофе", "price": 5.5}), "id увеличивается"
assert store["next_id"] == 3 and set(store["items"]) == {1, 2}, "Хранилище обновлено"
before = dict(store["items"])
assert create_item(store, {"title": "", "price": -1}) == (422, {"detail": ["title", "price"]}), "Оба поля плохие"
assert create_item(store, {"price": 10}) == (422, {"detail": ["title"]}), "Нет title"
assert create_item(store, {"title": "Х", "price": 0}) == (422, {"detail": ["price"]}), "Цена 0 не подходит"
assert create_item(store, {"title": "Х", "price": True}) == (422, {"detail": ["price"]}), "True — не цена"
assert create_item(store, {"title": "Х"}) == (422, {"detail": ["price"]}), "Нет price"
assert store["items"] == before and store["next_id"] == 3, "При ошибке хранилище не меняется"
--- solution
def create_item(store, body):
    bad = []
    title = body.get("title")
    if not isinstance(title, str) or not title:
        bad.append("title")
    price = body.get("price")
    if isinstance(price, bool) or not isinstance(price, (int, float)) or price <= 0:
        bad.append("price")
    if bad:
        return 422, {"detail": bad}
    item = {"id": store["next_id"], "title": title, "price": price}
    store["items"][item["id"]] = item
    store["next_id"] += 1
    return 201, item
--- hint
Сначала собери список плохих полей. Если он не пуст, сразу `return 422, ...`. Только потом создавай запись и меняй `store`.
```

```exercise bug
# Баг: утечка полей в ответе
Функция `public_user(user)` готовит словарь пользователя для ответа API. В ответ могут попасть только `id`, `name` и `email`. Сейчас она убирает лишь `password`, поэтому остальные внутренние поля (`token`, `password_hash`, `is_admin`) утекают наружу. Исправь: пропускай только разрешённые поля (белый список), а не вычёркивай запрещённые. Функция `public_users(users)` должна применять правило к каждому элементу списка.
--- starter
def public_user(user):
    return {k: v for k, v in user.items() if k != "password"}

def public_users(users):
    return [public_user(u) for u in users]
--- tests
u = {"id": 1, "name": "Аня", "email": "a@x.ru", "password": "p", "password_hash": "h", "token": "t", "is_admin": True}
assert public_user(u) == {"id": 1, "name": "Аня", "email": "a@x.ru"}, "Только id, name, email"
assert "token" not in public_user(u), "Токен не должен утекать"
assert "is_admin" not in public_user(u), "Служебный флаг не должен утекать"
assert public_user({"id": 2, "name": "Б"}) == {"id": 2, "name": "Б"}, "Отсутствующие поля пропускаются без ошибки"
assert public_user({"secret": 1}) == {}, "Неизвестные поля не попадают в ответ"
assert "password" in u, "Исходный словарь не меняется"
assert public_users([u, {"id": 3, "name": "В", "email": "v@x.ru", "internal": 1}]) == [
    {"id": 1, "name": "Аня", "email": "a@x.ru"},
    {"id": 3, "name": "В", "email": "v@x.ru"},
], "Правило применяется к каждому пользователю"
assert public_users([]) == [], "Пустой список"
--- solution
PUBLIC_FIELDS = ("id", "name", "email")

def public_user(user):
    return {k: user[k] for k in PUBLIC_FIELDS if k in user}

def public_users(users):
    return [public_user(u) for u in users]
--- hint
Список разрешённых полей надёжнее списка запрещённых: новое секретное поле в модели не попадёт в ответ само. Пройди по `("id", "name", "email")` и бери только те ключи, что есть в `user`.
```

```exercise
# Мини-API заказов
Напиши класс `OrdersAPI` с методом `handle(method, path, body=None)`, возвращающим `(код, тело)`. Поддерживай: `POST /orders` с телом `{"item": str, "qty": int}` (qty больше 0) → `(201, {"id": n, "item": ..., "qty": ...})` с автоинкрементом id с 1; `GET /orders/<id>` → `(200, заказ)`; `DELETE /orders/<id>` → `(204, None)`. Для несуществующего заказа — `(404, {"detail": "Not Found"})`; `<id>` не число — `(422, {"detail": "id"})`; плохое тело — `(422, {"detail": "body"})`; неизвестный путь — `(404, {"detail": "Not Found"})`; известный путь с неподдерживаемым методом — `(405, {"detail": "Method Not Allowed"})`.
--- starter
class OrdersAPI:
    def handle(self, method, path, body=None):
        return 404, {"detail": "Not Found"}
--- tests
api = OrdersAPI()
assert api.handle("POST", "/orders", {"item": "Чай", "qty": 2}) == (201, {"id": 1, "item": "Чай", "qty": 2}), "Первый заказ получает id=1"
assert api.handle("POST", "/orders", {"item": "Кофе", "qty": 1}) == (201, {"id": 2, "item": "Кофе", "qty": 1}), "Второй заказ получает id=2"
assert api.handle("GET", "/orders/2") == (200, {"id": 2, "item": "Кофе", "qty": 1}), "GET существующего"
assert api.handle("GET", "/orders/9") == (404, {"detail": "Not Found"}), "GET несуществующего → 404"
assert api.handle("GET", "/orders/abc") == (422, {"detail": "id"}), "Нечисловой id → 422"
assert api.handle("POST", "/orders", {"item": "Чай", "qty": 0}) == (422, {"detail": "body"}), "qty должно быть больше 0"
assert api.handle("POST", "/orders", {"qty": 1}) == (422, {"detail": "body"}), "Нет item → 422"
assert api.handle("POST", "/orders", {"item": "Чай", "qty": "2"}) == (422, {"detail": "body"}), "qty — строка → 422"
assert api.handle("POST", "/orders") == (422, {"detail": "body"}), "Без тела → 422"
assert api.handle("DELETE", "/orders/1") == (204, None), "Удаление → 204"
assert api.handle("GET", "/orders/1") == (404, {"detail": "Not Found"}), "После удаления → 404"
assert api.handle("DELETE", "/orders/1") == (404, {"detail": "Not Found"}), "Повторное удаление → 404"
assert api.handle("PUT", "/orders/2", {"item": "x", "qty": 1}) == (405, {"detail": "Method Not Allowed"}), "PUT не поддерживается → 405"
assert api.handle("GET", "/orders") == (405, {"detail": "Method Not Allowed"}), "GET /orders не поддерживается → 405"
assert api.handle("GET", "/nope") == (404, {"detail": "Not Found"}), "Неизвестный путь → 404"
assert api.handle("POST", "/orders", {"item": "Мёд", "qty": 3}) == (201, {"id": 3, "item": "Мёд", "qty": 3}), "id не переиспользуется после удаления"
--- solution
import re

class OrdersAPI:
    def __init__(self):
        self.orders = {}
        self.next_id = 1

    def handle(self, method, path, body=None):
        if path == "/orders":
            if method != "POST":
                return 405, {"detail": "Method Not Allowed"}
            if (not isinstance(body, dict)
                    or not isinstance(body.get("item"), str)
                    or not isinstance(body.get("qty"), int)
                    or isinstance(body.get("qty"), bool)
                    or body["qty"] <= 0):
                return 422, {"detail": "body"}
            order = {"id": self.next_id, "item": body["item"], "qty": body["qty"]}
            self.orders[self.next_id] = order
            self.next_id += 1
            return 201, order
        m = re.fullmatch(r"/orders/([^/]+)", path)
        if not m:
            return 404, {"detail": "Not Found"}
        if method not in ("GET", "DELETE"):
            return 405, {"detail": "Method Not Allowed"}
        try:
            order_id = int(m.group(1))
        except ValueError:
            return 422, {"detail": "id"}
        if order_id not in self.orders:
            return 404, {"detail": "Not Found"}
        if method == "GET":
            return 200, self.orders[order_id]
        del self.orders[order_id]
        return 204, None
--- hint
Сначала раздели случаи по пути: `/orders` или `/orders/<что-то>` (удобно `re.fullmatch`). Внутри проверяй метод, затем `id`, затем наличие в словаре. Счётчик `next_id` только растёт, поэтому id после удаления не повторяются.
```
