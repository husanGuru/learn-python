---
title: Шпаргалка по веб-основам
---

## URL и HTTP

```python
from urllib.parse import urlsplit, parse_qs

parts = urlsplit("https://shop.example.com/catalog?genre=fantasy&page=2#reviews")
print(parts.hostname, parts.path)
print(parse_qs(parts.query))
print(parts.fragment)
```

- Адрес: протокол, хост, путь, `?query`, `#якорь`. Якорь остаётся в браузере и на сервер не уходит.
- Путь запроса: браузер → DNS (имя в IP) → соединение (для `https` с шифрованием) → сервер → ответ → страница.
- Запрос: метод и путь, заголовки, пустая строка, тело. Ответ: статус, заголовки, пустая строка, тело.
- HTTP не помнит клиента: каждый запрос самостоятельный. Личность передают cookie или токеном в заголовке `Authorization`.
- Пароли и токены не кладут в URL: адреса остаются в истории и логах. Только заголовки или тело, только `https`.
- Имена заголовков не зависят от регистра, а метод (`GET`) пишется заглавными.

## Методы и коды ответа

| Метод | Смысл | Идемпотентен |
|---|---|---|
| `GET` | получить данные | да |
| `HEAD` | то же, но только заголовки | да |
| `POST` | создать или отправить на обработку | нет |
| `PUT` | заменить ресурс целиком | да |
| `PATCH` | изменить часть ресурса | зависит от реализации |
| `DELETE` | удалить | да |

| Код | Смысл |
|---|---|
| `200` / `201` / `204` | успех / создано / успех без тела |
| `301` / `302` | перенаправление |
| `400` | неверный запрос (в том числе битый JSON) |
| `401` / `403` | не авторизован / доступ запрещён |
| `404` / `405` | не найдено / метод не поддерживается |
| `500` / `503` | сбой сервера / сервис временно недоступен |

- Первая цифра кода: 2 успех, 3 перенаправление, 4 ошибка клиента, 5 ошибка сервера.
- Идемпотентный метод можно безопасно повторить: состояние сервера останется таким же, как после одного запроса.

## REST и JSON

```python
import json

body = '{"title": "Дюна", "in_stock": true}'
data = json.loads(body)
data["id"] = 1
print(json.dumps(data, ensure_ascii=False))
```

- URL называет ресурс (существительное во множественном числе), метод называет действие: `GET /books`, `GET /books/7`, `POST /books`, `DELETE /books/7`.
- `POST` отвечает `201`, `DELETE` без тела `204`, нет ресурса `404`, неверные данные `400`.
- `id` назначает сервер, а не клиент. В `PATCH` разрешай менять только известные поля.
- Тело запроса всегда проверяй: это может быть не JSON или не объект, а нужных полей может не быть.
- JSON: `True` это `true`, `None` это `null`, кортеж становится массивом. Обратно вернётся список.
- Списки отдают постранично: `?page=2&per_page=20`; страниц `(total + per_page - 1) // per_page`. Номер страницы от клиента проверяй.
- Ошибки возвращай в одном виде, например `{"error": "понятный текст"}`, и с подходящим кодом.

## HTTP-клиенты: requests и httpx

```python static
import requests

try:
    response = requests.get(
        "https://api.example.com/books",
        params={"page": 2},
        headers={"Authorization": "Bearer TOKEN"},
        timeout=5,
    )
    response.raise_for_status()
    books = response.json()
except requests.Timeout:
    print("слишком долго")
except requests.HTTPError as e:
    print("код 4xx/5xx:", e)
except requests.RequestException as e:
    print("запрос не удался:", e)
```

- Всегда указывай `timeout`: по умолчанию `requests` ждёт ответа вечно.
- Ответ с кодом `4xx` или `5xx` исключения не вызывает. Проверяй `status_code` или зови `raise_for_status()`.
- Исключение возникает, когда ответа нет вовсе: нет сети, таймаут.
- Параметры передавай через `params=`, тело JSON через `json=`: библиотека сама закодирует.
- Повторяй только то, что может исправиться само: обрывы связи и `5xx`. `404` и `401` повтор не исправит.
- Для многих запросов к одному сервису бери `requests.Session()` или `httpx.Client(...)`; для параллельных запросов `httpx.AsyncClient`.
- Лови конкретные исключения, а не `except Exception`: иначе спрячешь собственные баги.

## SQL: SELECT и фильтры

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (title TEXT, genre TEXT, price INTEGER);
INSERT INTO books VALUES ('Дюна', 'фантастика', 700), ('Эмма', 'роман', 450), ('Идиот', 'роман', 600);
""")
sql = "SELECT title, price FROM books WHERE genre = 'роман' AND price > 500 ORDER BY price DESC LIMIT 5"
print(db.execute(sql).fetchall())
```

- Порядок написания: `SELECT` → `FROM` → `WHERE` → `ORDER BY` → `LIMIT`. Выполняет база в порядке `FROM` → `WHERE` → `SELECT` → `ORDER BY` → `LIMIT`.
- Равенство одним знаком `=`, текст в одинарных кавычках. Условия: `AND`, `OR`, `NOT`, `IN (...)`, `BETWEEN a AND b` (границы входят), `LIKE 'Д%'`.
- `AND` сильнее `OR`: смешивая их, ставь скобки.
- `NULL` это «нет значения»: проверяют `IS NULL` и `IS NOT NULL`. `= NULL` и `!= 2` на строках с `NULL` строк не вернут.
- Без `ORDER BY` порядок строк не гарантирован. В `ORDER BY` `NULL` идёт первым.
- `LIKE` без учёта регистра только для латиницы. `DISTINCT` убирает повторы.

## JOIN, агрегаты, GROUP BY

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, total INTEGER);
INSERT INTO customers VALUES (1, 'Аня'), (2, 'Борис'), (3, 'Вера');
INSERT INTO orders VALUES (10, 1, 500), (11, 2, 1200), (12, 1, 300);
""")
sql = """
SELECT c.name, COUNT(o.id) AS cnt, COALESCE(SUM(o.total), 0) AS spent
FROM customers AS c
LEFT JOIN orders AS o ON o.customer_id = c.id
GROUP BY c.id, c.name
ORDER BY spent DESC
"""
print(con.execute(sql).fetchall())
```

- `JOIN` (`INNER`) оставляет только пары. `LEFT JOIN` сохраняет все строки левой таблицы, а отсутствующая пара даёт `NULL`.
- «У кого нет пары»: `LEFT JOIN ... WHERE правая.id IS NULL`.
- Условие по правой таблице в `WHERE` превращает `LEFT JOIN` в обычный `JOIN`; если нужно оставить левые строки, пиши его в `ON`.
- Без `ON` каждая строка склеится с каждой: получится декартово произведение.
- Агрегаты: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`. Они пропускают `NULL`; `COUNT(*)` считает все строки, `COUNT(столбец)` только не `NULL`.
- `SUM` по пустому набору это `NULL`, для нуля пиши `COALESCE(SUM(x), 0)`.
- `WHERE` отбирает строки до группировки, `HAVING` отбирает группы после. Агрегаты в `WHERE` нельзя.
- Порядок частей: `SELECT` → `FROM` → `JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `ORDER BY` → `LIMIT`.

## sqlite3: параметры, запись, транзакции

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)")

with con:   # commit при успехе, rollback при исключении
    cur = con.execute("INSERT INTO users (name) VALUES (?)", ("O'Brien",))
print(cur.lastrowid)
print(con.execute("SELECT name FROM users WHERE name = ?", ("O'Brien",)).fetchone())
```

- Значения передавай только через `?` (или `:имя`) отдельным кортежем. Никаких f-строк в SQL: это SQL-инъекция.
- Один параметр: кортеж `(name,)` с запятой.
- Через `?` подставляют только значения. Имена таблиц и столбцов проверяй по списку разрешённых.
- Курсор читают так: `fetchone()` (одна строка или `None`), `fetchmany(n)`, `fetchall()` или циклом. Прочитанное повторно не отдаётся.
- `row_factory = sqlite3.Row` даёт доступ к столбцам по имени.
- `lastrowid` это номер новой строки, `rowcount` сколько строк изменил `UPDATE` или `DELETE`. Условие «хватает на складе» можно положить в `WHERE` и проверить `rowcount`.
- `UPDATE` и `DELETE` без `WHERE` затрагивают всю таблицу.
- Транзакция работает как «всё или ничего»: `with con:` откатывает всё при исключении. `with` не закрывает соединение, `close()` вызывай сам.

## ORM

```python
from dataclasses import dataclass, fields

@dataclass
class Book:
    title: str
    year: int

names = [f.name for f in fields(Book)]
print(f"INSERT INTO books ({', '.join(names)}) VALUES ({', '.join('?' for _ in names)})")
```

- Класс это таблица, объект это строка, атрибут это столбец. ORM строит SQL из описания класса и превращает строки в объекты.
- Имена таблиц и столбцов берутся из кода, значения всегда уходят параметрами `?`: так ORM защищает от инъекций.
- Проблема N+1: один запрос за списком и ещё по запросу на каждый элемент. Лечится загрузкой связанных данных одним `JOIN` (`select_related` в Django, `joinedload` в SQLAlchemy).
- Два `dataclass` с равными полями равны по `==`, но это разные объекты (`is`).
- ORM не отменяет SQL: знай, какой запрос получится, а для сложных отчётов пиши SQL руками.
