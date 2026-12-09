---
title: "Запросы через ORM"
xp: 40
minutes: 25
---

Модели описывают таблицы, а читать и менять данные нужно запросами. В Django для этого у каждой модели есть **менеджер** `objects`, а запросы возвращают **QuerySet** — «ленивый» список строк, к которому можно добавлять условия цепочкой.

Пусть есть модели из прошлого урока (`Author` и `Post` со связью `ForeignKey`). Вот как выглядят основные запросы. Запустить их в браузере нельзя, поэтому блоки статические:

```python static
from blog.models import Post, Author

Post.objects.all()                         # все посты
Post.objects.filter(is_published=True)     # подходящие под условие
Post.objects.exclude(views=0)              # всё, кроме подходящих
Post.objects.get(pk=1)                     # ровно один объект

# создание
Post.objects.create(title="Привет", author=anya)
post = Post(title="Второй", author=anya)
post.save()
```

`get()` строг: если объекта нет — исключение `Post.DoesNotExist`, если найдено несколько — `MultipleObjectsReturned`. Для «может не быть» используют `filter(...).first()`: вернёт объект или `None`.

## Lookups: условия через двойное подчёркивание

Что делать, если нужно «просмотров не меньше 100» или «заголовок содержит слово»? Тип сравнения дописывают к имени поля через `__`:

```python static
Post.objects.filter(views__gte=100)             # >=
Post.objects.filter(views__lt=10)               # <
Post.objects.filter(title__icontains="django")  # содержит, без учёта регистра
Post.objects.filter(title__startswith="Как")
Post.objects.filter(id__in=[1, 2, 3])
Post.objects.filter(created_at__year=2025)
Post.objects.filter(author__name="Аня")         # через связь!
```

Условия в одном `filter()` соединяются через `AND`. Для `OR` и `NOT` есть объекты `Q`:

```python static
from django.db.models import Q

Post.objects.filter(Q(views__gte=100) | Q(is_published=False))
Post.objects.filter(~Q(title__icontains="спам"))
```

## Как устроен QuerySet: делаем свой

Лучший способ понять `filter`, `exclude` и `order_by` — написать их самим на списке словарей. Начнём с разбора ключа `поле__lookup`:

```python
OPS = {
    "exact": lambda a, b: a == b,
    "gt": lambda a, b: a > b,
    "gte": lambda a, b: a >= b,
    "lt": lambda a, b: a < b,
    "lte": lambda a, b: a <= b,
    "contains": lambda a, b: b in a,
    "icontains": lambda a, b: b.lower() in a.lower(),
    "in": lambda a, b: a in b,
}

def matches(row, key, value):
    field, _, op = key.partition("__")
    op = op or "exact"
    return OPS[op](row[field], value)

row = {"title": "Учим Django", "views": 120}
print(matches(row, "views__gte", 100))
print(matches(row, "title__icontains", "django"))
print(matches(row, "views", 5))
```

Теперь сам `QuerySet`. Он хранит исходные данные и список условий, а настоящая работа начинается только при переборе.

```python
OPS = {
    "exact": lambda a, b: a == b,
    "gte": lambda a, b: a >= b,
    "lt": lambda a, b: a < b,
    "icontains": lambda a, b: b.lower() in a.lower(),
}

def matches(row, key, value):
    field, _, op = key.partition("__")
    return OPS[op or "exact"](row[field], value)

class QuerySet:
    def __init__(self, rows, conditions=(), ordering=()):
        self._rows = rows
        self._conditions = list(conditions)   # (negate, key, value)
        self._ordering = list(ordering)

    def filter(self, **kw):
        extra = [(False, k, v) for k, v in kw.items()]
        return QuerySet(self._rows, self._conditions + extra, self._ordering)

    def exclude(self, **kw):
        extra = [(True, k, v) for k, v in kw.items()]
        return QuerySet(self._rows, self._conditions + extra, self._ordering)

    def order_by(self, *fields):
        return QuerySet(self._rows, self._conditions, fields)

    def _fetch(self):
        print("  (выполняем запрос)")
        result = [r for r in self._rows
                  if all(matches(r, k, v) != neg for neg, k, v in self._conditions)]
        for f in reversed(self._ordering):
            result.sort(key=lambda r, f=f: r[f.lstrip("-")], reverse=f.startswith("-"))
        return result

    def __iter__(self):
        return iter(self._fetch())

posts = [
    {"title": "Django для всех", "views": 120},
    {"title": "Про ORM", "views": 15},
    {"title": "Тонкости Django", "views": 300},
]

qs = QuerySet(posts).filter(title__icontains="django").exclude(views__lt=150).order_by("-views")
print("QuerySet создан, запросов пока не было")
for p in qs:
    print(p["title"], p["views"])
```

Ключевая мысль: цепочка `filter().exclude().order_by()` не обращается к данным, а только копит условия. Каждый метод возвращает **новый** QuerySet, исходный не меняется.

## Ленивость

В Django запрос к базе уходит только тогда, когда результат реально нужен: при переборе в цикле, `list(qs)`, `len(qs)`, индексе `qs[0]`, `print`. Построение цепочки бесплатно.

```python
class LazyQuery:
    executed = 0

    def __init__(self, rows):
        self.rows = rows
        self._cache = None

    def _load(self):
        if self._cache is None:
            LazyQuery.executed += 1
            self._cache = list(self.rows)
        return self._cache

    def __iter__(self):
        return iter(self._load())

    def __len__(self):
        return len(self._load())

q = LazyQuery([1, 2, 3])
print("Запросов:", LazyQuery.executed)
for x in q:
    pass
print("После цикла:", LazyQuery.executed)
print(len(q), list(q))
print("После повторных использований:", LazyQuery.executed)
```

После первого выполнения результат **кэшируется** внутри QuerySet, поэтому повторный перебор той же переменной базу не трогает. Но новый `filter()` создаст новый QuerySet и новый запрос.

```predict
calls = []
class Q:
    cache = None
    def rows(self):
        if self.cache is None:
            calls.append("sql")
            self.cache = [1, 2]
        return self.cache
a, b = Q(), Q()
a.rows(); a.rows(); b.rows()
print(calls)
--- explain
Кэш хранится в каждом объекте отдельно (присваивание `self.cache` создаёт атрибут экземпляра). `a` сходил в «базу» один раз, а повторный вызов взял кэш. Но `b` — другой QuerySet, и ему нужен свой запрос.
```

```tip
Хочешь посмотреть реальный SQL? Напиши `print(qs.query)` или в `manage.py shell` проверь `qs.explain()`. Для подсчёта используй `qs.count()`: он делает `SELECT COUNT(*)`, а не загружает все строки, как `len(qs)`.
```

## Связи в запросах

Через `__` можно «проходить» по внешним ключам, а у родителя есть обратный менеджер (по умолчанию `<модель>_set`, или `related_name`):

```python static
anya = Author.objects.get(name="Аня")
anya.posts.all()                     # related_name="posts"
anya.posts.filter(views__gte=100)

post = Post.objects.get(pk=1)
post.author.name                     # прямая связь: объект автора
Post.objects.filter(author__name__startswith="А")
Author.objects.filter(posts__views__gte=100).distinct()
```

## Проблема N+1 и select_related

Самая частая ошибка производительности. Допустим, нужно вывести список постов с именами авторов:

```python static
for post in Post.objects.all():     # 1 запрос: все посты
    print(post.author.name)         # +1 запрос на КАЖДЫЙ пост
```

100 постов — 101 запрос. Это и есть N+1. Решение — сразу подтянуть связанные строки одним `JOIN`:

```python static
for post in Post.objects.select_related("author"):   # 1 запрос с JOIN
    print(post.author.name)
```

`select_related` работает для `ForeignKey` и `OneToOneField`. Для «многие ко многим» и обратных связей есть `prefetch_related`: он делает **два** запроса и склеивает результат в Python.

Сравним оба подхода на настоящей базе, посчитав запросы:

```python
import sqlite3

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER);
INSERT INTO author VALUES (1, 'Аня'), (2, 'Борис');
INSERT INTO post VALUES (1, 'A1', 1), (2, 'A2', 1), (3, 'B1', 2);
""")

queries = 0
def q(sql, *args):
    global queries
    queries += 1
    return con.execute(sql, args).fetchall()

# N+1
for post_id, title, author_id in q("SELECT id, title, author_id FROM post"):
    name = q("SELECT name FROM author WHERE id = ?", author_id)[0][0]
print("N+1, запросов:", queries)

# select_related
queries = 0
rows = q("SELECT post.title, author.name FROM post JOIN author ON author.id = post.author_id")
print("JOIN, запросов:", queries)
print(rows)
```

При трёх постах разница мала. При тысяче постов — тысяча лишних запросов против одного.

```warn
N+1 незаметен на тестовых данных и «взрывается» на реальных. Привыкай смотреть число запросов: в Django есть `django-debug-toolbar`, а в тестах — `assertNumQueries`.
```

## Срезы, подсчёт и обновление

```python static
Post.objects.order_by("-views")[:5]            # топ-5 (LIMIT 5)
Post.objects.filter(is_published=True).count()
Post.objects.filter(views=0).exists()
Post.objects.filter(views=0).update(is_published=False)   # массовое обновление
Post.objects.filter(is_published=False).delete()
```

```quiz
? В чём разница между `filter(...)` и `get(...)`?
- Разницы нет
+ `filter` возвращает QuerySet (возможно пустой), `get` — один объект или исключение
- `get` быстрее, потому что не обращается к базе
> `get` ждёт ровно одну строку: ноль даёт `DoesNotExist`, больше одной — `MultipleObjectsReturned`.
```

```quiz
? Когда выполняется SQL-запрос в `qs = Post.objects.filter(views__gte=10).order_by("-views")`?
- В момент вызова `filter`
- В момент вызова `order_by`
+ Только когда результат нужен: например, при переборе в цикле
> QuerySet ленивый: цепочка только накапливает условия.
```

```quiz
? Как убрать проблему N+1 при обращении к `post.author`?
- Добавить `.count()`
+ Использовать `select_related("author")`
- Использовать `exclude()` вместо `filter()`
> `select_related` подтягивает автора тем же запросом через `JOIN`.
```

## Практика

```exercise
# Lookup-фильтр
Напиши функцию `lookup(value, op, arg)`. Операторы: `"exact"`, `"gt"`, `"gte"`, `"lt"`, `"lte"`, `"contains"`, `"icontains"`, `"startswith"`, `"in"`. Верни `True` или `False`: подходит ли `value` под условие с аргументом `arg`. Для неизвестного оператора выбрось `ValueError`.
--- starter
def lookup(value, op, arg):
    return False
--- tests
assert lookup(5, "exact", 5) is True, "exact: равно"
assert lookup(5, "gt", 5) is False, "gt: строго больше"
assert lookup(5, "gte", 5) is True, "gte: больше или равно"
assert lookup(5, "lt", 6) is True, "lt"
assert lookup(5, "lte", 4) is False, "lte"
assert lookup("Django", "contains", "jan") is True, "contains учитывает регистр: 'jan' в 'Django'"
assert lookup("Django", "contains", "JAN") is False, "contains: регистр важен"
assert lookup("Django", "icontains", "JAN") is True, "icontains: регистр не важен"
assert lookup("Django", "startswith", "Dj") is True, "startswith"
assert lookup(3, "in", [1, 2, 3]) is True, "in: значение в списке"
assert lookup(4, "in", (1, 2, 3)) is False, "in: значения нет в кортеже"
try:
    lookup(1, "weird", 1)
except ValueError:
    pass
else:
    raise AssertionError("Неизвестный оператор — ValueError")
--- solution
def lookup(value, op, arg):
    ops = {
        "exact": lambda a, b: a == b,
        "gt": lambda a, b: a > b,
        "gte": lambda a, b: a >= b,
        "lt": lambda a, b: a < b,
        "lte": lambda a, b: a <= b,
        "contains": lambda a, b: b in a,
        "icontains": lambda a, b: b.lower() in a.lower(),
        "startswith": lambda a, b: a.startswith(b),
        "in": lambda a, b: a in b,
    }
    if op not in ops:
        raise ValueError(f"Неизвестный оператор {op}")
    return bool(ops[op](value, arg))
--- hint
Удобно завести словарь «оператор → lambda» и вызвать нужную. Не забудь проверку на неизвестный оператор.
```

```exercise
# Фильтр по строке-условию
Напиши функцию `filter_rows(rows, **conditions)`. `rows` — список словарей, `conditions` — условия в стиле Django: `views__gte=100`, `title__icontains="abc"`, `author="Аня"` (без суффикса — точное равенство). Поддержи суффиксы `gt`, `gte`, `lt`, `lte`, `icontains`, `in`. Все условия объединяются через AND. Верни новый список, исходный не меняй, порядок строк сохрани.
--- starter
def filter_rows(rows, **conditions):
    return rows
--- tests
rows = [
    {"title": "Django", "views": 100, "author": "Аня"},
    {"title": "Flask", "views": 50, "author": "Борис"},
    {"title": "Про django-orm", "views": 300, "author": "Аня"},
]
copy = [dict(r) for r in rows]
assert [r["title"] for r in filter_rows(rows, views__gte=100)] == ["Django", "Про django-orm"], "gte"
assert [r["title"] for r in filter_rows(rows, title__icontains="DJANGO")] == ["Django", "Про django-orm"], "icontains"
assert [r["title"] for r in filter_rows(rows, author="Аня", views__lt=200)] == ["Django"], "Два условия вместе (AND)"
assert filter_rows(rows, author__in=["Борис", "Вера"])[0]["title"] == "Flask", "in"
assert filter_rows(rows, views__gt=1000) == [], "Ничего не подошло"
assert len(filter_rows(rows)) == 3, "Без условий — все строки"
res = filter_rows(rows)
assert res is not rows, "Нужно вернуть новый список"
assert rows == copy, "Исходные данные не меняются"
--- solution
def filter_rows(rows, **conditions):
    ops = {
        "exact": lambda a, b: a == b,
        "gt": lambda a, b: a > b,
        "gte": lambda a, b: a >= b,
        "lt": lambda a, b: a < b,
        "lte": lambda a, b: a <= b,
        "icontains": lambda a, b: b.lower() in a.lower(),
        "in": lambda a, b: a in b,
    }
    def ok(row):
        for key, value in conditions.items():
            field, _, op = key.partition("__")
            if not ops[op or "exact"](row[field], value):
                return False
        return True
    return [r for r in rows if ok(r)]
--- hint
Раздели ключ через `key.partition("__")`: получишь поле и оператор (пустой оператор — `exact`). Для каждой строки проверь все условия.
```

```exercise
# Свой QuerySet
Напиши класс `QS`. Конструктор принимает список словарей. Методы `filter(**kw)` и `exclude(**kw)` (только точное равенство полей) и `order_by(*fields)` (поле с префиксом `-` означает убывание, можно несколько полей) возвращают **новый** `QS`. Метод `all()` возвращает список словарей, `count()` — их число, `first()` — первую строку или `None`. Исходный список не должен меняться, а `filter` и `exclude` не должны выполняться, пока не вызван `all()`, `count()` или `first()` (тест подменит данные между созданием цепочки и её выполнением).
--- starter
class QS:
    pass
--- tests
data = [
    {"n": "a", "age": 30, "city": "М"},
    {"n": "b", "age": 20, "city": "П"},
    {"n": "c", "age": 30, "city": "П"},
]
qs = QS(data)
q1 = qs.filter(age=30)
q2 = q1.exclude(city="М")
assert [r["n"] for r in q1.all()] == ["a", "c"], "filter по age"
assert [r["n"] for r in q2.all()] == ["c"], "exclude поверх filter"
assert [r["n"] for r in qs.all()] == ["a", "b", "c"], "Исходный QS не изменился"
assert [r["n"] for r in qs.order_by("-age", "n").all()] == ["a", "c", "b"], "Убывание по age, затем по n"
assert [r["n"] for r in qs.order_by("age", "-n").all()] == ["b", "c", "a"], "Возрастание age, затем убывание n"
assert qs.filter(city="П").count() == 2, "count"
assert qs.filter(city="Z").first() is None, "first на пустом результате"
assert qs.order_by("age").first()["n"] == "b", "first после сортировки"
assert q1 is not qs and q2 is not q1, "Методы возвращают новые объекты"
lazy_src = [{"x": 1}]
lq = QS(lazy_src).filter(x=2)
lazy_src.append({"x": 2})
assert lq.count() == 1, "Условия применяются лениво, при выполнении"
assert len(data) == 3, "Исходный список не должен меняться"
--- solution
class QS:
    def __init__(self, rows, conds=(), ordering=()):
        self._rows = rows
        self._conds = tuple(conds)
        self._ordering = tuple(ordering)

    def filter(self, **kw):
        return QS(self._rows, self._conds + tuple((False, k, v) for k, v in kw.items()), self._ordering)

    def exclude(self, **kw):
        return QS(self._rows, self._conds + tuple((True, k, v) for k, v in kw.items()), self._ordering)

    def order_by(self, *fields):
        return QS(self._rows, self._conds, fields)

    def all(self):
        result = [r for r in self._rows
                  if all((r[k] == v) != neg for neg, k, v in self._conds)]
        for f in reversed(self._ordering):
            result.sort(key=lambda r, f=f: r[f.lstrip("-")], reverse=f.startswith("-"))
        return result

    def count(self):
        return len(self.all())

    def first(self):
        rows = self.all()
        return rows[0] if rows else None
--- hint
Храни не результат, а исходные данные + условия + порядок. Сортируй по полям с конца (устойчивая сортировка) — так несколько ключей работают правильно.
```

```exercise bug
# Баг: filter портит исходный QuerySet
Мини-QuerySet `QS` должен быть неизменяемым: `filter(**kw)` возвращает новый `QS` с отфильтрованными строками, а исходный остаётся прежним (так в Django, поэтому из одного `base` можно строить разные запросы). Сейчас после `base.filter(...)` сам `base` теряет строки. Исправь `filter`.
--- starter
class QS:
    def __init__(self, rows):
        self.rows = rows

    def filter(self, **kw):
        self.rows = [r for r in self.rows if all(r[k] == v for k, v in kw.items())]
        return self

    def count(self):
        return len(self.rows)
--- tests
data = [{"city": "М", "age": 1}, {"city": "П", "age": 2}, {"city": "П", "age": 3}]
base = QS(data)
spb = base.filter(city="П")
msk = base.filter(city="М")
assert spb.count() == 2, "В Петербурге два человека"
assert msk.count() == 1, "В Москве один человек"
assert base.count() == 3, "Исходный QS не должен меняться"
assert spb is not base, "filter возвращает новый объект"
assert spb.filter(age=3).count() == 1, "Цепочка filter работает"
assert spb.count() == 2, "Промежуточный QS тоже не меняется"
assert base.filter().count() == 3, "filter без условий оставляет всё"
assert len(data) == 3, "Исходный список не изменён"
--- solution
class QS:
    def __init__(self, rows):
        self.rows = rows

    def filter(self, **kw):
        return QS([r for r in self.rows if all(r[k] == v for k, v in kw.items())])

    def count(self):
        return len(self.rows)
--- hint
Не присваивай `self.rows`. Построй новый список и верни `QS(...)` с ним.
```

```exercise
# Победи N+1
Напиши функцию `posts_with_authors(con)`. Соединение `con` (sqlite3) содержит таблицы `author(id, name)` и `post(id, title, author_id)`. Верни список кортежей `(title, author_name)`, отсортированный по `post.id`, используя **ровно один** SQL-запрос (`con.execute` вызывается один раз). Посты без автора (`author_id IS NULL`) должны попасть в результат с именем `None`.
--- starter
def posts_with_authors(con):
    return []
--- tests
import sqlite3

class Counting:
    def __init__(self, con):
        self.con = con
        self.calls = 0
    def execute(self, *a):
        self.calls += 1
        return self.con.execute(*a)

con = sqlite3.connect(":memory:")
con.executescript("""
CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER);
INSERT INTO author VALUES (1, 'Аня'), (2, 'Борис');
INSERT INTO post VALUES (1, 'P1', 2), (2, 'P2', 1), (3, 'P3', NULL), (4, 'P4', 2);
""")
c = Counting(con)
res = posts_with_authors(c)
assert res == [("P1", "Борис"), ("P2", "Аня"), ("P3", None), ("P4", "Борис")], "Результат: пары (заголовок, автор), порядок по id поста, без автора — None"
assert c.calls == 1, f"Должен быть ровно один запрос, сейчас {c.calls}"
con2 = sqlite3.connect(":memory:")
con2.executescript("CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT); CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER);")
assert posts_with_authors(Counting(con2)) == [], "Пустая база — пустой список"
--- solution
def posts_with_authors(con):
    sql = """
    SELECT post.title, author.name
    FROM post LEFT JOIN author ON author.id = post.author_id
    ORDER BY post.id
    """
    return [tuple(r) for r in con.execute(sql).fetchall()]
--- hint
Нужен `LEFT JOIN`: обычный `JOIN` потеряет посты без автора. Не забудь `ORDER BY post.id`.
```
