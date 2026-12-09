---
title: "SQL: SELECT, WHERE, ORDER BY"
xp: 30
minutes: 16
---

Словари и списки живут, пока работает программа. Настоящие приложения хранят данные в **базе данных**, а разговаривают с ней на языке **SQL**. Он старше Python, но используется почти везде: на сайтах, в приложениях, в аналитике.

Реляционная база — это набор **таблиц**. У таблицы есть **колонки** (поля с типами) и **строки** (записи). Например, таблица `books`:

| id | title | author | price | year |
|---|---|---|---|---|
| 1 | Дюна | Герберт | 700 | 1965 |
| 2 | Эмма | Остин | 450 | 1815 |

Мы будем работать с **SQLite** — маленькой базой, с которой Python дружит из коробки. Код подключения в примерах готовый, вникать в него пока не нужно: он создаёт таблицу в памяти и даёт функцию `show(запрос)`. Всё внимание — на строку запроса.

## Как выполняется запрос

Пишем `SELECT` первым, но база читает запрос в другом порядке:

```flow
Python | передаёт текст запроса: `db.execute("SELECT ...")`
FROM | берёт таблицу целиком
WHERE | оставляет только подходящие строки
SELECT | выбирает нужные колонки
ORDER BY | сортирует результат
LIMIT | отрезает первые строки
Результат | строки возвращаются в Python кортежами
```

## SELECT: что достать

`SELECT *` берёт все колонки, `FROM` говорит, из какой таблицы:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author TEXT, genre TEXT, price INTEGER, year INTEGER);
INSERT INTO books (title, author, genre, price, year) VALUES
  ('Дюна', 'Герберт', 'фантастика', 700, 1965),
  ('Эмма', 'Остин', 'роман', 450, 1815),
  ('Солярис', 'Лем', 'фантастика', 500, 1961),
  ('Идиот', 'Достоевский', 'роман', 600, 1869),
  ('Хоббит', 'Толкин', 'фэнтези', 800, 1937);
""")

def show(sql):
    for row in db.execute(sql):
        print(row)

show("SELECT * FROM books")
```

Обычно нужны не все колонки — перечисли только нужные, в желаемом порядке:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author TEXT, genre TEXT, price INTEGER, year INTEGER);
INSERT INTO books (title, author, genre, price, year) VALUES
  ('Дюна', 'Герберт', 'фантастика', 700, 1965),
  ('Эмма', 'Остин', 'роман', 450, 1815),
  ('Солярис', 'Лем', 'фантастика', 500, 1961),
  ('Идиот', 'Достоевский', 'роман', 600, 1869),
  ('Хоббит', 'Толкин', 'фэнтези', 800, 1937);
""")

def show(sql):
    for row in db.execute(sql):
        print(row)

show("SELECT title, price FROM books")
```

Каждая строка результата приходит в Python кортежем. Ключевые слова SQL принято писать заглавными, хотя регистр им не важен.

## WHERE: отбор строк

`WHERE` оставляет только строки, подходящие под условие. Сравнения: `=`, `!=`, `<`, `>`, `<=`, `>=`. Равенство — **один** знак `=`, а текст берётся в одинарные кавычки:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author TEXT, genre TEXT, price INTEGER, year INTEGER);
INSERT INTO books (title, author, genre, price, year) VALUES
  ('Дюна', 'Герберт', 'фантастика', 700, 1965),
  ('Эмма', 'Остин', 'роман', 450, 1815),
  ('Солярис', 'Лем', 'фантастика', 500, 1961),
  ('Идиот', 'Достоевский', 'роман', 600, 1869),
  ('Хоббит', 'Толкин', 'фэнтези', 800, 1937);
""")

def show(sql):
    for row in db.execute(sql):
        print(row)

show("SELECT title, price FROM books WHERE price > 550")
print("---")
show("SELECT title FROM books WHERE genre = 'роман'")
```

Условия соединяются словами `AND`, `OR`, `NOT`. Если смешиваешь `AND` и `OR`, ставь скобки: `AND` выполняется раньше.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author TEXT, genre TEXT, price INTEGER, year INTEGER);
INSERT INTO books (title, author, genre, price, year) VALUES
  ('Дюна', 'Герберт', 'фантастика', 700, 1965),
  ('Эмма', 'Остин', 'роман', 450, 1815),
  ('Солярис', 'Лем', 'фантастика', 500, 1961),
  ('Идиот', 'Достоевский', 'роман', 600, 1869),
  ('Хоббит', 'Толкин', 'фэнтези', 800, 1937);
""")

def show(sql):
    for row in db.execute(sql):
        print(row)

show("SELECT title FROM books WHERE (genre = 'роман' OR genre = 'фэнтези') AND price > 500")
```

```predict
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE b (t TEXT, g TEXT, p INTEGER); INSERT INTO b VALUES ('A', 'роман', 100), ('B', 'фэнтези', 900), ('C', 'роман', 900), ('D', 'драма', 900);")
print(db.execute("SELECT t FROM b WHERE g = 'роман' OR g = 'фэнтези' AND p > 500 ORDER BY t").fetchall())
print(db.execute("SELECT t FROM b WHERE (g = 'роман' OR g = 'фэнтези') AND p > 500 ORDER BY t").fetchall())
--- explain
`AND` связывает сильнее, чем `OR`. Поэтому первое условие читается так: «роман, **или** (фэнтези и дороже 500)». Под него подходят `A`, `B` и `C`. Со скобками получается «(роман или фэнтези) и дороже 500»: остаются `B` и `C`. Книга `D` (драма) не проходит ни в одном случае.
```

Есть и удобные сокращения: `IN` (одно из списка), `BETWEEN` (диапазон, обе границы входят) и `LIKE` (поиск по шаблону, где `%` — любое количество символов):

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author TEXT, genre TEXT, price INTEGER, year INTEGER);
INSERT INTO books (title, author, genre, price, year) VALUES
  ('Дюна', 'Герберт', 'фантастика', 700, 1965),
  ('Эмма', 'Остин', 'роман', 450, 1815),
  ('Солярис', 'Лем', 'фантастика', 500, 1961),
  ('Идиот', 'Достоевский', 'роман', 600, 1869),
  ('Хоббит', 'Толкин', 'фэнтези', 800, 1937);
""")

def show(sql):
    for row in db.execute(sql):
        print(row)

show("SELECT title, genre FROM books WHERE genre IN ('роман', 'фэнтези')")
print("---")
show("SELECT title, year FROM books WHERE year BETWEEN 1900 AND 1965")
print("---")
show("SELECT title FROM books WHERE author LIKE 'Д%'")
```

```warn
В SQLite `LIKE` не различает регистр только у латинских букв. Для кириллицы `'д%'` и `'Д%'` — разные шаблоны.
```

## ORDER BY и LIMIT

Без `ORDER BY` порядок строк **не гарантирован**. Сортируют по возрастанию (`ASC`, по умолчанию) или убыванию (`DESC`), а `LIMIT` берёт только первые несколько строк:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author TEXT, genre TEXT, price INTEGER, year INTEGER);
INSERT INTO books (title, author, genre, price, year) VALUES
  ('Дюна', 'Герберт', 'фантастика', 700, 1965),
  ('Эмма', 'Остин', 'роман', 450, 1815),
  ('Солярис', 'Лем', 'фантастика', 500, 1961),
  ('Идиот', 'Достоевский', 'роман', 600, 1869),
  ('Хоббит', 'Толкин', 'фэнтези', 800, 1937);
""")

def show(sql):
    for row in db.execute(sql):
        print(row)

show("SELECT title, price FROM books ORDER BY price")
print("---")
show("SELECT title, year FROM books ORDER BY year DESC LIMIT 2")
```

Порядок частей запроса всегда один: `SELECT` → `FROM` → `WHERE` → `ORDER BY` → `LIMIT`.

## DISTINCT и NULL

`DISTINCT` убирает повторы. А `NULL` означает «значения нет» — это не ноль и не пустая строка. Сравнивать с ним через `=` бесполезно, нужно `IS NULL` или `IS NOT NULL`:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author TEXT, genre TEXT, price INTEGER, year INTEGER);
INSERT INTO books (title, author, genre, price, year) VALUES
  ('Дюна', 'Герберт', 'фантастика', 700, 1965),
  ('Эмма', 'Остин', 'роман', 450, 1815),
  ('Солярис', 'Лем', 'фантастика', 500, 1961),
  ('Идиот', 'Достоевский', 'роман', 600, 1869),
  ('Хоббит', 'Толкин', 'фэнтези', 800, 1937);
""")

def show(sql):
    for row in db.execute(sql):
        print(row)

show("SELECT DISTINCT genre FROM books")

# добавим книгу без жанра
db.execute("INSERT INTO books (title, genre) VALUES ('Черновик', NULL)")
print("= NULL:")
show("SELECT title FROM books WHERE genre = NULL")
print("IS NULL:")
show("SELECT title FROM books WHERE genre IS NULL")
```

```predict
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE t (n INTEGER); INSERT INTO t VALUES (1), (2), (NULL), (4);")
print(db.execute("SELECT n FROM t WHERE n != 2").fetchall())
print(db.execute("SELECT n FROM t ORDER BY n").fetchall())
--- explain
Для строки с `NULL` условие `n != 2` не истинно и не ложно, а «неизвестно», и `WHERE` такие строки отбрасывает. Поэтому в первом результате только `1` и `4`. В `ORDER BY` `NULL` в SQLite считается меньше любого значения и идёт первым (в Python — `None`).
```

```tip
Читай запрос как фразу: «выбери названия из книг, где цена меньше 500, отсортируй по году». Если получилось сказать это по-русски, перевести на SQL уже несложно.
```

```quiz
? Что вернёт `SELECT title FROM books WHERE genre = NULL`?
- Все книги без жанра
+ Пустой результат
- Ошибку
> Любое сравнение с `NULL` через `=` не даёт истины. Нужно `IS NULL`.
```

```quiz
? Какой запрос найдёт две самые дешёвые книги?
- `SELECT * FROM books LIMIT 2 ORDER BY price`
- `SELECT * FROM books ORDER BY price DESC LIMIT 2`
+ `SELECT * FROM books ORDER BY price LIMIT 2`
> `LIMIT` всегда стоит после `ORDER BY`, а сортировка по возрастанию идёт по умолчанию.
```

```order
# Части запроса по порядку
Собери программу. Строки внутри запроса стоят в перемешанном порядке: расставь их так, чтобы запрос был корректным и вернул самую дорогую из книг дешевле 800.
--- lines
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("CREATE TABLE b (t TEXT, p INTEGER); INSERT INTO b VALUES ('A', 500), ('B', 700), ('C', 900);")
query = """SELECT t, p
FROM b
WHERE p < 800
ORDER BY p DESC
LIMIT 1"""
print(db.execute(query).fetchall())
--- explain
Порядок частей всегда один: `SELECT` → `FROM` → `WHERE` → `ORDER BY` → `LIMIT`. Результат: `[('B', 700)]`.
```

```exercise
# Дешёвые книги
В таблице `books` есть колонки `title`, `author`, `price`, `year`. Запиши в `query` запрос, который возвращает `title` и `price` книг дешевле 500 (строго меньше). Порядок строк не важен.
--- starter
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (title TEXT, author TEXT, price INTEGER, year INTEGER);
INSERT INTO books VALUES
  ('Дюна', 'Герберт', 700, 1965),
  ('Эмма', 'Остин', 450, 1815),
  ('Солярис', 'Лем', 500, 1961),
  ('Нос', 'Гоголь', 200, 1836);
""")

# title и price книг дешевле 500
query = ""

for row in db.execute(query):
    print(row)
--- tests
def run(data):
    other = sqlite3.connect(":memory:")
    other.executescript("""CREATE TABLE books (title TEXT, author TEXT, price INTEGER, year INTEGER);""" + data)
    return other.execute(query).fetchall()
assert query.strip(), "Напиши SQL-запрос в переменной query"
assert sorted(run("""INSERT INTO books VALUES ('Эмма','Остин',450,1815), ('Дюна','Герберт',700,1965), ('Нос','Гоголь',200,1836);""")) == [("Нос", 200), ("Эмма", 450)], "Возвращаются название и цена дешёвых книг"
assert run("""INSERT INTO books VALUES ('A','x',500,2000), ('B','y',499,2000);""") == [("B", 499)], "Книга ровно за 500 не входит"
assert run("""INSERT INTO books VALUES ('C','z',900,2000);""") == [], "Если дешёвых нет, результат пуст"
--- solution
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (title TEXT, author TEXT, price INTEGER, year INTEGER);
INSERT INTO books VALUES
  ('Дюна', 'Герберт', 700, 1965),
  ('Эмма', 'Остин', 450, 1815),
  ('Солярис', 'Лем', 500, 1961),
  ('Нос', 'Гоголь', 200, 1836);
""")

# title и price книг дешевле 500
query = """SELECT title, price FROM books WHERE price < 500"""

for row in db.execute(query):
    print(row)
--- hint
Шаблон: `SELECT колонки FROM таблица WHERE условие`.
```

```exercise
# Классика по порядку
Верни `title` и `year` книг, изданных раньше 1900 года и стоящих не дороже 600. Отсортируй по году от старых к новым.
--- starter
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (title TEXT, author TEXT, price INTEGER, year INTEGER);
INSERT INTO books VALUES
  ('Дюна', 'Герберт', 700, 1965),
  ('Эмма', 'Остин', 450, 1815),
  ('Солярис', 'Лем', 500, 1961),
  ('Нос', 'Гоголь', 200, 1836);
""")

# title и year: год до 1900, цена не выше 600, по возрастанию года
query = ""

for row in db.execute(query):
    print(row)
--- tests
def run(data):
    other = sqlite3.connect(":memory:")
    other.executescript("""CREATE TABLE books (title TEXT, author TEXT, price INTEGER, year INTEGER);""" + data)
    return other.execute(query).fetchall()
assert query.strip(), "Напиши SQL-запрос в переменной query"
assert run("""INSERT INTO books VALUES ('B','x',600,1869), ('A','y',450,1815), ('C','z',100,1950), ('D','w',900,1800), ('E','v',200,1836);""") == [("A", 1815), ("E", 1836), ("B", 1869)], "Оба условия выполняются, порядок — по возрастанию года"
assert run("""INSERT INTO books VALUES ('F','x',100,1900), ('G','y',100,1899);""") == [("G", 1899)], "1900 год уже не входит"
--- solution
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE books (title TEXT, author TEXT, price INTEGER, year INTEGER);
INSERT INTO books VALUES
  ('Дюна', 'Герберт', 700, 1965),
  ('Эмма', 'Остин', 450, 1815),
  ('Солярис', 'Лем', 500, 1961),
  ('Нос', 'Гоголь', 200, 1836);
""")

# title и year: год до 1900, цена не выше 600, по возрастанию года
query = """SELECT title, year FROM books WHERE year < 1900 AND price <= 600 ORDER BY year"""

for row in db.execute(query):
    print(row)
--- hint
Два условия соединяются через `AND`, а `ORDER BY` пишется после `WHERE`.
```

```exercise
# Витрина магазина
Для главной страницы нужны **три самых дорогих** товара категории `техника`, которые есть в наличии (`stock` больше 0). Верни `name` и `price`, от дорогих к дешёвым. Таблица `products`: `name`, `category`, `price`, `stock`.
--- starter
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE products (name TEXT, category TEXT, price INTEGER, stock INTEGER);
INSERT INTO products VALUES
  ('Ноутбук', 'техника', 60000, 3),
  ('Мышь', 'техника', 900, 0),
  ('Монитор', 'техника', 15000, 5),
  ('Стол', 'мебель', 8000, 2),
  ('Клавиатура', 'техника', 2500, 10),
  ('Телефон', 'техника', 30000, 1);
""")

# топ-3 техники в наличии: name, price
query = ""

for row in db.execute(query):
    print(row)
--- tests
def run(data):
    other = sqlite3.connect(":memory:")
    other.executescript("""CREATE TABLE products (name TEXT, category TEXT, price INTEGER, stock INTEGER);""" + data)
    return other.execute(query).fetchall()
assert query.strip(), "Напиши SQL-запрос в переменной query"
assert run("""INSERT INTO products VALUES ('a','техника',10,1), ('b','техника',50,1), ('c','техника',40,0), ('d','мебель',99,5), ('e','техника',30,2), ('f','техника',20,1);""") == [("b", 50), ("e", 30), ("f", 20)], "Только техника в наличии, три самых дорогих по убыванию цены"
assert run("""INSERT INTO products VALUES ('x','техника',5,1);""") == [("x", 5)], "Если подходит один товар, вернётся один"
--- solution
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE products (name TEXT, category TEXT, price INTEGER, stock INTEGER);
INSERT INTO products VALUES
  ('Ноутбук', 'техника', 60000, 3),
  ('Мышь', 'техника', 900, 0),
  ('Монитор', 'техника', 15000, 5),
  ('Стол', 'мебель', 8000, 2),
  ('Клавиатура', 'техника', 2500, 10),
  ('Телефон', 'техника', 30000, 1);
""")

# топ-3 техники в наличии: name, price
query = """SELECT name, price FROM products WHERE category = 'техника' AND stock > 0 ORDER BY price DESC LIMIT 3"""

for row in db.execute(query):
    print(row)
--- hint
Строки в SQL берут в одинарные кавычки. По убыванию — `ORDER BY price DESC`, ограничить количество — `LIMIT`.
```

```exercise
# Список для рассылки
Нужно напомнить пользователям добавить телефон. Верни `name` и `email` тех, у кого телефон не указан (`NULL`), кто живёт в городе `Ташкент` или `Самарканд` и чей email заканчивается на `@mail.ru`. Отсортируй по имени. Таблица `users`: `name`, `email`, `city`, `phone`.
--- starter
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE users (name TEXT, email TEXT, city TEXT, phone TEXT);
INSERT INTO users VALUES
  ('Анна', 'anna@mail.ru', 'Ташкент', NULL),
  ('Борис', 'boris@gmail.com', 'Самарканд', NULL),
  ('Вера', 'vera@mail.ru', 'Бухара', '+998901112233'),
  ('Глеб', 'gleb@mail.ru', 'Самарканд', NULL),
  ('Дина', 'dina@gmail.com', 'Ташкент', NULL);
""")

# name и email для рассылки
query = ""

for row in db.execute(query):
    print(row)
--- tests
def run(data):
    other = sqlite3.connect(":memory:")
    other.executescript("""CREATE TABLE users (name TEXT, email TEXT, city TEXT, phone TEXT);""" + data)
    return other.execute(query).fetchall()
assert query.strip(), "Напиши SQL-запрос в переменной query"
assert run("""INSERT INTO users VALUES
 ('Яна','yana@mail.ru','Ташкент',NULL),
 ('Алия','aliya@mail.ru','Самарканд',NULL),
 ('Олег','oleg@mail.ru','Бухара',NULL),
 ('Петр','petr@gmail.com','Ташкент',NULL),
 ('Ира','ira@mail.ru','Ташкент','+998');""") == [("Алия", "aliya@mail.ru"), ("Яна", "yana@mail.ru")], "Все три условия соблюдены, сортировка по имени"
assert run("""INSERT INTO users VALUES ('Х','x@mail.ru.com','Ташкент',NULL);""") == [], "Email должен именно заканчиваться на @mail.ru"
--- solution
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE users (name TEXT, email TEXT, city TEXT, phone TEXT);
INSERT INTO users VALUES
  ('Анна', 'anna@mail.ru', 'Ташкент', NULL),
  ('Борис', 'boris@gmail.com', 'Самарканд', NULL),
  ('Вера', 'vera@mail.ru', 'Бухара', '+998901112233'),
  ('Глеб', 'gleb@mail.ru', 'Самарканд', NULL),
  ('Дина', 'dina@gmail.com', 'Ташкент', NULL);
""")

# name и email для рассылки
query = """SELECT name, email FROM users WHERE phone IS NULL AND city IN ('Ташкент', 'Самарканд') AND email LIKE '%@mail.ru' ORDER BY name"""

for row in db.execute(query):
    print(row)
--- hint
Пустое значение проверяют через `IS NULL`, несколько городов — через `IN (...)`, окончание строки — через `LIKE '%...'`.
```
