---
title: "REST API и JSON"
xp: 30
minutes: 15
---

Сайты отдают людям HTML. А мобильному приложению или другой программе нужны не кнопки и шрифты, а сами **данные**. Для этого сервер предоставляет **API** — набор адресов, по которым можно получать и менять данные. Самый распространённый стиль таких API называется **REST**, а данные в них обычно ходят в формате JSON.

## Один цикл запрос-ответ

```flow
Клиент | отправляет `POST /books` с телом `{"title": "Дюна"}`
Сервер | разбирает JSON и проверяет поля (плохие данные — `400`)
Хранилище | сохраняет запись и назначает ей `id`
Ответ | `201 Created` и JSON созданной записи
Клиент | смотрит на код и читает данные из тела
```

## Ресурсы и адреса

В REST всё вертится вокруг **ресурсов**: пользователи, заказы, статьи. URL называет *что*, а HTTP-метод — *что с этим сделать*:

| Запрос | Действие | Успешный код |
|---|---|---|
| `GET /books` | список книг | 200 |
| `GET /books/7` | одна книга | 200 |
| `POST /books` | создать книгу | 201 |
| `PUT /books/7` | заменить целиком | 200 |
| `PATCH /books/7` | изменить часть полей | 200 |
| `DELETE /books/7` | удалить | 204 |

Хороший адрес состоит из существительных: `DELETE /books/7`, а не `GET /deleteBook?id=7`. Код `204` означает «всё получилось, тела в ответе нет».

## JSON туда и обратно

Модуль `json` тебе уже знаком. На сервере всё приходит строкой, поэтому тело сначала разбирают, а ответ перед отправкой снова превращают в строку:

```python
import json

body = '{"title": "Дюна", "year": 1965, "in_stock": true}'
data = json.loads(body)
print(data["title"], data["in_stock"])

data["id"] = 1
print(json.dumps(data, ensure_ascii=False))
```

```predict
import json

data = {"ok": True, "price": None, "sizes": (1, 2)}
text = json.dumps(data)
print(text)
print(json.loads(text)["sizes"])
--- explain
При превращении в JSON `True` становится `true`, `None` — `null`, а кортеж — массивом `[1, 2]`. Обратно массив возвращается обычным списком, а не кортежем: типа «кортеж» в JSON нет.
```

Клиенту нельзя верить: тело может оказаться вообще не JSON. Это ошибка клиента, то есть код `400`:

```python
import json

for body in ['{"title": "Эмма"}', 'title=Эмма']:
    try:
        print(200, json.loads(body))
    except json.JSONDecodeError:
        print(400, "это не JSON")
```

## Мини-API на словаре

Роль базы данных сыграет словарь `id → запись`. Каждая функция возвращает код и данные:

```python
books = {1: {"id": 1, "title": "Дюна"}, 2: {"id": 2, "title": "Эмма"}}

def get_list():
    return 200, list(books.values())

def get_one(book_id):
    if book_id not in books:
        return 404, {"error": "книга не найдена"}
    return 200, books[book_id]

print(get_list())
print(get_one(2))
print(get_one(99))
```

Создание: сервер сам назначает `id` и отвечает `201`:

```python
books = {1: {"id": 1, "title": "Дюна"}}

def create(data):
    if not data.get("title"):
        return 400, {"error": "нужно поле title"}
    new_id = max(books, default=0) + 1
    books[new_id] = {"id": new_id, "title": data["title"]}
    return 201, books[new_id]

print(create({"title": "Эмма"}))
print(create({}))
print(books)
```

## Идемпотентность

Метод **идемпотентен**, если повторить запрос — всё равно что выполнить один раз (по состоянию сервера). `GET`, `PUT` и `DELETE` идемпотентны, `POST` — нет:

```python
orders = []
profile = {"name": "Аня"}

def post_order():
    orders.append("пицца")

def put_name(name):
    profile["name"] = name

for _ in range(3):
    post_order()
    put_name("Анна")

print(orders)
print(profile)
```

```warn
Это важно на практике: если сеть оборвалась и клиент повторил `POST /payments`, деньги могут списаться дважды. Поэтому повторяют автоматически только безопасные запросы, а для платежей придумывают уникальный ключ операции.
```

## Фильтры и страницы

Список из миллиона записей целиком никто не отдаёт. Фильтры, сортировку и номер страницы передают в query-параметрах: `GET /books?author=Остин&page=2`.

```python
items = [f"книга {i}" for i in range(1, 8)]

def get_page(page, size=3):
    start = (page - 1) * size
    return items[start:start + size]

print(get_page(1))
print(get_page(3))
print(get_page(10))
```

```predict
items = [f"книга {i}" for i in range(1, 8)]

def get_page(page, size=3):
    start = (page - 1) * size
    return items[start:start + size]

print(get_page(3))
print(get_page(0))
--- explain
Седьмая книга одна на третьей странице. А вот страница `0` даёт `start = -3`, и срез `items[-3:0]` пуст. Хуже того, для страницы `-1` срез вернул бы совсем не те элементы. Номер страницы от клиента нужно проверять: он должен быть не меньше 1, иначе это `400`.
```

```tip
Ошибки в хорошем API возвращаются в одном и том же виде, например `{"error": "понятный текст"}`, и всегда с подходящим кодом. Ответ `200` с текстом «ошибка» внутри — плохая идея: клиент решит, что всё получилось.
```

```quiz
? Какой запрос лучше соответствует REST, чтобы удалить заказ 15?
- `GET /orders/delete/15`
- `POST /deleteOrder`
+ `DELETE /orders/15`
> Адрес называет ресурс (`/orders/15`), а действие выражается методом `DELETE`.
```

```quiz
? Клиент прислал `POST /users` без обязательного поля `email`. Какой код вернуть?
- `404`
+ `400`
- `500`
> Запрос неправильный, виноват клиент. `500` означал бы, что сломался сам сервер.
```

```exercise bug
# Баг: PATCH позволяет менять всё
Функция `patch_book(books, book_id, data)` обновляет книгу. Клиенту разрешено менять только поле `title`: `id` и любые другие поля из тела запроса должны игнорироваться. Сейчас клиент может подменить `id` или добавить в запись чужие поля. Исправь функцию. Если книги нет, верни `(404, {"error": "not found"})`.
--- starter
def patch_book(books, book_id, data):
    if book_id not in books:
        return 404, {"error": "not found"}
    books[book_id].update(data)
    return 200, books[book_id]
--- tests
db = {1: {"id": 1, "title": "Дюна"}}
assert patch_book(db, 1, {"title": "Дюна. Часть 1"}) == (200, {"id": 1, "title": "Дюна. Часть 1"}), "title обновляется"
assert patch_book(db, 1, {"id": 99, "title": "X"}) == (200, {"id": 1, "title": "X"}), "id менять нельзя"
assert db[1]["id"] == 1 and 99 not in db, "В базе id остался прежним"
assert patch_book(db, 1, {"is_admin": True}) == (200, {"id": 1, "title": "X"}), "Лишние поля игнорируются"
assert patch_book(db, 1, {}) == (200, {"id": 1, "title": "X"}), "Пустой PATCH ничего не меняет"
assert patch_book(db, 5, {"title": "Y"}) == (404, {"error": "not found"}), "Нет такой книги → 404"
assert set(db[1]) == {"id", "title"}, "Набор полей записи не изменился"
--- solution
def patch_book(books, book_id, data):
    if book_id not in books:
        return 404, {"error": "not found"}
    if "title" in data:
        books[book_id]["title"] = data["title"]
    return 200, books[book_id]
--- hint
Не передавай тело запроса целиком в `update`. Копируй только те поля, которые разрешено менять.
```

```exercise
# Сборщик адресов
Напиши функцию `resource_url(resource, item_id=None)`. Без `item_id` она возвращает `"/<ресурс>"`, с ним — `"/<ресурс>/<id>"`. Учти, что `item_id` может быть равен `0`.
--- starter
def resource_url(resource, item_id=None):
    return "/"
--- tests
assert resource_url("books") == "/books", "resource_url('books') → '/books'"
assert resource_url("books", 7) == "/books/7", "resource_url('books', 7) → '/books/7'"
assert resource_url("users", 0) == "/users/0", "id = 0 тоже должен попасть в адрес"
assert resource_url("orders") == "/orders", "Работает с любым ресурсом"
--- solution
def resource_url(resource, item_id=None):
    if item_id is None:
        return f"/{resource}"
    return f"/{resource}/{item_id}"
--- hint
Проверяй именно `item_id is None`: обычное `if item_id:` посчитает ноль пустым значением.
```

```exercise
# Постраничный ответ
Напиши функцию `paginate(items, page, per_page)`, которая возвращает словарь с ключами `"items"` (элементы страницы, нумерация с 1), `"page"`, `"total"` (сколько элементов всего) и `"pages"` (сколько всего страниц; для пустого списка 0).
--- starter
def paginate(items, page, per_page):
    return {"items": [], "page": page, "total": 0, "pages": 0}
--- tests
data = list(range(10))
assert paginate(data, 1, 3) == {"items": [0, 1, 2], "page": 1, "total": 10, "pages": 4}, "Первая страница по 3"
assert paginate(data, 4, 3)["items"] == [9], "Последняя неполная страница"
assert paginate(data, 5, 3)["items"] == [], "Страницы за концом пустые"
assert paginate(data, 2, 5) == {"items": [5, 6, 7, 8, 9], "page": 2, "total": 10, "pages": 2}, "Ровное деление: лишней страницы нет"
assert paginate([], 1, 10) == {"items": [], "page": 1, "total": 0, "pages": 0}, "Пустой список → 0 страниц"
--- solution
def paginate(items, page, per_page):
    start = (page - 1) * per_page
    return {
        "items": items[start:start + per_page],
        "page": page,
        "total": len(items),
        "pages": (len(items) + per_page - 1) // per_page,
    }
--- hint
Начало среза — `(page - 1) * per_page`. Число страниц с округлением вверх: `(total + per_page - 1) // per_page`.
```

```exercise
# POST /users
Напиши функцию `create_user(users, body)`: `users` — словарь `id → пользователь`, `body` — строка запроса. Верни `(код, данные)`:

- `body` не JSON или это не объект (не словарь) — `(400, {"error": "bad json"})`;
- поле `name` отсутствует, не строка или пустое после `strip()` — `(400, {"error": "name required"})`;
- иначе добавь в `users` запись `{"id": новый_id, "name": имя_без_пробелов_по_краям}` и верни `(201, запись)`.

Новый id — максимальный из имеющихся плюс 1 (для пустого словаря — 1).
--- starter
def create_user(users, body):
    return 201, {}
--- tests
db = {}
assert create_user(db, '{"name": " Анна "}') == (201, {"id": 1, "name": "Анна"}), "Первый пользователь получает id 1, пробелы обрезаны"
assert db == {1: {"id": 1, "name": "Анна"}}, "Пользователь сохранён в словаре"
db2 = {5: {"id": 5, "name": "Bob"}}
assert create_user(db2, '{"name": "Eve", "id": 99}') == (201, {"id": 6, "name": "Eve"}), "id назначает сервер, а не клиент"
assert create_user(db, "name=Анна") == (400, {"error": "bad json"}), "Не JSON → 400"
assert create_user(db, "[1, 2]") == (400, {"error": "bad json"}), "JSON-список — не объект"
assert create_user(db, "{}") == (400, {"error": "name required"}), "Нет name → 400"
assert create_user(db, '{"name": "   "}') == (400, {"error": "name required"}), "Пустое имя → 400"
assert create_user(db, '{"name": 5}') == (400, {"error": "name required"}), "Имя должно быть строкой"
assert len(db) == 1, "При ошибке ничего не сохраняется"
--- solution
import json

def create_user(users, body):
    try:
        data = json.loads(body)
    except json.JSONDecodeError:
        return 400, {"error": "bad json"}
    if not isinstance(data, dict):
        return 400, {"error": "bad json"}
    name = data.get("name")
    if not isinstance(name, str) or not name.strip():
        return 400, {"error": "name required"}
    new_id = max(users, default=0) + 1
    users[new_id] = {"id": new_id, "name": name.strip()}
    return 201, users[new_id]
--- hint
Иди по шагам с ранними `return`: `json.loads` в `try`, затем `isinstance(data, dict)`, затем проверка имени. `max(users, default=0)` работает и с пустым словарём.
```

```exercise
# API списка дел
Напиши функцию `api(tasks, method, path)`, где `tasks` — словарь `id → название`. Поддержи:

- `GET /tasks` — `(200, список названий по возрастанию id)`;
- `GET /tasks/<id>` — `(200, название)`;
- `DELETE /tasks/<id>` — удали задачу, верни `(204, None)`;
- задачи с таким id нет, или id не число, или путь не начинается с `/tasks` — `(404, None)`;
- любой другой метод на существующем адресе (`/tasks` или `/tasks/<id>`), в том числе `DELETE /tasks`, — `(405, None)`.
--- starter
def api(tasks, method, path):
    return 404, None
--- tests
t = {2: "полить цветы", 1: "купить хлеб"}
assert api(t, "GET", "/tasks") == (200, ["купить хлеб", "полить цветы"]), "Список по возрастанию id"
assert api(t, "GET", "/tasks/2") == (200, "полить цветы"), "Одна задача"
assert api(t, "GET", "/tasks/9") == (404, None), "Нет такой задачи → 404"
assert api(t, "GET", "/tasks/abc") == (404, None), "id не число → 404"
assert api(t, "GET", "/users") == (404, None), "Чужой ресурс → 404"
assert api(t, "DELETE", "/tasks") == (405, None), "Удалять весь список нельзя → 405"
assert api(t, "PUT", "/tasks/1") == (405, None), "PUT не поддерживается → 405"
assert api(t, "DELETE", "/tasks/1") == (204, None), "Удаление → 204"
assert t == {2: "полить цветы"}, "Задача действительно удалена"
assert api(t, "DELETE", "/tasks/1") == (404, None), "Повторное удаление → 404"
assert api({}, "GET", "/tasks") == (200, []), "Пустой список — это успех"
--- solution
def api(tasks, method, path):
    parts = path.strip("/").split("/")
    if parts[0] != "tasks" or len(parts) > 2:
        return 404, None
    if len(parts) == 1:
        if method != "GET":
            return 405, None
        return 200, [tasks[key] for key in sorted(tasks)]
    if not parts[1].isdigit() or int(parts[1]) not in tasks:
        return 404, None
    task_id = int(parts[1])
    if method == "GET":
        return 200, tasks[task_id]
    if method == "DELETE":
        del tasks[task_id]
        return 204, None
    return 405, None
--- hint
Разбей путь: `path.strip("/").split("/")`. Одна часть — это список, две — конкретная задача. Перед `int()` проверь `isdigit()`.
```
