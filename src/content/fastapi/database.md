---
title: "Базы данных и SQLAlchemy"
xp: 35
minutes: 22
---

API без хранилища забывает всё при перезапуске. Настоящие сервисы кладут данные в базу, а FastAPI с базой дружит через зависимости: каждому запросу выдаётся своя **сессия**, а после ответа она закрывается.

Стандарт де-факто для Python — **SQLAlchemy 2.0**. Ты уже знаешь SQL, `sqlite3` и идею ORM из трека web, поэтому здесь сосредоточимся на том, как всё это вписывается в FastAPI.

## Схема целиком

Запрос проходит такой путь:

```flow
Клиент | шлёт `POST /users` с JSON
FastAPI | проверяет тело по `UserCreate`, при ошибке отвечает `422`
get_db | зависимость открывает сессию SQLAlchemy и отдаёт её через `yield`
Обработчик | создаёт `User`, делает `db.add(user)` и `db.commit()`
SQL | сессия отправляет `INSERT` в базу данных
После yield | сессия закрывается, даже если обработчик упал
Ответ | `UserOut` превращается в JSON со статусом `201`
```

## Модели SQLAlchemy 2.0

Сервер и настоящая БД в браузере недоступны, поэтому этот код — для чтения:

```python static
from sqlalchemy import String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))
    email: Mapped[str] = mapped_column(String(100), unique=True)
    is_active: Mapped[bool] = mapped_column(default=True)

engine = create_engine("sqlite:///app.db")
SessionLocal = sessionmaker(engine, expire_on_commit=False)

Base.metadata.create_all(engine)
```

`Mapped[int]` — это и подсказка типа для редактора, и сигнал для SQLAlchemy, какой столбец создавать. `Mapped[str | None]` даст столбец, допускающий `NULL`.

## Зависимость get_db и обработчики

```python static
from collections.abc import Generator
from typing import Annotated
from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

app = FastAPI()

def get_db() -> Generator[Session, None, None]:
    with SessionLocal() as session:
        yield session

DbDep = Annotated[Session, Depends(get_db)]

class UserCreate(BaseModel):
    name: str
    email: str

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: str

@app.post("/users", response_model=UserOut, status_code=201)
def create_user(data: UserCreate, db: DbDep):
    user = User(name=data.name, email=data.email)
    db.add(user)
    db.commit()
    return user

@app.get("/users/{user_id}", response_model=UserOut)
def read_user(user_id: int, db: DbDep):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return user

@app.get("/users", response_model=list[UserOut])
def list_users(db: DbDep, skip: int = 0, limit: int = 10):
    return db.scalars(select(User).offset(skip).limit(limit)).all()
```

Здесь два набора моделей, и это важно: `UserCreate` описывает вход (без `id`), `UserOut` — выход (без внутренностей вроде пароля). `from_attributes=True` позволяет Pydantic читать поля прямо из ORM-объекта.

Идею «сессии» можно воспроизвести на чистом `sqlite3`.

## Мини-сессия: commit и rollback

```python
import sqlite3
from contextlib import contextmanager

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE)")
con.commit()

@contextmanager
def session(con):
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise

with session(con) as s:
    s.execute("INSERT INTO users (name, email) VALUES (?, ?)", ("Аня", "anna@example.com"))

try:
    with session(con) as s:
        s.execute("INSERT INTO users (name, email) VALUES (?, ?)", ("Борис", "boris@example.com"))
        s.execute("INSERT INTO users (name, email) VALUES (?, ?)", ("Двойник", "anna@example.com"))
except sqlite3.IntegrityError as e:
    print("ошибка:", e)

print(con.execute("SELECT name FROM users").fetchall())
```

Вторая вставка нарушила `UNIQUE`, и откатилась вся пачка, включая невинного Бориса. Это и есть смысл транзакции: либо всё, либо ничего.

```predict
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE t (x INTEGER)")
con.execute("INSERT INTO t VALUES (1)")
con.rollback()
print(con.execute("SELECT COUNT(*) FROM t").fetchone()[0])
--- explain
Создание таблицы выполнилось сразу, а `INSERT` открыл транзакцию, которую никто не подтвердил через `commit()`. `rollback()` отменил вставку, поэтому строк `0`. Без `commit` изменения в базе не сохраняются.
```

## Сессия как зависимость

Теперь повторим схему `get_db` на чистом Python: генератор выдаёт соединение и сам решает, что делать после обработчика.

```python
import sqlite3

def get_db():
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)")
    try:
        yield con
    finally:
        con.close()
        print("соединение закрыто")

def add_note(con, text):
    cur = con.execute("INSERT INTO notes (text) VALUES (?)", (text,))
    con.commit()
    return cur.lastrowid

gen = get_db()
con = next(gen)
print(add_note(con, "купить хлеб"))
print(con.execute("SELECT * FROM notes").fetchall())
next(gen, None)
```

## Слой доступа к данным

Чтобы обработчики не были набиты SQL, запросы выносят в отдельный класс (репозиторий) или набор функций. Обработчик говорит *что* нужно, репозиторий — *как* это достать.

```python
import sqlite3

class NoteRepo:
    def __init__(self, con):
        self.con = con
        con.row_factory = sqlite3.Row

    def add(self, text):
        cur = self.con.execute("INSERT INTO notes (text) VALUES (?)", (text,))
        self.con.commit()
        return cur.lastrowid

    def get(self, note_id):
        row = self.con.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()
        return dict(row) if row else None

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)")
repo = NoteRepo(con)
nid = repo.add("позвонить маме")
print(repo.get(nid))
print(repo.get(999))
```

Метод `get` возвращает `None`, если строки нет. Решать, превращать ли это в ответ 404, должен обработчик: он знает про HTTP, а репозиторий нет.

## Пагинация через LIMIT и OFFSET

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE items (id INTEGER PRIMARY KEY, title TEXT)")
con.executemany("INSERT INTO items (title) VALUES (?)", [(f"товар {i}",) for i in range(1, 8)])

def list_items(skip=0, limit=3):
    sql = "SELECT id, title FROM items ORDER BY id LIMIT ? OFFSET ?"
    return con.execute(sql, (limit, skip)).fetchall()

print(list_items())
print(list_items(skip=3))
print(list_items(skip=6, limit=10))
```

Во FastAPI это те же `skip` и `limit`, только запрос пишет `select(Item).offset(skip).limit(limit)`.

## Миграции

Когда в модель добавляется столбец, `create_all` существующую таблицу не изменит. Для изменения схемы живой базы используют миграции — инструмент **Alembic**:

```python static
# в терминале:
# alembic init migrations
# alembic revision --autogenerate -m "add is_active to users"
# alembic upgrade head
```

```warn
Никогда не склеивай SQL из строк пользователя (`f"... WHERE name = '{name}'"`). Это SQL-инъекция. Используй параметры (`?` в sqlite3, `select(...).where(...)` в SQLAlchemy).
```

```info
Для SQLite с FastAPI в `create_engine` часто добавляют `connect_args={"check_same_thread": False}`, потому что обработчики могут выполняться в разных потоках. Для PostgreSQL это не нужно.
```

```quiz
? Зачем во FastAPI делают отдельные модели `UserCreate` и `UserOut`, а не одну?
- Так требует SQLAlchemy
+ Вход и выход различаются: при создании нет `id`, а в ответ не нужно отдавать лишнее (например, пароль)
- Чтобы код был длиннее
> Модель входа и модель ответа решают разные задачи. Так API контролирует, что принимает и что раскрывает.
```

```quiz
? Что произойдёт с изменениями в сессии, если в блоке случилось исключение и был вызван `rollback()`?
+ Все незафиксированные изменения транзакции отменятся
- Сохранятся только те, что были до ошибки
- Сохранится всё, `rollback` ничего не делает
> `rollback` отменяет всё, что не было подтверждено через `commit`, поэтому база остаётся в согласованном состоянии.
```

```quiz
? Почему сессию открывают в зависимости с `yield`, а не создают одну на всё приложение?
- Одна сессия на приложение быстрее и безопаснее
+ Каждый запрос должен получать свою сессию и закрывать её после ответа, чтобы запросы не мешали друг другу
- Потому что `yield` ускоряет SQL
> Общая сессия смешивала бы транзакции разных запросов. Зависимость с `yield` даёт «одна сессия на запрос» и гарантированное закрытие.
```

```exercise
# Контекстный менеджер сессии
Напиши контекстный менеджер `session_scope(con)` (через `contextlib.contextmanager`). Он отдаёт соединение `con` внутрь блока `with`. Если блок завершился без ошибки, делает `con.commit()`, а если было исключение, делает `con.rollback()` и пробрасывает исключение дальше.
--- starter
from contextlib import contextmanager

@contextmanager
def session_scope(con):
    yield con
--- tests
import sqlite3
con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE t (x INTEGER)")
con.commit()

with session_scope(con) as c:
    c.execute("INSERT INTO t VALUES (1)")
con.rollback()
assert con.execute("SELECT COUNT(*) FROM t").fetchone()[0] == 1, "После успешного блока данные должны быть сохранены (commit)"

try:
    with session_scope(con) as c:
        c.execute("INSERT INTO t VALUES (2)")
        c.execute("INSERT INTO t VALUES (3)")
        raise RuntimeError("сбой")
    raised = False
except RuntimeError:
    raised = True
assert raised, "Исключение должно пробрасываться наружу"
assert con.execute("SELECT COUNT(*) FROM t").fetchone()[0] == 1, "После ошибки вставки откатываются (rollback)"

with session_scope(con) as c:
    c.execute("INSERT INTO t VALUES (4)")
assert con.execute("SELECT x FROM t ORDER BY x").fetchall() == [(1,), (4,)], "Менеджер можно использовать повторно"
--- solution
from contextlib import contextmanager

@contextmanager
def session_scope(con):
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
--- hint
Оберни `yield con` в `try`: после него `con.commit()`, а в `except Exception:` вызови `con.rollback()` и сделай `raise`.
```

```exercise
# Репозиторий пользователей
Напиши класс `UserRepo(con)` для таблицы `users(id, name, email)`. Методы: `add(name, email)` вставляет строку и возвращает словарь `{"id", "name", "email"}`; `get(user_id)` возвращает такой словарь или `None`; `list(skip=0, limit=10)` возвращает список словарей, отсортированных по `id`, со смещением и лимитом; `delete(user_id)` удаляет строку и возвращает `True`, а если такой не было, то `False`. Не забывай `commit` после изменений.
--- starter
class UserRepo:
    def __init__(self, con):
        self.con = con

    def add(self, name, email):
        pass

    def get(self, user_id):
        pass

    def list(self, skip=0, limit=10):
        pass

    def delete(self, user_id):
        pass
--- tests
import sqlite3
con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL)")
repo = UserRepo(con)

a = repo.add("Аня", "a@x.ru")
assert a == {"id": 1, "name": "Аня", "email": "a@x.ru"}, "add возвращает словарь с id: " + str(a)
b = repo.add("Борис", "b@x.ru")
assert b["id"] == 2, "Второй id равен 2"
assert repo.get(2) == {"id": 2, "name": "Борис", "email": "b@x.ru"}, "get возвращает словарь"
assert repo.get(99) is None, "Несуществующий пользователь: None"

for i in range(3, 8):
    repo.add(f"U{i}", f"u{i}@x.ru")
assert [u["id"] for u in repo.list()] == [1, 2, 3, 4, 5, 6, 7], "По умолчанию отдаются все (до 10)"
assert [u["id"] for u in repo.list(skip=2, limit=3)] == [3, 4, 5], "skip=2, limit=3 → id 3, 4, 5"
assert repo.list(skip=50) == [], "Смещение за пределами даёт пустой список"

assert repo.delete(2) is True, "Удаление существующего возвращает True"
assert repo.delete(2) is False, "Повторное удаление возвращает False"
assert repo.get(2) is None, "После удаления пользователя нет"
con.rollback()
assert repo.get(1) is not None and repo.get(2) is None, "Изменения зафиксированы commit-ом"
--- solution
class UserRepo:
    def __init__(self, con):
        self.con = con

    def _row(self, row):
        return {"id": row[0], "name": row[1], "email": row[2]}

    def add(self, name, email):
        cur = self.con.execute("INSERT INTO users (name, email) VALUES (?, ?)", (name, email))
        self.con.commit()
        return {"id": cur.lastrowid, "name": name, "email": email}

    def get(self, user_id):
        row = self.con.execute("SELECT id, name, email FROM users WHERE id = ?", (user_id,)).fetchone()
        return self._row(row) if row else None

    def list(self, skip=0, limit=10):
        rows = self.con.execute(
            "SELECT id, name, email FROM users ORDER BY id LIMIT ? OFFSET ?", (limit, skip)
        ).fetchall()
        return [self._row(r) for r in rows]

    def delete(self, user_id):
        cur = self.con.execute("DELETE FROM users WHERE id = ?", (user_id,))
        self.con.commit()
        return cur.rowcount > 0
--- hint
Для `add` возьми `cursor.lastrowid`. Для `delete` смотри `cursor.rowcount`: если он больше нуля, строка существовала. Для `list` используй `ORDER BY id LIMIT ? OFFSET ?`.
```

```exercise
# Зависимость get_db
Напиши генератор `db_dependency(factory)`: создаёт соединение `con = factory()` и отдаёт его через `yield`. Если обработчик отработал нормально (генератор продолжили), вызови `con.commit()`. Если в генератор бросили исключение, вызови `con.rollback()` и пробрось его дальше. В любом случае в конце вызови `con.close()`.
--- starter
def db_dependency(factory):
    con = factory()
    yield con
--- tests
class FakeCon:
    def __init__(self):
        self.log = []
    def commit(self):
        self.log.append("commit")
    def rollback(self):
        self.log.append("rollback")
    def close(self):
        self.log.append("close")

fake = FakeCon()
gen = db_dependency(lambda: fake)
assert next(gen) is fake, "Генератор отдаёт соединение из factory"
assert fake.log == [], "До конца обработчика ничего не вызывается"
next(gen, None)
assert fake.log == ["commit", "close"], "Успех: commit, затем close. Получено: " + str(fake.log)

fake2 = FakeCon()
gen = db_dependency(lambda: fake2)
next(gen)
try:
    gen.throw(ValueError("сбой в обработчике"))
    raised = False
except ValueError:
    raised = True
assert raised, "Исключение должно пройти наружу"
assert fake2.log == ["rollback", "close"], "Ошибка: rollback, затем close. Получено: " + str(fake2.log)
--- solution
def db_dependency(factory):
    con = factory()
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()
--- hint
Структура `try: yield con; con.commit()`, `except Exception: con.rollback(); raise`, `finally: con.close()`.
```

```exercise bug
# Баг: SQL-инъекция
Функция `find_users(con, name)` ищет пользователей по точному имени и возвращает список имён. Сейчас запрос собирается f-строкой, поэтому имя с кавычкой ломает запрос, а строка вида `x' OR '1'='1` возвращает всех пользователей. Исправь функцию: передавай значение параметром запроса.
--- starter
def find_users(con, name):
    sql = f"SELECT name FROM users WHERE name = '{name}'"
    return [row[0] for row in con.execute(sql).fetchall()]
--- tests
import sqlite3
con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)")
con.executemany("INSERT INTO users (name) VALUES (?)", [("Аня",), ("Борис",), ("O'Brien",)])
assert find_users(con, "Аня") == ["Аня"], "Обычное имя находится"
assert find_users(con, "Нет такого") == [], "Несуществующее имя: пустой список"
assert find_users(con, "O'Brien") == ["O'Brien"], "Имя с апострофом не должно ломать запрос"
assert find_users(con, "x' OR '1'='1") == [], "Инъекция не должна вернуть всех пользователей"
assert find_users(con, "'; DROP TABLE users; --") == [], "Попытка удалить таблицу безвредна"
assert con.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 3, "Таблица цела"
assert find_users(con, "") == [], "Пустое имя: пустой список"
--- solution
def find_users(con, name):
    rows = con.execute("SELECT name FROM users WHERE name = ?", (name,)).fetchall()
    return [row[0] for row in rows]
--- hint
Поставь в запросе заполнитель `?`, а значение передай вторым аргументом `execute` в кортеже: `(name,)`.
```

```exercise
# Атомарный перевод денег
В таблице `accounts(id, balance)` хранятся счета. Напиши `transfer(con, src, dst, amount)`, который переводит деньги со счёта `src` на `dst` одной транзакцией. Если `amount` не больше нуля, выбрось `ValueError`. Если какого-то счёта нет, выбрось `LookupError`. Если на `src` не хватает денег, выбрось `ValueError`. При любой ошибке в базе не должно остаться никаких следов операции (сделай `rollback`). При успехе сделай `commit`.
--- starter
def transfer(con, src, dst, amount):
    pass
--- tests
import sqlite3

def make():
    con = sqlite3.connect(":memory:")
    con.execute("CREATE TABLE accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL)")
    con.executemany("INSERT INTO accounts VALUES (?, ?)", [(1, 100), (2, 50)])
    con.commit()
    return con

def balances(con):
    return dict(con.execute("SELECT id, balance FROM accounts").fetchall())

con = make()
transfer(con, 1, 2, 30)
con.rollback()
assert balances(con) == {1: 70, 2: 80}, "После перевода 30: {1: 70, 2: 80}"

con = make()
try:
    transfer(con, 1, 2, 500)
    ok = False
except ValueError:
    ok = True
assert ok, "Не хватает денег: ValueError"
assert balances(con) == {1: 100, 2: 50}, "Балансы не изменились"

for bad in (0, -5):
    try:
        transfer(con, 1, 2, bad)
        ok = False
    except ValueError:
        ok = True
    assert ok, f"Сумма {bad} недопустима: ValueError"

con = make()
try:
    transfer(con, 1, 99, 10)
    ok = False
except LookupError:
    ok = True
assert ok, "Нет счёта получателя: LookupError"
con.commit()
assert balances(con) == {1: 100, 2: 50}, "Списание со счёта 1 откачено, получателя нет: " + str(balances(con))

con = make()
try:
    transfer(con, 99, 1, 10)
    ok = False
except LookupError:
    ok = True
assert ok, "Нет счёта отправителя: LookupError"

con = make()
transfer(con, 1, 2, 100)
con.rollback()
assert balances(con) == {1: 0, 2: 150}, "Можно перевести всю сумму"
--- solution
def transfer(con, src, dst, amount):
    if amount <= 0:
        raise ValueError("сумма должна быть положительной")
    try:
        row = con.execute("SELECT balance FROM accounts WHERE id = ?", (src,)).fetchone()
        if row is None:
            raise LookupError(f"нет счёта {src}")
        if row[0] < amount:
            raise ValueError("недостаточно средств")
        con.execute("UPDATE accounts SET balance = balance - ? WHERE id = ?", (amount, src))
        cur = con.execute("UPDATE accounts SET balance = balance + ? WHERE id = ?", (amount, dst))
        if cur.rowcount == 0:
            raise LookupError(f"нет счёта {dst}")
        con.commit()
    except Exception:
        con.rollback()
        raise
--- hint
Сначала проверь сумму, потом в `try` прочитай баланс отправителя, спиши, зачисли и посмотри `cursor.rowcount` второго `UPDATE`: если 0, получателя нет. В `except Exception` сделай `rollback` и `raise`.
```
