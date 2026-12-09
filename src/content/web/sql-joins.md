---
title: "JOIN и агрегаты"
xp: 35
minutes: 18
---

В настоящей базе данные редко лежат в одной таблице. Покупатели — в одной, заказы — в другой. Заказ не хранит имя и город покупателя, а только его номер `customer_id`. Так имя записано в одном месте: поменялось — исправили одну строку, а не сотню.

Но отчёт нужен с именами, а не с номерами. Склеивает таблицы обратно оператор `JOIN`.

В примерах мы создаём маленькую базу прямо в памяти с помощью модуля `sqlite3` (подробно разберём его в следующем уроке). Сейчас важен только SQL.

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, total INTEGER);
INSERT INTO customers VALUES (1, 'Аня'), (2, 'Борис'), (3, 'Вера');
INSERT INTO orders VALUES (10, 1, 500), (11, 2, 1200), (12, 1, 300);
""")

for row in con.execute("SELECT * FROM orders"):
    print(row)
```

Столбец `customer_id` — это **внешний ключ**: он ссылается на `id` в таблице покупателей.

## INNER JOIN

`JOIN` берёт строки двух таблиц и соединяет те пары, для которых выполняется условие после `ON`:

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
SELECT o.id, c.name, o.total
FROM orders AS o
JOIN customers AS c ON c.id = o.customer_id
ORDER BY o.id
"""
for row in con.execute(sql):
    print(row)
```

`o` и `c` — короткие псевдонимы таблиц. Запись `c.name` читается как «столбец `name` из таблицы `c`». Просто `JOIN` — то же самое, что `INNER JOIN`: в результат попадают только строки, у которых **нашлась пара**. Веры здесь нет, потому что у неё нет заказов.

## LEFT JOIN

Если нужно сохранить все строки левой таблицы (той, что стоит в `FROM`), используют `LEFT JOIN`. Там, где пары нет, вместо значений правой таблицы будет `NULL` (в Python — `None`):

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
SELECT c.name, o.total
FROM customers AS c
LEFT JOIN orders AS o ON o.customer_id = c.id
ORDER BY c.name, o.total
"""
for row in con.execute(sql):
    print(row)

print("Без заказов:")
sql = """
SELECT c.name
FROM customers AS c
LEFT JOIN orders AS o ON o.customer_id = c.id
WHERE o.id IS NULL
"""
print(con.execute(sql).fetchall())
```

Второй запрос — популярный приём: «найти тех, у кого пары **нет**». Заметь: с `NULL` сравнивают через `IS NULL`, а не через `= NULL`.

```warn
Не забывай `ON`. Без условия соединения каждая строка первой таблицы склеится с каждой строкой второй: 1000 покупателей и 10 000 заказов дадут 10 миллионов строк.
```

## Агрегатные функции

Агрегаты сворачивают много строк в одно значение: `COUNT` считает, `SUM` складывает, `AVG` берёт среднее, `MIN` и `MAX` ищут крайние.

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, total INTEGER);
INSERT INTO orders VALUES (10, 1, 500), (11, 2, 1200), (12, 1, 300);
""")

sql = "SELECT COUNT(*), SUM(total), AVG(total), MAX(total) FROM orders"
print(con.execute(sql).fetchone())

empty = "SELECT COUNT(*), SUM(total) FROM orders WHERE total > 9999"
print(con.execute(empty).fetchone())
```

Обрати внимание на второй результат: `COUNT` по пустому набору даёт `0`, а `SUM` — `NULL`. Если нужен ноль, пиши `COALESCE(SUM(total), 0)`: эта функция возвращает первое значение, не равное `NULL`.

## GROUP BY

`GROUP BY` разбивает строки на группы, и агрегат считается для каждой группы отдельно:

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
for row in con.execute(sql):
    print(row)
```

Здесь `COUNT(o.id)`, а не `COUNT(*)`. `COUNT(*)` считает все строки группы, и у Веры получилась бы единица: одна строка с `NULL`-ами у неё есть. `COUNT(столбец)` пропускает `NULL`.

## HAVING

`WHERE` отбирает строки **до** группировки, `HAVING` отбирает группы **после** неё:

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE sales (city TEXT, amount INTEGER);
INSERT INTO sales VALUES ('Ташкент', 700), ('Ташкент', 900), ('Самарканд', 400),
                         ('Самарканд', 50), ('Бухара', 2000), ('Бухара', 10);
""")

sql = """
SELECT city, SUM(amount) AS total
FROM sales
WHERE amount >= 100          -- сначала убираем мелкие продажи
GROUP BY city
HAVING SUM(amount) > 1000    -- потом убираем слабые города
ORDER BY total DESC
"""
print(con.execute(sql).fetchall())
```

```tip
Порядок частей запроса фиксирован: `SELECT` → `FROM` → `JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `ORDER BY` → `LIMIT`.
```

```quiz
? У покупателя нет ни одного заказа. В каком результате он появится?
- `customers JOIN orders ON ...`
+ `customers LEFT JOIN orders ON ...`
- В обоих
> `INNER JOIN` оставляет только пары. `LEFT JOIN` сохраняет все строки левой таблицы и дополняет их `NULL`.
```

```quiz
? Нужно оставить только города, где заказов больше пяти. Что использовать?
- `WHERE COUNT(*) > 5`
+ `HAVING COUNT(*) > 5`
- `ORDER BY COUNT(*) > 5`
> `WHERE` работает со строками до группировки и агрегатов ещё не знает. Условие на группу пишут в `HAVING`.
```

```quiz
? В группе три строки, в одной из них `rating` равен `NULL`. Что вернёт `COUNT(rating)`?
- `3`
+ `2`
- `NULL`
> `COUNT(столбец)` считает только значения, отличные от `NULL`. Все строки посчитал бы `COUNT(*)`.
```

```exercise
# Книги и авторы
Есть таблицы `authors(id, name)` и `books(id, title, author_id)`. Допиши запрос в функции `books_with_authors(con)`: она должна вернуть пары `(название книги, имя автора)`, отсортированные по названию.
--- starter
def books_with_authors(con):
    sql = """
    SELECT title, author_id
    FROM books
    """
    return con.execute(sql).fetchall()
--- tests
import sqlite3

def make_db(authors, books):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT)")
    db.execute("CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER)")
    db.executemany("INSERT INTO authors VALUES (?, ?)", authors)
    db.executemany("INSERT INTO books VALUES (?, ?, ?)", books)
    return db

db1 = make_db([(1, "Пушкин"), (2, "Гоголь")], [(1, "Нос", 2), (2, "Метель", 1), (3, "Выстрел", 1)])
assert books_with_authors(db1) == [("Выстрел", "Пушкин"), ("Метель", "Пушкин"), ("Нос", "Гоголь")], "Каждой книге подставлено имя автора, сортировка по названию"
db2 = make_db([(7, "Чехов"), (8, "Без книг")], [(1, "Степь", 7)])
assert books_with_authors(db2) == [("Степь", "Чехов")], "Авторы без книг в результат не попадают"
db3 = make_db([(1, "Пушкин")], [])
assert books_with_authors(db3) == [], "Нет книг — пустой список"
--- solution
def books_with_authors(con):
    sql = """
    SELECT b.title, a.name
    FROM books AS b
    JOIN authors AS a ON a.id = b.author_id
    ORDER BY b.title
    """
    return con.execute(sql).fetchall()
--- hint
Соедини `books` и `authors` по условию `a.id = b.author_id`, а в `SELECT` возьми название книги и имя автора.
```

```exercise
# Кто ещё ничего не купил
Таблицы `users(id, name)` и `orders(id, user_id)`. Напиши функцию `silent_users(con)`, которая возвращает **список имён** пользователей без единого заказа, по алфавиту. Маркетологи хотят отправить им промокод.
--- starter
def silent_users(con):
    sql = """
    SELECT name FROM users
    ORDER BY name
    """
    return [row[0] for row in con.execute(sql)]
--- tests
import sqlite3

def make_db(users, orders):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)")
    db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER)")
    db.executemany("INSERT INTO users VALUES (?, ?)", users)
    db.executemany("INSERT INTO orders VALUES (?, ?)", orders)
    return db

db1 = make_db([(1, "Тимур"), (2, "Лола"), (3, "Азиз"), (4, "Нигора")], [(1, 2), (2, 2)])
assert silent_users(db1) == ["Азиз", "Нигора", "Тимур"], "Все, кроме Лолы, по алфавиту"
db2 = make_db([(1, "Тимур"), (2, "Лола")], [(1, 1), (2, 2)])
assert silent_users(db2) == [], "Все что-то купили — пустой список"
db3 = make_db([(5, "Саида")], [])
assert silent_users(db3) == ["Саида"], "Заказов нет вообще — вернуть всех"
--- solution
def silent_users(con):
    sql = """
    SELECT u.name
    FROM users AS u
    LEFT JOIN orders AS o ON o.user_id = u.id
    WHERE o.id IS NULL
    ORDER BY u.name
    """
    return [row[0] for row in con.execute(sql)]
--- hint
`LEFT JOIN` сохранит всех пользователей. У тех, кто без заказов, `o.id` будет `NULL`.
```

```exercise
# Рейтинг категорий
Таблицы `categories(id, title)` и `products(id, category_id, price)`. Напиши `category_stats(con)`: для **каждой** категории (даже пустой) вернуть кортеж `(название, количество товаров, самая высокая цена)`. У пустой категории цена равна `0`. Сортировка: сначала где товаров больше, при равенстве — по названию.
--- starter
def category_stats(con):
    sql = """
    SELECT title, 0, 0
    FROM categories
    """
    return con.execute(sql).fetchall()
--- tests
import sqlite3

def make_db(categories, products):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE categories (id INTEGER PRIMARY KEY, title TEXT)")
    db.execute("CREATE TABLE products (id INTEGER PRIMARY KEY, category_id INTEGER, price INTEGER)")
    db.executemany("INSERT INTO categories VALUES (?, ?)", categories)
    db.executemany("INSERT INTO products VALUES (?, ?, ?)", products)
    return db

db1 = make_db([(1, "Чай"), (2, "Кофе"), (3, "Посуда")], [(1, 2, 90), (2, 2, 120), (3, 1, 40)])
assert category_stats(db1) == [("Кофе", 2, 120), ("Чай", 1, 40), ("Посуда", 0, 0)], "Количество и максимальная цена по каждой категории, пустая — (0, 0)"
db2 = make_db([(1, "Б"), (2, "А")], [(1, 1, 5), (2, 2, 7)])
assert category_stats(db2) == [("А", 1, 7), ("Б", 1, 5)], "При равном количестве — по названию"
db3 = make_db([(1, "Пусто")], [])
assert category_stats(db3) == [("Пусто", 0, 0)], "Пустая категория считается как 0 товаров, а не 1"
--- solution
def category_stats(con):
    sql = """
    SELECT c.title, COUNT(p.id) AS cnt, COALESCE(MAX(p.price), 0)
    FROM categories AS c
    LEFT JOIN products AS p ON p.category_id = c.id
    GROUP BY c.id, c.title
    ORDER BY cnt DESC, c.title
    """
    return con.execute(sql).fetchall()
--- hint
`LEFT JOIN` плюс `GROUP BY c.id`. Считай `COUNT(p.id)`, а не `COUNT(*)`, и оберни `MAX` в `COALESCE(..., 0)`.
```

```exercise
# Лучшие клиенты
Интернет-магазин: `customers(id, name)`, `orders(id, customer_id, status)` и `items(order_id, price, qty)`. Напиши `top_customers(con, min_total)`: вернуть `(имя, число оплаченных заказов, потраченная сумма)` для тех, кто потратил не меньше `min_total`.

Учитываются только заказы со статусом `'paid'`. Сумма — это `price * qty` по всем позициям. Сортировка по сумме по убыванию. Значение `min_total` подставляется на место знака `?` в запросе (это уже сделано в заготовке).

Подвох: в одном заказе несколько позиций, поэтому заказы считай через `COUNT(DISTINCT ...)`.
--- starter
def top_customers(con, min_total):
    sql = """
    SELECT name, 0, 0
    FROM customers
    WHERE ? >= 0
    """
    return con.execute(sql, (min_total,)).fetchall()
--- tests
import sqlite3

def make_db(customers, orders, items):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT)")
    db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, status TEXT)")
    db.execute("CREATE TABLE items (order_id INTEGER, price INTEGER, qty INTEGER)")
    db.executemany("INSERT INTO customers VALUES (?, ?)", customers)
    db.executemany("INSERT INTO orders VALUES (?, ?, ?)", orders)
    db.executemany("INSERT INTO items VALUES (?, ?, ?)", items)
    return db

db1 = make_db(
    [(1, "Аня"), (2, "Борис"), (3, "Вера")],
    [(1, 1, "paid"), (2, 1, "paid"), (3, 2, "paid"), (4, 2, "cancelled"), (5, 3, "new")],
    [(1, 100, 2), (1, 50, 1), (2, 30, 1), (3, 500, 1), (4, 9000, 1), (5, 800, 1)],
)
assert top_customers(db1, 0) == [("Борис", 1, 500), ("Аня", 2, 280)], "Только оплаченные заказы, заказ с двумя позициями считается один раз"
assert top_customers(db1, 280) == [("Борис", 1, 500), ("Аня", 2, 280)], "Граница min_total включается"
assert top_customers(db1, 281) == [("Борис", 1, 500)], "Кто потратил меньше min_total — не попадает"
assert top_customers(db1, 10000) == [], "Никто не подходит — пустой список"
--- solution
def top_customers(con, min_total):
    sql = """
    SELECT c.name, COUNT(DISTINCT o.id), SUM(i.price * i.qty) AS total
    FROM customers AS c
    JOIN orders AS o ON o.customer_id = c.id
    JOIN items AS i ON i.order_id = o.id
    WHERE o.status = 'paid'
    GROUP BY c.id, c.name
    HAVING SUM(i.price * i.qty) >= ?
    ORDER BY total DESC
    """
    return con.execute(sql, (min_total,)).fetchall()
--- hint
Два `JOIN` подряд, затем `WHERE o.status = 'paid'`, `GROUP BY c.id` и `HAVING SUM(i.price * i.qty) >= ?`.
```
