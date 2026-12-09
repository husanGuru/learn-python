---
title: "sqlite3 из Python"
xp: 30
minutes: 18
---

SQL ты уже знаешь, теперь научимся выполнять его из программы. **SQLite** — это целая база данных в одном файле, без отдельного сервера. Она есть в телефонах и браузерах, а модуль `sqlite3` входит в стандартную библиотеку Python.

Работа всегда одна и та же: открыть соединение, выполнить запросы, прочитать результат. Вместо файла можно указать `":memory:"` — тогда база живёт в памяти и исчезает вместе с программой. Это удобно для экспериментов и тестов.

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT NOT NULL)")
con.execute("INSERT INTO notes (text) VALUES ('Купить хлеб')")
con.execute("INSERT INTO notes (text) VALUES ('Выучить SQL')")

cursor = con.execute("SELECT id, text FROM notes")
for row in cursor:
    print(row)
```

`execute` возвращает **курсор** — объект, из которого читают результат. Каждая строка приходит кортежем. `INTEGER PRIMARY KEY` заполняется автоматически.

## Путь запроса

```flow
Python | вызывает `con.execute("SELECT ... WHERE name = ?", (name,))`
sqlite3 | передаёт базе текст запроса и значения отдельно
SQLite | разбирает запрос, выполняет его и находит строки
Курсор | хранит результат и отдаёт его порцией за порцией
Python | читает строки: `fetchone()`, `fetchmany(n)`, `fetchall()` или цикл `for`
```

## Как читать результат

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE cities (name TEXT, population INTEGER)")
con.execute("INSERT INTO cities VALUES ('Ташкент', 3000), ('Самарканд', 560), ('Бухара', 280)")

sql = "SELECT name, population FROM cities ORDER BY population DESC"

print(con.execute(sql).fetchone())   # одна строка или None
print(con.execute(sql).fetchmany(2)) # не больше двух
print(con.execute(sql).fetchall())   # все списком
```

```predict
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("CREATE TABLE t (n INTEGER); INSERT INTO t VALUES (1), (2), (3);")
cur = con.execute("SELECT n FROM t ORDER BY n")
print(cur.fetchone(), cur.fetchmany(1))
print(cur.fetchall(), cur.fetchone())
--- explain
Курсор помнит, где остановился: `fetchone()` забрал `(1,)`, `fetchmany(1)` следующую строку `[(2,)]`. Остаток `fetchall()` — `[(3,)]`, а когда строки кончились, `fetchone()` возвращает `None`. Прочитанное повторно не отдаётся.
```

Обращаться к столбцам по номеру неудобно. Если задать `row_factory = sqlite3.Row`, строки начнут вести себя почти как словари:

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.row_factory = sqlite3.Row
con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)")
con.execute("INSERT INTO users (name, age) VALUES ('Аня', 25)")

row = con.execute("SELECT * FROM users").fetchone()
print(row["name"], row["age"])
print(dict(row))
```

## Параметры запросов

Значения почти всегда приходят снаружи: из формы, из ссылки, от пользователя. Подставлять их в SQL через f-строку **нельзя**. Вот что случается:

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE users (name TEXT, password TEXT)")
con.execute("INSERT INTO users VALUES ('admin', 's3cret'), ('anya', 'qwerty')")

password = "' OR '1'='1"   # «пароль», который ввёл злоумышленник

sql = f"SELECT name FROM users WHERE name = 'admin' AND password = '{password}'"
print(sql)
print("Вошли как:", con.execute(sql).fetchall())
```

Кавычка из «пароля» закрыла строку, а остаток стал частью запроса: условие `'1'='1'` всегда истинно. Это называется **SQL-инъекция**, одна из самых известных уязвимостей.

Правильный способ — поставить в запрос знак `?`, а значения передать отдельно:

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE users (name TEXT, password TEXT)")
con.execute("INSERT INTO users VALUES ('admin', 's3cret')")

sql = "SELECT name FROM users WHERE name = ? AND password = ?"

print(con.execute(sql, ("admin", "' OR '1'='1")).fetchall())
print(con.execute(sql, ("admin", "s3cret")).fetchall())

# именованные параметры
print(con.execute("SELECT name FROM users WHERE name = :who", {"who": "admin"}).fetchall())
```

База получает запрос и данные раздельно, поэтому значение никогда не превратится в команду. Заодно не нужно думать о кавычках: имя `O'Brien` сохранится без проблем.

```warn
Параметры — это кортеж или список. Для одного значения нужна запятая: `(name,)`. Запись `(name)` — это просто строка в скобках, и `sqlite3` решит, что каждый символ — отдельный параметр.
```

Знаком `?` подставляют только **значения**. Имя таблицы или столбца так передать нельзя: если оно приходит от пользователя, проверяй его по списку разрешённых.

## INSERT, UPDATE, DELETE

У курсора есть два полезных свойства: `lastrowid` — номер добавленной строки, `rowcount` — сколько строк изменено. `executemany` выполняет запрос для каждого набора параметров.

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done INTEGER DEFAULT 0)")

cur = con.execute("INSERT INTO tasks (title) VALUES (?)", ("Полить цветы",))
print("Новый id:", cur.lastrowid)

con.executemany("INSERT INTO tasks (title) VALUES (?)", [("Позвонить",), ("Отчёт",)])

cur = con.execute("UPDATE tasks SET done = 1 WHERE id = ?", (2,))
print("Обновлено строк:", cur.rowcount)

cur = con.execute("DELETE FROM tasks WHERE done = ?", (1,))
print("Удалено строк:", cur.rowcount)

print(con.execute("SELECT * FROM tasks").fetchall())
```

`UPDATE` и `DELETE` без `WHERE` меняют **всю** таблицу, так что перед запуском перечитай условие.

## Транзакции

Перевод денег — это два запроса: списать у одного и начислить другому. Если программа упадёт между ними, деньги пропадут. **Транзакция** объединяет запросы по принципу «всё или ничего»: `commit()` сохраняет изменения, `rollback()` отменяет их.

Соединение можно использовать в `with`: при успешном выходе произойдёт `commit`, при исключении — `rollback`.

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE acc (name TEXT, money INTEGER CHECK (money >= 0))")
con.execute("INSERT INTO acc VALUES ('Аня', 100), ('Борис', 50)")
con.commit()

try:
    with con:
        con.execute("UPDATE acc SET money = money + 500 WHERE name = 'Борис'")
        con.execute("UPDATE acc SET money = money - 500 WHERE name = 'Аня'")
except sqlite3.IntegrityError as e:
    print("Перевод отменён:", e)

print(con.execute("SELECT * FROM acc").fetchall())
```

```predict
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE t (n INTEGER CHECK (n >= 0))")
try:
    with con:
        con.execute("INSERT INTO t VALUES (1)")
        con.execute("INSERT INTO t VALUES (-1)")
except sqlite3.IntegrityError:
    print("откат")
print(con.execute("SELECT COUNT(*) FROM t").fetchone())
--- explain
Второй `INSERT` нарушает `CHECK`, и возникает `IntegrityError`. Блок `with con:` откатывает всю транзакцию, включая уже выполненный первый `INSERT`. В таблице нет ни одной строки: `(0,)`.
```

Борису деньги уже «начислились», но второй запрос нарушил ограничение `CHECK`, и откатилось всё.

```info
`with con:` управляет транзакцией, но **не закрывает** соединение. Когда база больше не нужна, вызови `con.close()`. Если база в файле и ты забыл `commit`, изменения пропадут при закрытии.
```

```quiz
? Какой вызов безопасен, если `name` ввёл пользователь?
- `con.execute(f"SELECT * FROM users WHERE name = '{name}'")`
- `con.execute("SELECT * FROM users WHERE name = '%s'" % name)`
+ `con.execute("SELECT * FROM users WHERE name = ?", (name,))`
> Только в третьем случае значение передаётся отдельно от текста запроса.
```

```quiz
? Что вернёт `fetchone()`, если запрос не нашёл ни одной строки?
+ `None`
- Пустой кортеж `()`
- Выбросит исключение
> Поэтому перед обращением к `row[0]` проверяют, что строка есть.
```

```quiz
? Внутри `with con:` выполнился первый `INSERT`, а затем возникло исключение. Что с первой записью?
- Останется в базе
+ Будет отменена
- Останется, но помеченной как ошибочная
> При исключении блок `with con:` делает `rollback`, и отменяются все изменения транзакции.
```

```exercise bug
# Баг: переименование без параметров
Функция `rename_user(con, user_id, new_name)` меняет имя пользователя и возвращает `True`, если пользователь найден, иначе `False`. В ней две ошибки: значения подставлены в SQL через f-строку (ломается на апострофе и открыта для инъекций), и изменения не сохраняются. Исправь обе.
--- starter
def rename_user(con, user_id, new_name):
    cur = con.execute(f"UPDATE users SET name = '{new_name}' WHERE id = {user_id}")
    return cur.rowcount == 1
--- tests
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)")
db.executemany("INSERT INTO users VALUES (?, ?)", [(1, "Аня"), (2, "Борис")])
db.commit()

def names():
    return db.execute("SELECT name FROM users ORDER BY id").fetchall()

assert rename_user(db, 1, "Анна") is True and names() == [("Анна",), ("Борис",)], "Обычное переименование"
assert not db.in_transaction, "Изменения сохранены (commit)"
assert rename_user(db, 2, "O'Brien") is True and names()[1] == ("O'Brien",), "Апостроф в имени не ломает запрос"
assert rename_user(db, 99, "Никто") is False, "Нет такого пользователя → False"
assert rename_user(db, 1, "x' WHERE 1=1 --") is True and names() == [("x' WHERE 1=1 --",), ("O'Brien",)], "Текст попадает в имя как есть и не затрагивает других"
--- solution
def rename_user(con, user_id, new_name):
    with con:
        cur = con.execute("UPDATE users SET name = ? WHERE id = ?", (new_name, user_id))
    return cur.rowcount == 1
--- hint
Подставь значения через `?` и передай их кортежем. Чтобы изменения сохранились, выполни запрос внутри `with con:` или вызови `con.commit()`.
```

```exercise
# Поиск по имени
Таблица `contacts(name, phone)` уже есть. Напиши функцию `find_phone(con, name)`, которая возвращает телефон контакта или `None`, если такого нет. Имя может содержать кавычки, поэтому используй параметры запроса.
--- starter
def find_phone(con, name):
    pass
--- tests
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE contacts (name TEXT, phone TEXT)")
db.executemany("INSERT INTO contacts VALUES (?, ?)", [("Аня", "111"), ("O'Brien", "222"), ("Вера", "333")])

assert find_phone(db, "Аня") == "111", "find_phone(db, 'Аня') → '111'"
assert find_phone(db, "Вера") == "333", "find_phone(db, 'Вера') → '333'"
assert find_phone(db, "Олег") is None, "Нет контакта — None"
assert find_phone(db, "O'Brien") == "222", "Имя с апострофом находится"
assert find_phone(db, "' OR '1'='1") is None, "SQL-инъекция не срабатывает"
--- solution
def find_phone(con, name):
    row = con.execute("SELECT phone FROM contacts WHERE name = ?", (name,)).fetchone()
    if row is None:
        return None
    return row[0]
--- hint
`con.execute("... WHERE name = ?", (name,)).fetchone()`, а затем проверь результат на `None`.
```

```exercise
# Добавить и посчитать
Напиши `add_products(con, products)`: функция получает список кортежей `(название, цена)`, добавляет их в таблицу `products(id INTEGER PRIMARY KEY, title TEXT, price INTEGER)` и возвращает общее количество товаров в таблице после добавления. Изменения нужно сохранить (`commit`).
--- starter
def add_products(con, products):
    return 0
--- tests
import sqlite3

def make_db():
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, price INTEGER)")
    db.commit()
    return db

db1 = make_db()
assert add_products(db1, [("Чай", 20), ("Мёд", 90)]) == 2, "После двух товаров в таблице 2 строки"
assert not db1.in_transaction, "Изменения сохранены через commit"
assert add_products(db1, [("Д'Артаньян", 5)]) == 3, "Количество общее, названия с апострофом не ломают запрос"
assert db1.execute("SELECT title, price FROM products ORDER BY id").fetchall() == [("Чай", 20), ("Мёд", 90), ("Д'Артаньян", 5)], "Данные записаны верно"
db2 = make_db()
assert add_products(db2, []) == 0, "Пустой список — в таблице 0 строк"
--- solution
def add_products(con, products):
    with con:
        con.executemany("INSERT INTO products (title, price) VALUES (?, ?)", products)
    return con.execute("SELECT COUNT(*) FROM products").fetchone()[0]
--- hint
Используй `executemany` внутри `with con:`, а количество получи запросом `SELECT COUNT(*)`.
```

```exercise
# Списание со склада
Есть таблица `stock(item TEXT PRIMARY KEY, qty INTEGER)`. Напиши `take(con, item, amount)`: уменьшить остаток товара на `amount`, если товар есть и его хватает. Верни `True` при успехе, иначе `False` (и ничего не меняй). Отрицательный или нулевой `amount` — тоже `False`.

Подсказка к идее: условие «хватает» можно записать прямо в `WHERE`, а успех узнать по `rowcount`.
--- starter
def take(con, item, amount):
    return False
--- tests
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE stock (item TEXT PRIMARY KEY, qty INTEGER)")
db.executemany("INSERT INTO stock VALUES (?, ?)", [("гайка", 10), ("болт", 3)])
db.commit()

def qty(name):
    return db.execute("SELECT qty FROM stock WHERE item = ?", (name,)).fetchone()[0]

assert take(db, "гайка", 4) is True and qty("гайка") == 6, "Списали 4 гайки, осталось 6"
assert take(db, "болт", 3) is True and qty("болт") == 0, "Можно списать весь остаток"
assert take(db, "гайка", 7) is False and qty("гайка") == 6, "Не хватает — False, остаток не меняется"
assert take(db, "шуруп", 1) is False, "Неизвестный товар — False"
assert take(db, "гайка", -5) is False and qty("гайка") == 6, "Отрицательное количество не пополняет склад"
assert take(db, "гайка", 0) is False, "Ноль списать нельзя"
assert not db.in_transaction, "Изменения сохранены через commit"
--- solution
def take(con, item, amount):
    if amount <= 0:
        return False
    with con:
        cur = con.execute(
            "UPDATE stock SET qty = qty - ? WHERE item = ? AND qty >= ?",
            (amount, item, amount),
        )
    return cur.rowcount == 1
--- hint
`UPDATE stock SET qty = qty - ? WHERE item = ? AND qty >= ?`. Если `rowcount` равен 1, списание произошло.
```

```exercise
# Перевод между счетами
Таблица `accounts(name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0))`. Напиши `transfer(con, sender, receiver, amount)`, которая переводит деньги **одной транзакцией**.

Верни `True`, если перевод прошёл. Верни `False` и не меняй ничего, если: сумма не положительная, не хватает денег или одного из счетов не существует.
--- starter
def transfer(con, sender, receiver, amount):
    con.execute("UPDATE accounts SET balance = balance - ? WHERE name = ?", (amount, sender))
    con.execute("UPDATE accounts SET balance = balance + ? WHERE name = ?", (amount, receiver))
    con.commit()
    return True
--- tests
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0))")
db.executemany("INSERT INTO accounts VALUES (?, ?)", [("a", 100), ("b", 40)])
db.commit()

def balances():
    return dict(db.execute("SELECT name, balance FROM accounts"))

def safe(*args):
    try:
        return transfer(db, *args)
    except Exception as e:
        return type(e).__name__

assert safe("a", "b", 30) is True and balances() == {"a": 70, "b": 70}, "Обычный перевод: 30 от a к b"
assert safe("b", "a", 70) is True and balances() == {"a": 140, "b": 0}, "Можно перевести весь остаток"
assert safe("b", "a", 1) is False and balances() == {"a": 140, "b": 0}, "Не хватает денег — False"
assert safe("a", "nobody", 50) is False and balances() == {"a": 140, "b": 0}, "Нет получателя — деньги не пропадают"
assert safe("nobody", "a", 50) is False and balances() == {"a": 140, "b": 0}, "Нет отправителя — деньги не появляются"
assert safe("a", "b", -10) is False and balances() == {"a": 140, "b": 0}, "Отрицательная сумма запрещена"
assert not db.in_transaction, "Транзакция завершена: commit или rollback"
--- solution
import sqlite3

def transfer(con, sender, receiver, amount):
    if amount <= 0:
        return False
    try:
        with con:
            out = con.execute("UPDATE accounts SET balance = balance - ? WHERE name = ?", (amount, sender))
            inc = con.execute("UPDATE accounts SET balance = balance + ? WHERE name = ?", (amount, receiver))
            if out.rowcount != 1 or inc.rowcount != 1:
                raise ValueError("нет такого счёта")
    except (sqlite3.IntegrityError, ValueError):
        return False
    return True
--- hint
Выполни оба `UPDATE` внутри `with con:`. Если `rowcount` какого-то из них не 1, выброси исключение — `with` откатит всё. Нехватку денег поймает `CHECK` (`sqlite3.IntegrityError`).
```
