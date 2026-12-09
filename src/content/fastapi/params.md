---
title: "Path и query параметры"
xp: 35
minutes: 18
---

Почти любой API принимает данные прямо из адреса. Есть два вида таких параметров:

- **path-параметр** — часть пути: `/items/42` (здесь `42` — номер товара);
- **query-параметр** — после знака вопроса: `/items?limit=10&sort=price`.

Грубое правило: path определяет, **какой именно ресурс** нужен, а query — **как** его показать (фильтры, страницы, сортировка).

## Path-параметры

В пути имя параметра пишется в фигурных скобках, а в функции появляется аргумент с таким же именем. Тип из аннотации FastAPI применит сам:

```python static
from fastapi import FastAPI

app = FastAPI()

@app.get("/items/{item_id}")
def get_item(item_id: int):
    return {"item_id": item_id, "type": type(item_id).__name__}
```

Запрос `GET /items/42` вернёт `{"item_id": 42, "type": "int"}`: строка из адреса стала числом. А `GET /items/abc` получит ответ `422` с понятным описанием ошибки, и твоя функция даже не вызовется.

## Query-параметры

Всё, что есть в сигнатуре функции, но не входит в путь, считается query-параметром. Если у аргумента есть значение по умолчанию, параметр необязателен:

```python static
@app.get("/items")
def list_items(skip: int = 0, limit: int = 10, q: str | None = None):
    return {"skip": skip, "limit": limit, "q": q}
```

- `GET /items` → `skip=0, limit=10, q=None`;
- `GET /items?limit=5&q=чай` → `skip=0, limit=5, q="чай"`;
- аргумент без значения по умолчанию (`page: int`) обязателен: без него придёт `422`.

Запись `str | None = None` означает «строка или ничего»; старый вариант `Optional[str]` значит то же самое.

## Как FastAPI это делает: разбор пути

Посмотрим, что скрывается за фигурными скобками. Превратим шаблон в регулярное выражение и достанем значения:

```python
import re

def compile_path(template):
    pattern = re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", template)
    return re.compile(f"^{pattern}$")

rx = compile_path("/users/{user_id}/posts/{post_id}")
m = rx.match("/users/7/posts/42")
print(m.groupdict())
print(rx.match("/users/7"))
```

Каждое `{имя}` превратилось в именованную группу `(?P<имя>[^/]+)`: «любые символы, кроме слэша». Дальше остаётся привести строки к нужным типам по аннотациям:

```python
import re

def compile_path(template):
    return re.compile("^" + re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", template) + "$")

def get_item(item_id: int, name: str):
    pass

values = compile_path("/items/{item_id}/{name}").match("/items/42/tea").groupdict()
hints = get_item.__annotations__
typed = {key: hints[key](value) for key, value in values.items()}
print(values)
print(typed)
```

Вот и вся магия: словарь аннотаций `__annotations__` говорит, в какой тип превращать каждую строку. Для `/items/abc` вызов `int("abc")` упадёт с `ValueError`, и фреймворк превратит это в `422`.

## Разбор query-строки

Query-строка — это пары `ключ=значение` через `&`. В стандартной библиотеке за неё отвечает `urllib.parse`:

```python
from urllib.parse import urlsplit, parse_qs

url = "/items?limit=5&q=%D1%87%D0%B0%D0%B9&tag=a&tag=b"
parts = urlsplit(url)
print(parts.path)
print(parse_qs(parts.query))
```

Видишь: русские буквы закодированы (`%D1%87...`), а `parse_qs` их расшифровывает и собирает повторяющиеся ключи в список. Значения всегда списки строк, поэтому для обычных параметров берут первый элемент и приводят тип:

```python
from urllib.parse import parse_qs

def list_items(skip: int = 0, limit: int = 10, q: str | None = None):
    pass

def read_query(func, query):
    raw = parse_qs(query)
    result = {}
    defaults = func.__defaults__ or ()
    names = func.__code__.co_varnames[:func.__code__.co_argcount]
    default_map = dict(zip(names[len(names) - len(defaults):], defaults))
    for name, default in default_map.items():
        if name in raw:
            result[name] = type(default)(raw[name][0]) if default is not None else raw[name][0]
        else:
            result[name] = default
    return result

print(read_query(list_items, "limit=5&q=tea"))
print(read_query(list_items, ""))
```

Здесь тип взят по значению по умолчанию. Настоящий FastAPI смотрит на аннотации и умеет больше, но идея та же: что не пришло, то по умолчанию.

```predict
from urllib.parse import parse_qs

q = parse_qs("limit=5&tag=a&tag=b&flag=")
print(q["tag"], q["limit"][0] + "1", "flag" in q)
--- explain
Повторяющийся ключ собирается в список, а значения остаются строками: `"5" + "1"` даёт `"51"`, а не `6`. Поэтому типы приводят по аннотациям. Ключ с пустым значением `flag=` `parse_qs` по умолчанию отбрасывает.
```

## Ограничения: Path и Query

Чтобы запретить `limit=-5` или `limit=1000000`, используются функции `Query` и `Path`. Они принимают те же ограничения, что и `Field` в Pydantic:

```python static
from typing import Annotated
from fastapi import Query, Path

@app.get("/items/{item_id}")
def get_item(
    item_id: Annotated[int, Path(gt=0, description="Номер товара")],
    q: Annotated[str | None, Query(min_length=2, max_length=50)] = None,
):
    return {"item_id": item_id, "q": q}

@app.get("/search")
def search(limit: Annotated[int, Query(ge=1, le=100)] = 10):
    return {"limit": limit}
```

Запрос `GET /search?limit=500` получит `422`: сработало `le=100`. Все ограничения заодно попадают в документацию `/docs`.

Если нужно принять несколько значений одного ключа (`?tag=a&tag=b`), аннотируй список: `tags: Annotated[list[str], Query()] = []`.

```info
`Annotated` — рекомендуемый стиль: ограничения лежат в аннотации, а значение по умолчанию остаётся обычным `= 10`. В старых примерах встретишь `limit: int = Query(default=10, ge=1, le=100)`: он тоже работает.
```

## Enum: только разрешённые значения

Когда значение должно быть одним из нескольких, подойдёт `Enum`. Его наследуют ещё и от `str`, чтобы значения были строками:

```python static
from enum import Enum

class Sort(str, Enum):
    price = "price"
    name = "name"

@app.get("/products")
def products(sort: Sort = Sort.name):
    return {"sort": sort.value}
```

`GET /products?sort=price` пройдёт, а `?sort=weight` вернёт `422`, и в `/docs` появится выпадающий список с допустимыми вариантами. Проверку на чистом Python можно показать так:

```python
from enum import Enum

class Sort(str, Enum):
    price = "price"
    name = "name"

for raw in ["price", "weight"]:
    try:
        print(Sort(raw))
    except ValueError:
        print(raw, "-> 422, допустимо:", [s.value for s in Sort])
```

Конструктор `Sort("weight")` бросает `ValueError`, на этом и построена проверка.

## Порядок маршрутов

Маршруты проверяются сверху вниз, побеждает первый подходящий. Поэтому конкретные пути нужно объявлять **раньше**, чем шаблонные:

```python
import re

routes = ["/users/{user_id}", "/users/me"]   # плохой порядок

def find(path, routes):
    for template in routes:
        rx = "^" + re.sub(r"\{(\w+)\}", r"[^/]+", template) + "$"
        if re.match(rx, path):
            return template

print(find("/users/me", routes))
print(find("/users/me", sorted(routes, key=lambda t: "{" in t)))
```

В первом случае `/users/me` попадёт в шаблон `{user_id}`, и сервер попытается превратить `"me"` в число. Конкретный `/users/me` нужно ставить выше `/users/{user_id}`.

```warn
Тип параметра в аннотации — это и проверка, и документация. Не оставляй его без аннотации: тогда это просто строка, и никакой проверки не будет.
```

```quiz
? Как FastAPI понимает, что `q` в `def f(item_id: int, q: str | None = None)` — query-параметр, если путь `/items/{item_id}`?
- Он ищет `q` в теле запроса
+ Имени `q` нет в пути, значит это query-параметр; значение по умолчанию делает его необязательным
- Все параметры с `None` считаются заголовками
> Аргументы, чьи имена есть в шаблоне пути, — path-параметры. Остальные простые типы — query, а значение по умолчанию делает параметр необязательным.
```

```quiz
? Что получит клиент на `GET /items/abc`, если `item_id: int`?
- `200` и строку `"abc"`
- `404`, потому что товара нет
+ `422` с описанием ошибки: функция не будет вызвана
> Значение не приводится к `int`, это ошибка валидации. `404` — это когда параметр корректен, но ресурса с таким номером нет.
```

```quiz
? Что означает `limit: Annotated[int, Query(ge=1, le=100)] = 10`?
- Параметр обязателен, и его значение от 1 до 100
+ Параметр необязателен (по умолчанию 10), а если передан, то от 1 до 100 включительно
- Значение должно быть строго больше 1 и строго меньше 100
> `ge` и `le` — нестрогие границы («больше или равно», «меньше или равно»), а `default` делает параметр необязательным.
```

```exercise
# Разбор адреса
Напиши функцию `split_url(url)`, которая принимает строку вида `"/search?q=чай&page=2"` и возвращает кортеж `(путь, словарь)`. В словаре значения — **строки** (для повторяющегося ключа возьми первое значение). Ключи без значения (`flag=`) пропускай. Если query нет, словарь пустой. Используй `urllib.parse`.
--- starter
def split_url(url):
    return url, {}
--- tests
assert split_url("/search?q=tea&page=2") == ("/search", {"q": "tea", "page": "2"}), "Путь и параметры"
assert split_url("/items") == ("/items", {}), "Нет query → пустой словарь"
assert split_url("/items?") == ("/items", {}), "Знак ? без параметров"
assert split_url("/s?q=%D1%87%D0%B0%D0%B9") == ("/s", {"q": "чай"}), "Процентное кодирование расшифровывается"
assert split_url("/s?tag=a&tag=b") == ("/s", {"tag": "a"}), "Повторяющийся ключ → первое значение"
assert split_url("/s?flag=&x=1") == ("/s", {"x": "1"}), "Пустые значения пропускаются"
--- solution
from urllib.parse import urlsplit, parse_qs

def split_url(url):
    parts = urlsplit(url)
    query = parse_qs(parts.query)
    return parts.path, {key: values[0] for key, values in query.items()}
--- hint
`urlsplit(url)` даёт `.path` и `.query`, а `parse_qs` сам отбрасывает пустые значения и декодирует символы. Останется взять `values[0]` у каждого ключа.
```

```exercise
# Шаблон пути
Напиши функцию `match_path(template, path)`. Для шаблона вроде `"/items/{item_id}/reviews/{n}"` она возвращает словарь `{"item_id": "5", "n": "2"}` со значениями-строками, если путь подходит, и `None`, если нет. Параметр захватывает любые символы, кроме `/`, и не бывает пустым. Путь должен совпасть целиком: `/items/5/reviews/2/extra` не подходит. Используй `re`.
--- starter
def match_path(template, path):
    return None
--- tests
assert match_path("/items/{item_id}", "/items/42") == {"item_id": "42"}, "Один параметр"
assert match_path("/items/{item_id}/reviews/{n}", "/items/5/reviews/2") == {"item_id": "5", "n": "2"}, "Два параметра"
assert match_path("/items/{item_id}", "/items/42/extra") is None, "Лишний сегмент → None"
assert match_path("/items/{item_id}", "/items/") is None, "Пустой параметр не допускается"
assert match_path("/items/{item_id}", "/orders/42") is None, "Другой префикс → None"
assert match_path("/ping", "/ping") == {}, "Без параметров → пустой словарь"
assert match_path("/ping", "/ping/") is None, "Слэш на конце — другой путь"
assert match_path("/files/{name}", "/files/a.txt") == {"name": "a.txt"}, "Точка допустима в значении"
--- solution
import re

def match_path(template, path):
    pattern = re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", template)
    m = re.fullmatch(pattern, path)
    return m.groupdict() if m else None
--- hint
Замени каждое `{имя}` на `(?P<имя>[^/]+)` через `re.sub`, затем используй `re.fullmatch` и `groupdict()`. Точку в шаблоне экранировать не нужно, если в шаблонах её нет.
```

```exercise
# Типы по аннотациям
Напиши функцию `convert(func, raw)`. `raw` — словарь строковых значений (как из адреса). Функция возвращает словарь, где каждое значение приведено к типу из аннотации параметра `func` (смотри `func.__annotations__`). Параметры, которых нет в аннотациях, оставляй строками. Если приведение невозможно, верни `None` целиком (это наш аналог ответа 422). Ключи из `raw`, которых нет в сигнатуре, оставляй как есть.
--- starter
def convert(func, raw):
    return raw
--- tests
def get_item(item_id: int, price: float, name: str):
    pass

def other(a, b: int):
    pass

assert convert(get_item, {"item_id": "5", "price": "9.5", "name": "чай"}) == {"item_id": 5, "price": 9.5, "name": "чай"}, "Приведение по аннотациям"
assert convert(get_item, {"item_id": "abc", "price": "1", "name": "x"}) is None, "int('abc') → None"
assert convert(get_item, {"item_id": "5", "price": "дорого", "name": "x"}) is None, "float('дорого') → None"
assert convert(other, {"a": "7", "b": "7"}) == {"a": "7", "b": 7}, "Без аннотации — строка"
assert convert(other, {"b": "1", "zzz": "q"}) == {"b": 1, "zzz": "q"}, "Лишние ключи сохраняются как есть"
assert convert(get_item, {}) == {}, "Пустой ввод → пустой результат"
--- solution
def convert(func, raw):
    hints = func.__annotations__
    result = {}
    for key, value in raw.items():
        tp = hints.get(key)
        if tp is None:
            result[key] = value
            continue
        try:
            result[key] = tp(value)
        except (ValueError, TypeError):
            return None
    return result
--- hint
Пройди по `raw.items()`, достань `hints.get(key)`. Если тип есть, вызови его на значении внутри `try/except ValueError`; при ошибке сразу `return None`.
```

```exercise bug
# Баг: страница со смещением и без лимита
Функция `get_page(items, page, size)` возвращает `(200, срез)` для страницы с номером `page` (с единицы) по `size` элементов. Если `page < 1`, `size < 1` или `size > 100`, она должна вернуть `(422, [])`. Сейчас первая страница пропускается, а слишком большой `size` не отклоняется. Найди и исправь ошибки.
--- starter
def get_page(items, page, size):
    if page < 1 or size < 1:
        return 422, []
    start = page * size
    return 200, items[start:start + size]
--- tests
data = list(range(1, 8))
assert get_page(data, 1, 3) == (200, [1, 2, 3]), "Первая страница начинается с первого элемента"
assert get_page(data, 2, 3) == (200, [4, 5, 6]), "Вторая страница"
assert get_page(data, 3, 3) == (200, [7]), "Последняя страница неполная"
assert get_page(data, 4, 3) == (200, []), "Страница за пределами списка пуста, но это не ошибка"
assert get_page(data, 0, 3) == (422, []), "page=0 → 422"
assert get_page(data, 1, 0) == (422, []), "size=0 → 422"
assert get_page(data, -1, 3) == (422, []), "Отрицательная страница → 422"
big = list(range(300))
assert get_page(big, 1, 100)[0] == 200 and len(get_page(big, 1, 100)[1]) == 100, "size=100 допустим"
assert get_page(big, 1, 101) == (422, []), "size=101 → 422"
assert get_page([], 1, 10) == (200, []), "Пустой список — пустая страница"
--- solution
def get_page(items, page, size):
    if page < 1 or size < 1 or size > 100:
        return 422, []
    start = (page - 1) * size
    return 200, items[start:start + size]
--- hint
Страницы нумеруются с 1, значит смещение — `(page - 1) * size`. В условии проверки аргументов не хватает верхней границы для `size`.
```

```exercise
# Диспетчер запросов
Напиши функцию `dispatch(routes, url)`. `routes` — словарь `{шаблон_пути: функция}`; функции принимают path- и query-параметры по именам, а их аннотации задают типы. Функция разбирает `url` (путь + query), находит маршрут, приводит значения к типам по аннотациям и вызывает обработчик с именованными аргументами. Верни `(200, результат)`. Нет подходящего пути: `(404, {"detail": "Not Found"})`. Параметр не приводится к типу или не хватает обязательного аргумента (без значения по умолчанию): `(422, {"detail": "<имя>"})`, где имя — первый проблемный параметр в порядке сигнатуры. Лишние query-параметры игнорируй.
--- starter
def dispatch(routes, url):
    return 404, {"detail": "Not Found"}
--- tests
def get_item(item_id: int, q: str = None):
    return {"item_id": item_id, "q": q}

def search(limit: int = 10, page: int = 1):
    return [limit, page]

def user(name: str, age: int):
    return f"{name}:{age}"

routes = {"/items/{item_id}": get_item, "/search": search, "/users/{name}": user}
assert dispatch(routes, "/items/5") == (200, {"item_id": 5, "q": None}), "Path-параметр приведён к int"
assert dispatch(routes, "/items/5?q=tea") == (200, {"item_id": 5, "q": "tea"}), "Query-параметр передан"
assert dispatch(routes, "/search") == (200, [10, 1]), "Значения по умолчанию"
assert dispatch(routes, "/search?limit=3&page=4&junk=1") == (200, [3, 4]), "Лишний параметр игнорируется"
assert dispatch(routes, "/items/abc") == (422, {"detail": "item_id"}), "Не число → 422"
assert dispatch(routes, "/search?limit=x") == (422, {"detail": "limit"}), "Query не число → 422"
assert dispatch(routes, "/users/anya") == (422, {"detail": "age"}), "Нет обязательного age → 422"
assert dispatch(routes, "/users/anya?age=30") == (200, "anya:30"), "Обязательный параметр передан"
assert dispatch(routes, "/nothing") == (404, {"detail": "Not Found"}), "Нет маршрута → 404"
--- solution
import re
import inspect
from urllib.parse import urlsplit, parse_qs

def dispatch(routes, url):
    parts = urlsplit(url)
    query = {k: v[0] for k, v in parse_qs(parts.query).items()}
    for template, func in routes.items():
        pattern = re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", template)
        m = re.fullmatch(pattern, parts.path)
        if not m:
            continue
        raw = {**query, **m.groupdict()}
        kwargs = {}
        for name, param in inspect.signature(func).parameters.items():
            if name not in raw:
                if param.default is inspect.Parameter.empty:
                    return 422, {"detail": name}
                continue
            tp = func.__annotations__.get(name, str)
            try:
                kwargs[name] = tp(raw[name])
            except (ValueError, TypeError):
                return 422, {"detail": name}
        return 200, func(**kwargs)
    return 404, {"detail": "Not Found"}
--- hint
Склей path-значения (из `groupdict`) и query в один словарь. Затем по `inspect.signature(func).parameters` иди по параметрам: нет значения и нет `default` (`param.default is inspect.Parameter.empty`) — 422; есть — приведи по `func.__annotations__`.
```
