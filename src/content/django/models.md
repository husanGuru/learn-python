---
title: "Модели и миграции"
xp: 35
minutes: 20
---

**Модель** в Django — это класс Python, который описывает таблицу в базе. Атрибуты класса — столбцы, объекты — строки. Идею ORM ты уже видел в уроке про ORM: в Django этот механизм встроен.

Модели живут в `models.py` приложения и наследуются от `models.Model`:

```python static
# blog/models.py
from django.db import models

class Post(models.Model):
    title = models.CharField(max_length=200)
    body = models.TextField(blank=True)
    views = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title
```

Django сам добавит первичный ключ `id` (автоинкремент), создаст таблицу `blog_post` и научит класс сохранять и читать строки.

## Как работают поля

Каждое поле — объект со своими правилами: тип, обязательность, ограничения. Сделаем мини-версию: поле умеет проверять значение, а модель собирает свои поля автоматически.

```python
class Field:
    def __init__(self, default=None, required=True):
        self.default = default
        self.required = required

    def clean(self, value):
        if value is None:
            if self.default is not None:
                return self.default
            if self.required:
                raise ValueError("поле обязательно")
            return None
        return value

class CharField(Field):
    def __init__(self, max_length, **kw):
        super().__init__(**kw)
        self.max_length = max_length

    def clean(self, value):
        value = super().clean(value)
        if value is not None and len(value) > self.max_length:
            raise ValueError(f"не длиннее {self.max_length} символов")
        return value

class IntegerField(Field):
    def clean(self, value):
        value = super().clean(value)
        if value is not None and not isinstance(value, int):
            raise ValueError("нужно целое число")
        return value

print(CharField(max_length=5).clean("abc"))
print(IntegerField(default=0).clean(None))
try:
    CharField(max_length=3).clean("длинное")
except ValueError as e:
    print("Ошибка:", e)
```

Теперь модель: класс, который находит поля среди атрибутов и принимает значения в конструкторе.

```python
class Field:
    def __init__(self, default=None, required=True):
        self.default, self.required = default, required
    def clean(self, value):
        if value is None:
            if self.default is not None:
                return self.default
            if self.required:
                raise ValueError("обязательное поле")
        return value

class CharField(Field):
    def __init__(self, max_length, **kw):
        super().__init__(**kw)
        self.max_length = max_length
    def clean(self, value):
        value = super().clean(value)
        if value is not None and len(value) > self.max_length:
            raise ValueError("слишком длинное значение")
        return value

class Model:
    def __init__(self, **kwargs):
        fields = {n: f for n, f in type(self).__dict__.items() if isinstance(f, Field)}
        for name, field in fields.items():
            try:
                value = field.clean(kwargs.get(name))
            except ValueError as e:
                raise ValueError(f"{name}: {e}")
            setattr(self, name, value)

class Post(Model):
    title = CharField(max_length=10)
    author = CharField(max_length=20, default="аноним")

    def __str__(self):
        return f"{self.title} ({self.author})"

p = Post(title="Привет")
print(p)
try:
    Post(author="Аня")
except ValueError as e:
    print(e)
```

Обрати внимание на `setattr`: после создания объекта `p.title` — это уже строка, а не поле. Django делает похожую работу, только сложнее (через метаклассы).

## Популярные поля

| Поле | Что хранит |
|---|---|
| `CharField(max_length=...)` | короткая строка (максимальная длина обязательна) |
| `TextField` | длинный текст |
| `IntegerField`, `PositiveIntegerField` | целые числа |
| `DecimalField(max_digits, decimal_places)` | деньги и точные дроби |
| `BooleanField` | да/нет |
| `DateField`, `DateTimeField` | даты и время |
| `EmailField`, `URLField`, `SlugField` | строки с проверкой формата |

Общие параметры: `default`, `null=True` (в базе допускается `NULL`), `blank=True` (в формах можно оставить пустым), `unique=True`, `choices`.

```info
`null` относится к базе данных, а `blank` — к проверке форм. Для строк принято использовать `blank=True` без `null`: пустая строка вместо `NULL`.
```

## Связи между моделями

Связи — это те же внешние ключи, что ты видел в SQL. В Django их три вида:

```python static
# blog/models.py
from django.db import models

class Author(models.Model):
    name = models.CharField(max_length=100)

class Tag(models.Model):
    name = models.CharField(max_length=30, unique=True)

class Post(models.Model):
    title = models.CharField(max_length=200)
    # один автор — много постов
    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name="posts")
    # пост и теги: многие ко многим
    tags = models.ManyToManyField(Tag, blank=True)

class Profile(models.Model):
    # строго один к одному
    author = models.OneToOneField(Author, on_delete=models.CASCADE)
```

`on_delete` обязателен и говорит, что делать при удалении «родителя»:

| Значение | Поведение |
|---|---|
| `CASCADE` | удалить зависимые строки вместе с ним |
| `PROTECT` | запретить удаление, пока есть зависимые |
| `SET_NULL` | обнулить ссылку (нужен `null=True`) |
| `SET_DEFAULT` | поставить значение по умолчанию |

## Миграции: история схемы

Изменил модель — база сама не поменяется. Для этого есть два шага:

```bash static
python manage.py makemigrations   # сравнить модели с историей и написать файл миграции
python manage.py migrate          # применить непримёненные миграции к базе
```

`makemigrations` создаёт файл вроде `blog/migrations/0001_initial.py`. Это обычный Python-код с перечнем операций:

```python static
# blog/migrations/0001_initial.py
from django.db import migrations, models

class Migration(migrations.Migration):
    initial = True
    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Post",
            fields=[
                ("id", models.BigAutoField(primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=200)),
            ],
        ),
    ]
```

```flow
models.py | меняешь класс модели: добавляешь поле `views`
makemigrations | Django сравнивает модели с историей и пишет файл `0002_post_views.py`
Git | файл миграции коммитится вместе с кодом
migrate | выполняет непримёненные миграции по порядку
django_migrations | в таблицу записывается, что `0002` применена
База данных | схема совпадает с моделями
```

Миграции лежат в git вместе с кодом. Коллега скачал твой коммит, выполнил `migrate`, и его база пришла к той же схеме. Покажем идею на `sqlite3`: «миграции» — упорядоченный список SQL-шагов, и применяются только новые.

```python
import sqlite3

MIGRATIONS = [
    ("0001_initial", "CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT NOT NULL)"),
    ("0002_add_views", "ALTER TABLE post ADD COLUMN views INTEGER NOT NULL DEFAULT 0"),
]

def migrate(con):
    con.execute("CREATE TABLE IF NOT EXISTS applied (name TEXT PRIMARY KEY)")
    done = {r[0] for r in con.execute("SELECT name FROM applied")}
    for name, sql in MIGRATIONS:
        if name in done:
            continue
        con.execute(sql)
        con.execute("INSERT INTO applied VALUES (?)", (name,))
        print("Применена", name)

con = sqlite3.connect(":memory:")
migrate(con)
migrate(con)  # повторный запуск ничего не делает
print([r[1] for r in con.execute("PRAGMA table_info(post)")])
```

Таблица `applied` — аналог `django_migrations`, где Django помнит, что уже применено.

```warn
Не редактируй уже применённые и закоммиченные миграции. Если нужно изменить схему, измени модель и создай новую миграцию.
```

## __str__

Без `__str__` объект выглядит как `Post object (1)`, и в админке и в консоли разобраться невозможно. Определи читаемое представление:

```python
class Post:
    def __init__(self, title, author):
        self.title = title
        self.author = author

class PostWithStr(Post):
    def __str__(self):
        return f"{self.title} — {self.author}"

print(Post("Заметка", "Аня"))
print(PostWithStr("Заметка", "Аня"))
```

```predict
class Post:
    tags = []

a, b = Post(), Post()
a.tags.append("x")
print(b.tags, a.tags is b.tags)
--- explain
Список `tags` создан один раз на уровне класса и общий для всех объектов. Поэтому в Django изменяемые значения по умолчанию задают через вызываемый объект: `default=list`, а не `default=[]`.
```

```quiz
? Что делает `python manage.py makemigrations`?
- Меняет таблицы в базе данных
+ Сравнивает модели с историей миграций и создаёт файл с описанием изменений
- Запускает сервер
> Таблицы меняет `migrate`. `makemigrations` только записывает, что изменилось, в файл миграции.
```

```quiz
? Какой параметр обязателен для `ForeignKey` в Django 5?
- `null=True`
- `related_name`
+ `on_delete`
> Нужно явно решить, что произойдёт с зависимыми строками при удалении родителя.
```

```quiz
? В чём разница между `null=True` и `blank=True`?
- Разницы нет
+ `null` разрешает `NULL` в базе, `blank` разрешает пустое значение при проверке форм
- `null` для чисел, `blank` для строк
> Первое — про хранение, второе — про валидацию.
```

## Практика

```exercise
# Валидируемое поле
Напиши функцию `clean_char(value, max_length, required=True)`. Если `value` равен `None` или пустой строке: при `required=True` выбрось `ValueError`, иначе верни пустую строку `""`. Если строка длиннее `max_length`, выбрось `ValueError`. Иначе верни строку без пробелов по краям (длину проверяй уже после очистки от пробелов).
--- starter
def clean_char(value, max_length, required=True):
    return value
--- tests
assert clean_char("abc", 5) == "abc", "Нормальное значение"
assert clean_char("  abc  ", 5) == "abc", "Пробелы по краям убираются"
assert clean_char("abcde", 5) == "abcde", "Длина ровно max_length — допустима"
assert clean_char(None, 5, required=False) == "", "Необязательное None даёт пустую строку"
assert clean_char("   ", 5, required=False) == "", "Необязательные пробелы дают пустую строку"
for args in [("abcdef", 5), (None, 5), ("", 5), ("   ", 5), ("  abcdef ", 5)]:
    try:
        clean_char(*args)
    except ValueError:
        pass
    else:
        raise AssertionError(f"Для {args!r} нужен ValueError")
assert clean_char("  abcde  ", 5) == "abcde", "Длина считается после очистки"
--- solution
def clean_char(value, max_length, required=True):
    value = (value or "").strip()
    if not value:
        if required:
            raise ValueError("Поле обязательно")
        return ""
    if len(value) > max_length:
        raise ValueError("Слишком длинное значение")
    return value
--- hint
`(value or "").strip()` превращает `None` в пустую строку и убирает пробелы. Дальше три проверки по порядку.
```

```exercise
# Мини-модель
Напиши класс `Product`. Конструктор принимает `name` (строка, не пустая после `strip`), `price` (число не меньше 0) и `in_stock` (по умолчанию `True`). При нарушении правил выбрасывай `ValueError`. У объекта должен быть `__str__`, возвращающий `"<name>: <price> руб."` и добавляющий `" (нет в наличии)"`, если `in_stock` ложно. Цену форматируй как есть, без округления.
--- starter
class Product:
    pass
--- tests
p = Product("Чай", 120)
assert str(p) == "Чай: 120 руб.", "Базовое строковое представление"
assert str(Product("Кофе", 99.5, in_stock=False)) == "Кофе: 99.5 руб. (нет в наличии)", "Нет в наличии"
assert Product("  Мёд ", 0).name == "Мёд", "Имя очищается от пробелов"
for args in [("", 10), ("   ", 10), ("Чай", -1)]:
    try:
        Product(*args)
    except ValueError:
        pass
    else:
        raise AssertionError(f"Для {args!r} нужен ValueError")
assert Product("A", 5).in_stock is True, "По умолчанию товар в наличии"
--- solution
class Product:
    def __init__(self, name, price, in_stock=True):
        name = name.strip()
        if not name:
            raise ValueError("Пустое имя")
        if price < 0:
            raise ValueError("Отрицательная цена")
        self.name = name
        self.price = price
        self.in_stock = in_stock

    def __str__(self):
        text = f"{self.name}: {self.price} руб."
        if not self.in_stock:
            text += " (нет в наличии)"
        return text
--- hint
Проверки делай в `__init__` до присваивания атрибутов. `__str__` собирает строку и при необходимости добавляет хвост.
```

```order
# Читаемая модель
Собери класс с `__str__` и напечатай объект.
--- lines
class Post:
    def __init__(self, title, author):
        self.title = title
        self.author = author
    def __str__(self):
        return f"{self.title} ({self.author})"
print(Post("Заметка", "Аня"))
--- explain
`__init__` сохраняет данные, `__str__` описывает, как объект превращается в строку, а `print` вызывает его уже после определения класса.
```

```exercise
# Применение миграций
Напиши функцию `pending(migrations, applied)`. `migrations` — список имён миграций в порядке применения, `applied` — множество уже применённых. Верни список непримёненных в том же порядке. Если в `applied` есть имя, которого нет в `migrations`, или применённая миграция идёт после непримёненной (история нарушена), выбрось `ValueError`.
--- starter
def pending(migrations, applied):
    return []
--- tests
m = ["0001", "0002", "0003"]
assert pending(m, set()) == ["0001", "0002", "0003"], "Ничего не применено"
assert pending(m, {"0001"}) == ["0002", "0003"], "Применена первая"
assert pending(m, {"0001", "0002", "0003"}) == [], "Всё применено"
assert pending([], set()) == [], "Нет миграций"
for bad in [{"9999"}, {"0002"}, {"0001", "0003"}]:
    try:
        pending(m, bad)
    except ValueError:
        pass
    else:
        raise AssertionError(f"Для {bad!r} нужен ValueError")
--- solution
def pending(migrations, applied):
    if not applied <= set(migrations):
        raise ValueError("Неизвестная миграция в истории")
    result = []
    for name in migrations:
        if name in applied:
            if result:
                raise ValueError("Применена миграция после непримёненной")
        else:
            result.append(name)
    return result
--- hint
Сначала проверь, что `applied` — подмножество `migrations`. Затем иди по списку: если встретил применённую, когда уже есть непримёненные, — история нарушена.
```

```exercise
# Схема по моделям
Напиши функцию `create_table_sql(table, fields)`, которая строит SQL для `CREATE TABLE`. `fields` — словарь «имя поля → тип Python-стиля»: `"int"`, `"str"`, `"bool"`, `"float"`. Типы SQL: `INTEGER`, `TEXT`, `INTEGER`, `REAL`. Первым столбцом всегда идёт `id INTEGER PRIMARY KEY AUTOINCREMENT`, затем поля в порядке словаря, каждое `NOT NULL`. Столбцы разделяются `", "`. Неизвестный тип — `ValueError`. Формат результата: `CREATE TABLE <table> (<столбцы>)`.
--- starter
def create_table_sql(table, fields):
    return ""
--- tests
sql = create_table_sql("post", {"title": "str", "views": "int"})
assert sql == "CREATE TABLE post (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, views INTEGER NOT NULL)", "Формат SQL"
import sqlite3
con = sqlite3.connect(":memory:")
con.execute(create_table_sql("item", {"name": "str", "price": "float", "ok": "bool"}))
con.execute("INSERT INTO item (name, price, ok) VALUES ('a', 1.5, 1)")
assert con.execute("SELECT COUNT(*) FROM item").fetchone()[0] == 1, "Таблица должна создаваться в sqlite3"
assert create_table_sql("t", {}) == "CREATE TABLE t (id INTEGER PRIMARY KEY AUTOINCREMENT)", "Без полей — только id"
try:
    create_table_sql("t", {"x": "list"})
except ValueError:
    pass
else:
    raise AssertionError("Неизвестный тип должен давать ValueError")
--- solution
def create_table_sql(table, fields):
    types = {"int": "INTEGER", "str": "TEXT", "bool": "INTEGER", "float": "REAL"}
    cols = ["id INTEGER PRIMARY KEY AUTOINCREMENT"]
    for name, kind in fields.items():
        if kind not in types:
            raise ValueError(f"Неизвестный тип {kind}")
        cols.append(f"{name} {types[kind]} NOT NULL")
    return f"CREATE TABLE {table} ({', '.join(cols)})"
--- hint
Заведи словарь соответствия типов, начни список столбцов с `id`, добавь остальные и склей через `", ".join(...)`.
```
