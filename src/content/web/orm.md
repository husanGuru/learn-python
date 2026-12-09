---
title: "Что такое ORM"
xp: 30
minutes: 18
---

В программе мы работаем с объектами: у пользователя есть `user.name`, у задачи — метод `complete()`. База данных мыслит иначе: таблицы, строки, SQL. Переводить одно в другое приходится постоянно, и этот код быстро надоедает.

**ORM** (Object-Relational Mapping, «объектно-реляционное отображение») — это библиотека-переводчик:

| В Python | В базе |
|---|---|
| класс | таблица |
| объект | строка |
| атрибут | столбец |

Чтобы понять, что происходит внутри, напишем маленькую ORM сами.

## Путь запроса через ORM

```flow
Код | `Product.objects.filter(price__lt=50)` или вызов метода своей модели
ORM | смотрит на описание класса: имя таблицы, столбцы, типы
SQL | строит запрос вроде `SELECT ... FROM product WHERE price < ?`
База | выполняет запрос и возвращает строки
ORM | превращает строки в объекты модели
Код | работает с обычными объектами: `product.title`
```

## Боль без ORM

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)")
con.execute("INSERT INTO users (name, age) VALUES ('Аня', 25)")

row = con.execute("SELECT * FROM users").fetchone()
print(row)
print(row[1], row[2])  # что такое 1 и 2? надо помнить порядок столбцов
```

## Шаг 1: строка превращается в объект

Опишем строку таблицы классом. Здесь удобен `dataclass`:

```python
import sqlite3
from dataclasses import dataclass

@dataclass
class User:
    id: int
    name: str
    age: int

    def is_adult(self):
        return self.age >= 18

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)")
con.execute("INSERT INTO users (name, age) VALUES ('Аня', 25), ('Тимур', 12)")

users = [User(*row) for row in con.execute("SELECT id, name, age FROM users")]
for u in users:
    print(u, u.is_adult())
```

Теперь вместо `row[2]` пишем `u.age`, а у данных появились методы.

## Шаг 2: SQL собирается из описания класса

У `dataclass` можно узнать список полей функцией `fields()`. Значит, запрос не нужно писать руками для каждой таблицы:

```python
from dataclasses import dataclass, fields, astuple

@dataclass
class Book:
    title: str
    author: str
    year: int

def insert_sql(obj):
    table = type(obj).__name__.lower() + "s"
    names = [f.name for f in fields(obj)]
    marks = ", ".join("?" for _ in names)
    return f"INSERT INTO {table} ({', '.join(names)}) VALUES ({marks})", astuple(obj)

sql, params = insert_sql(Book("Метель", "Пушкин", 1830))
print(sql)
print(params)
```

Имена таблиц и столбцов берутся из **нашего кода**, а значения по-прежнему уходят через `?`. Так ORM защищает от SQL-инъекций.

```predict
from dataclasses import dataclass

@dataclass
class P:
    title: str
    price: int

a = P("Чай", 20)
b = P("Чай", 20)
print(a == b, a is b)
print(a)
--- explain
`dataclass` сам пишет `__eq__`: объекты равны, если равны все поля, поэтому `a == b` истинно. Но это два разных объекта, `is` даёт `False`. Так в ORM две модели, загруженные из одной строки, равны по значению, но не являются одним объектом. Печать показывает `__repr__`, который тоже создал `dataclass`.
```

## Шаг 3: базовый класс Model

Вынесем общую логику в родительский класс, и любая модель получит `save()` и `all()` бесплатно:

```python
import sqlite3
from dataclasses import dataclass, fields

con = sqlite3.connect(":memory:")

class Model:
    @classmethod
    def columns(cls):
        return [f.name for f in fields(cls)]

    @classmethod
    def create_table(cls):
        con.execute(f"CREATE TABLE {cls.__name__} ({', '.join(cls.columns())})")

    def save(self):
        names = self.columns()
        marks = ", ".join("?" for _ in names)
        values = [getattr(self, n) for n in names]
        con.execute(f"INSERT INTO {type(self).__name__} VALUES ({marks})", values)

    @classmethod
    def all(cls):
        sql = f"SELECT {', '.join(cls.columns())} FROM {cls.__name__}"
        return [cls(*row) for row in con.execute(sql)]

@dataclass
class Product(Model):
    title: str
    price: int

Product.create_table()
Product("Чай", 20).save()
Product("Мёд", 90).save()
print(Product.all())
```

Двадцать строк — и это уже ORM. Ни одного SQL в коде, который пользуется моделью.

## Настоящие ORM

В реальных проектах берут готовые библиотеки. Две самые известные — Django ORM и SQLAlchemy. В браузере они здесь не запустятся, поэтому просто посмотри, как это выглядит. Django:

```python static
from django.db import models

class Product(models.Model):
    title = models.CharField(max_length=100)
    price = models.IntegerField()

Product.objects.create(title="Чай", price=20)
cheap = Product.objects.filter(price__lt=50).order_by("title")
```

SQLAlchemy:

```python static
from sqlalchemy import create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

class Base(DeclarativeBase):
    pass

class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str]
    price: Mapped[int]

engine = create_engine("sqlite:///shop.db")
Base.metadata.create_all(engine)

with Session(engine) as session:
    session.add(Product(title="Чай", price=20))
    session.commit()
    cheap = session.scalars(select(Product).where(Product.price < 50)).all()
```

Идея та же: класс описывает таблицу, а методы строят SQL.

## Проблема N+1

ORM прячет запросы, и можно не заметить, что их стало слишком много. Пример: показать заказы вместе с именами клиентов.

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER);
INSERT INTO customers VALUES (1, 'Аня'), (2, 'Борис');
INSERT INTO orders VALUES (1, 1), (2, 2), (3, 1), (4, 2);
""")
con.set_trace_callback(lambda sql: print("  SQL:", sql))

print("Плохо: запрос на каждый заказ")
for order_id, customer_id in con.execute("SELECT * FROM orders").fetchall():
    con.execute("SELECT name FROM customers WHERE id = ?", (customer_id,)).fetchone()

print("Хорошо: один JOIN")
con.execute("SELECT o.id, c.name FROM orders o JOIN customers c ON c.id = o.customer_id").fetchall()
```

```predict
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("CREATE TABLE c (id INTEGER PRIMARY KEY, name TEXT); CREATE TABLE o (id INTEGER PRIMARY KEY, c_id INTEGER); INSERT INTO c VALUES (1, 'A'), (2, 'B'); INSERT INTO o VALUES (1, 1), (2, 2), (3, 1);")
log = []
con.set_trace_callback(log.append)
for oid, cid in con.execute("SELECT * FROM o").fetchall():
    con.execute("SELECT name FROM c WHERE id = ?", (cid,)).fetchone()
print(len(log))
--- explain
Один запрос за списком заказов и ещё по одному на каждый из трёх заказов: `1 + 3 = 4`. Каждый вызов `con.execute` отправляет в базу отдельный запрос.
```

Один запрос за списком плюс по запросу на каждый из N элементов. На четырёх заказах незаметно, на десяти тысячах — страница «висит». В Django для этого есть `select_related`, в SQLAlchemy — `joinedload`.

```tip
ORM не отменяет SQL. Хороший разработчик знает, какой запрос получится из его кода, а для сложных отчётов не стесняется написать SQL руками.
```

```quiz
? Чему в базе данных соответствует **объект** модели?
- Таблице
+ Строке таблицы
- Столбцу
> Класс описывает таблицу, каждый объект — одну строку, атрибут — значение в столбце.
```

```quiz
? Ты выводишь 100 статей и для каждой отдельно загружаешь автора. Сколько запросов уйдёт в базу?
- 1
- 100
+ 101
> Один за списком статей и ещё по одному на каждую: это и есть проблема N+1.
```

```quiz
? Почему мини-ORM вставляет имя таблицы через f-строку, а значения через `?`?
+ Имя таблицы берётся из кода программы и параметром не передаётся, а значения приходят извне
- Это ошибка: через f-строку можно подставлять всё
- `?` работает быстрее только для чисел
> Параметры годятся лишь для значений. Имена из кода программы под контролем разработчика, а данные пользователя — нет.
```

```order
# Генерация INSERT из класса
Собери программу, которая по полям `dataclass` строит текст запроса `INSERT` с местами под значения.
--- lines
from dataclasses import dataclass, fields
@dataclass
class Book:
    title: str
    year: int
names = [f.name for f in fields(Book)]
marks = ", ".join("?" for _ in names)
print(f"INSERT INTO books ({', '.join(names)}) VALUES ({marks})")
--- explain
Сначала импорт и класс, потом из его полей получаем имена столбцов и строку из знаков `?`, а в конце собираем запрос. Результат: `INSERT INTO books (title, year) VALUES (?, ?)`. Имена берутся из кода, значения потом пойдут отдельно через `?`.
```

```exercise
# Строки в объекты
Дан класс `User` (готов в заготовке). Напиши `load_users(con)`: прочитать таблицу `users(id, name, age)` и вернуть список объектов `User`, отсортированный по `id`. Учти: столбцы в таблице могут идти в любом порядке, поэтому перечисли их в `SELECT` явно.
--- starter
from dataclasses import dataclass

@dataclass
class User:
    id: int
    name: str
    age: int

def load_users(con):
    return con.execute("SELECT * FROM users").fetchall()
--- tests
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE users (age INTEGER, name TEXT, id INTEGER PRIMARY KEY)")
db.execute("INSERT INTO users (id, name, age) VALUES (2, 'Вера', 40), (1, 'Олег', 17)")

assert load_users(db) == [User(1, "Олег", 17), User(2, "Вера", 40)], "Список объектов User по возрастанию id"
assert all(isinstance(u, User) for u in load_users(db)), "Это объекты User, а не кортежи"
db.execute("DELETE FROM users")
assert load_users(db) == [], "Пустая таблица — пустой список"
--- solution
from dataclasses import dataclass

@dataclass
class User:
    id: int
    name: str
    age: int

def load_users(con):
    rows = con.execute("SELECT id, name, age FROM users ORDER BY id")
    return [User(*row) for row in rows]
--- hint
`SELECT id, name, age FROM users ORDER BY id`, затем `User(*row)` для каждой строки.
```

```exercise
# Генератор SELECT
Напиши `build_select(table, columns, filters)`, которая возвращает кортеж `(sql, params)`.

- `columns` — список разрешённых столбцов таблицы.
- `filters` — словарь вида `столбец: значение`. Условия соединяются через `AND` в порядке словаря.
- Если фильтр указывает на столбец не из `columns`, выброси `ValueError`.

Пример: `build_select("users", ["id", "name", "age"], {"name": "Аня", "age": 25})` возвращает `("SELECT id, name, age FROM users WHERE name = ? AND age = ?", ["Аня", 25])`. Без фильтров часть `WHERE` отсутствует.
--- starter
def build_select(table, columns, filters):
    sql = f"SELECT * FROM {table}"
    params = []
    return sql, params
--- tests
sql, params = build_select("users", ["id", "name", "age"], {"name": "Аня", "age": 25})
assert sql == "SELECT id, name, age FROM users WHERE name = ? AND age = ?", "Запрос с двумя условиями"
assert list(params) == ["Аня", 25], "Значения вынесены в params по порядку"
sql, params = build_select("books", ["title"], {})
assert sql == "SELECT title FROM books" and list(params) == [], "Без фильтров нет WHERE"
sql, params = build_select("books", ["title", "year"], {"year": "1; DROP TABLE books"})
assert sql == "SELECT title, year FROM books WHERE year = ?", "Значения не попадают в текст запроса"

def raises(filters):
    try:
        build_select("users", ["id", "name"], filters)
    except ValueError:
        return True
    return False

assert raises({"password": "x"}), "Неизвестный столбец — ValueError"
assert raises({"name": "a", "1=1 OR name": "b"}), "Подозрительное имя столбца — ValueError"
--- solution
def build_select(table, columns, filters):
    sql = f"SELECT {', '.join(columns)} FROM {table}"
    conditions = []
    params = []
    for column, value in filters.items():
        if column not in columns:
            raise ValueError(f"нет столбца {column}")
        conditions.append(f"{column} = ?")
        params.append(value)
    if conditions:
        sql += " WHERE " + " AND ".join(conditions)
    return sql, params
--- hint
Собери список условий вида `"name = ?"` и склей его через `" AND ".join(...)`. Имя столбца проверь до того, как вставлять в запрос.
```

```exercise
# Репозиторий задач
Сделай мини-ORM для списка дел. Класс `Task` готов. Напиши класс `TaskRepo`, который получает соединение с базой и сам создаёт таблицу `tasks`.

- `add(title)` — добавить невыполненную задачу и вернуть объект `Task` с присвоенным `id`.
- `get(task_id)` — вернуть `Task` или `None`.
- `complete(task_id)` — отметить выполненной; вернуть `True`, а если такой задачи нет — `False`.
- `pending()` — список невыполненных задач по возрастанию `id`.

Поле `done` у объекта должно быть `bool` (в SQLite это число 0 или 1).
--- starter
from dataclasses import dataclass

@dataclass
class Task:
    id: int
    title: str
    done: bool

class TaskRepo:
    def __init__(self, con):
        self.con = con

    def add(self, title):
        pass

    def get(self, task_id):
        pass

    def complete(self, task_id):
        pass

    def pending(self):
        pass
--- tests
import sqlite3

db = sqlite3.connect(":memory:")
repo = TaskRepo(db)
a = repo.add("Купить хлеб")
b = repo.add("Позвонить маме")
assert a == Task(a.id, "Купить хлеб", False) and a.id != b.id, "add возвращает Task с уникальным id"
assert db.execute("SELECT COUNT(*) FROM tasks").fetchone()[0] == 2, "Задачи лежат в таблице tasks"
assert repo.get(b.id) == b, "get возвращает ту же задачу"
assert repo.get(999) is None, "Нет задачи — None"
assert repo.complete(a.id) is True, "complete существующей задачи — True"
assert repo.complete(999) is False, "complete несуществующей — False"
assert repo.get(a.id).done is True, "done — это True типа bool"
assert repo.pending() == [b], "В pending только невыполненные"
c = repo.add("Д'Артаньян'); DROP TABLE tasks; --")
assert repo.get(c.id).title == "Д'Артаньян'); DROP TABLE tasks; --", "Любой текст сохраняется как есть"
assert repo.pending() == [b, c], "pending по возрастанию id"
--- solution
from dataclasses import dataclass

@dataclass
class Task:
    id: int
    title: str
    done: bool

class TaskRepo:
    def __init__(self, con):
        self.con = con
        con.execute("CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY, title TEXT, done INTEGER)")

    def _to_task(self, row):
        return Task(row[0], row[1], bool(row[2]))

    def add(self, title):
        with self.con:
            cur = self.con.execute("INSERT INTO tasks (title, done) VALUES (?, 0)", (title,))
        return Task(cur.lastrowid, title, False)

    def get(self, task_id):
        row = self.con.execute("SELECT id, title, done FROM tasks WHERE id = ?", (task_id,)).fetchone()
        return None if row is None else self._to_task(row)

    def complete(self, task_id):
        with self.con:
            cur = self.con.execute("UPDATE tasks SET done = 1 WHERE id = ?", (task_id,))
        return cur.rowcount == 1

    def pending(self):
        rows = self.con.execute("SELECT id, title, done FROM tasks WHERE done = 0 ORDER BY id")
        return [self._to_task(row) for row in rows]
--- hint
Создай таблицу в `__init__`. Заведи вспомогательный метод, превращающий строку в `Task` (с `bool(...)`). Новый `id` лежит в `cursor.lastrowid`, а успех `UPDATE` виден по `rowcount`.
```
