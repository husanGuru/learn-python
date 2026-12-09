---
title: "Админка"
xp: 25
minutes: 15
---

Почти у любого сайта есть «закулисье»: где-то редакторы добавляют статьи, менеджеры правят цены, поддержка ищет заказы. Писать такой интерфейс с нуля долго. Django даёт его бесплатно: **админка** сама строится по твоим моделям и умеет списки, поиск, фильтры, формы создания и редактирования, удаление.

## Включение и суперпользователь

Админка включена в новом проекте по умолчанию (`django.contrib.admin` в `INSTALLED_APPS` и маршрут `admin/` в `urls.py`). Осталось применить миграции и создать первого пользователя с полными правами:

```bash
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Команда `createsuperuser` спросит имя, email и пароль. После этого открой `http://127.0.0.1:8000/admin/` и войди. Пока админка пустая: моделей приложения в ней ещё нет, их нужно **зарегистрировать**.

## Регистрация модели

Всё делается в файле `admin.py` приложения:

```python static
# shop/admin.py
from django.contrib import admin
from .models import Book

@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    pass
```

Декоратор `@admin.register(Book)` говорит: «покажи модель `Book` в админке, настройки лежат в этом классе». Такая запись эквивалентна `admin.site.register(Book, BookAdmin)`.

Что происходит внутри? У админки есть реестр «модель → класс настроек». Смоделируем его через декоратор:

```python
registry = {}

def register(model_name):
    def decorator(admin_class):
        registry[model_name] = admin_class()
        return admin_class
    return decorator

class ModelAdmin:
    list_display = ("__str__",)

@register("Book")
class BookAdmin(ModelAdmin):
    list_display = ("title", "year")

@register("Author")
class AuthorAdmin(ModelAdmin):
    pass

for name, adm in registry.items():
    print(name, "->", type(adm).__name__, adm.list_display)
```

## Настройка списка: ModelAdmin

Без настроек список показывает только `str(объект)`. Несколько атрибутов превращают его в рабочий инструмент:

```python static
@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "year", "price", "in_stock")
    list_filter = ("in_stock", "year", "author")
    search_fields = ("title", "author__name")
    ordering = ("-year",)
    list_per_page = 25
    list_editable = ("price", "in_stock")
```

- `list_display` — колонки таблицы; можно указать и метод класса админки;
- `list_filter` — боковая панель фильтров по полям;
- `search_fields` — по каким полям работает строка поиска (`author__name` ходит по связи, как в ORM);
- `ordering` — порядок по умолчанию;
- `list_editable` — поля, которые правятся прямо в списке.

## Как это работает: поиск и фильтры

Давай смоделируем список с поиском и фильтрами на обычных словарях:

```python
books = [
    {"title": "Дюна", "year": 1965, "in_stock": True},
    {"title": "Эмма", "year": 1815, "in_stock": False},
    {"title": "Дюна: Мессия", "year": 1969, "in_stock": True},
    {"title": "Мастер и Маргарита", "year": 1967, "in_stock": True},
]

def search(rows, query, fields):
    q = query.lower()
    return [r for r in rows if any(q in str(r[f]).lower() for f in fields)]

def filter_by(rows, **conditions):
    return [r for r in rows if all(r[k] == v for k, v in conditions.items())]

print([b["title"] for b in search(books, "дюна", ["title"])])
print([b["title"] for b in filter_by(books, in_stock=True)])
```

Администратор вводит текст в строку поиска, Django превращает его в условие `icontains` по каждому из `search_fields`, объединяет через ИЛИ и строит один SQL-запрос. Фильтры из боковой панели добавляют условия через И.

## Свои колонки и действия

Колонкой может быть метод. Он получает объект и возвращает текст:

```python static
@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ("title", "price_with_vat", "stock_status")
    actions = ["mark_in_stock"]

    @admin.display(description="Цена с НДС")
    def price_with_vat(self, obj):
        return round(obj.price * 1.2, 2)

    @admin.display(boolean=True, description="В наличии")
    def stock_status(self, obj):
        return obj.quantity > 0

    @admin.action(description="Отметить как «в наличии»")
    def mark_in_stock(self, request, queryset):
        updated = queryset.update(in_stock=True)
        self.message_user(request, f"Обновлено записей: {updated}")
```

Действие (`actions`) выполняется над отмеченными в списке строками: удобно для массовых операций вроде «опубликовать выбранное».

```python
class Book:
    def __init__(self, title, price, quantity):
        self.title = title
        self.price = price
        self.quantity = quantity

class BookAdmin:
    list_display = ("title", "price_with_vat", "in_stock")

    def price_with_vat(self, obj):
        return round(obj.price * 1.2, 2)

    def in_stock(self, obj):
        return obj.quantity > 0

    def row(self, obj):
        values = []
        for col in self.list_display:
            if hasattr(self, col):
                values.append(getattr(self, col)(obj))
            else:
                values.append(getattr(obj, col))
        return values

adm = BookAdmin()
for b in [Book("Дюна", 500, 3), Book("Эмма", 300, 0)]:
    print(adm.row(b))
```

```predict
class A:
    list_display = ("title", "year")
    def title(self, obj):
        return obj["title"].upper()

adm, obj = A(), {"title": "дюна", "year": 1965}
print([getattr(adm, c)(obj) if hasattr(adm, c) else obj[c] for c in adm.list_display])
--- explain
Для `title` у класса есть одноимённый метод, он и вызывается: получается `ДЮНА`. У `year` метода нет, поэтому значение берётся из объекта. Так админка выбирает между методом `ModelAdmin` и полем модели.
```

Правило то же, что у настоящей админки: имя из `list_display` ищется сначала как метод `ModelAdmin`, затем как поле модели.

## Связанные объекты: inline

Заказ и его позиции удобнее править на одной странице. Для этого есть **inline**:

```python static
class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 1

@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "created_at", "total")
    list_filter = ("created_at",)
    inlines = [OrderItemInline]
```

```tip
Хорошенько заполни метод `__str__` у моделей: админка использует его для заголовков и выпадающих списков. Без него вместо «Дюна» ты увидишь «Book object (1)».
```

```warn
Админка предназначена для доверенных сотрудников, а не для клиентов. Не давай всем подряд флаг `is_staff`, а чужим людям выдавай отдельные права на нужные модели, а не суперпользователя. И не оставляй адрес `/admin/` с паролем `admin`.
```

```quiz
? Что делает команда `python manage.py createsuperuser`?
- Создаёт новое приложение
+ Создаёт пользователя с полным доступом к админке
- Регистрирует модели в админке
> Модели регистрируются в `admin.py`. А суперпользователь нужен, чтобы вообще войти в админку.
```

```quiz
? Что произойдёт, если не зарегистрировать модель в `admin.py`?
- Админка выдаст ошибку при запуске
- Модель будет доступна только для чтения
+ Модели просто не будет в админке: Django показывает только зарегистрированные
> Регистрация явная: админка не угадывает, что ты хочешь править через неё.
```

```quiz
? Для чего нужен `search_fields = ("title", "author__name")`?
- Для сортировки по этим полям
- Для боковой панели фильтров
+ Для строки поиска: она ищет текст в этих полях, включая связанные через `__`
> Фильтры настраиваются через `list_filter`, а поиск — через `search_fields`.
```

```exercise
# Реестр моделей
Напиши декоратор `register(registry, name)`, который кладёт класс в словарь `registry` под ключом `name` и возвращает сам класс без изменений. Так, после `@register(reg, "Book")` над классом `BookAdmin` выражение `reg["Book"] is BookAdmin` должно быть истинным.
--- starter
def register(registry, name):
    def decorator(cls):
        return cls
    return decorator
--- tests
reg = {}

@register(reg, "Book")
class BookAdmin:
    pass

@register(reg, "Author")
class AuthorAdmin:
    x = 5

assert reg["Book"] is BookAdmin, "В реестре под ключом Book лежит BookAdmin"
assert reg["Author"] is AuthorAdmin, "AuthorAdmin зарегистрирован"
assert AuthorAdmin.x == 5, "Декоратор возвращает исходный класс"
assert set(reg) == {"Book", "Author"}, "В реестре ровно два ключа"
other = {}
@register(other, "Z")
class Z:
    pass
assert "Z" not in reg and "Z" in other, "Каждый реестр независим"
--- solution
def register(registry, name):
    def decorator(cls):
        registry[name] = cls
        return cls
    return decorator
--- hint
Внешняя функция принимает настройки, внутренняя `decorator(cls)` делает запись `registry[name] = cls` и возвращает `cls`.
```

```exercise
# Поиск по списку
Напиши функцию `admin_search(rows, query, search_fields)`. `rows` — список словарей, `search_fields` — имена полей. Верни строки, у которых хотя бы в одном из полей есть подстрока `query` без учёта регистра (значения приводи к `str`). Пустой `query` (после обрезания пробелов) возвращает все строки. Порядок сохраняется.
--- starter
def admin_search(rows, query, search_fields):
    return []
--- tests
rows = [
    {"title": "Дюна", "author": "Герберт", "year": 1965},
    {"title": "Эмма", "author": "Остин", "year": 1815},
    {"title": "Дюна: Мессия", "author": "Герберт", "year": 1969},
]
assert [r["title"] for r in admin_search(rows, "дюна", ["title"])] == ["Дюна", "Дюна: Мессия"], "Поиск без учёта регистра"
assert [r["title"] for r in admin_search(rows, "остин", ["title", "author"])] == ["Эмма"], "Поиск по нескольким полям"
assert [r["title"] for r in admin_search(rows, "1965", ["year"])] == ["Дюна"], "Числа приводятся к строке"
assert admin_search(rows, "zzz", ["title"]) == [], "Ничего не найдено"
assert admin_search(rows, "   ", ["title"]) == rows, "Пустой запрос возвращает всё"
assert admin_search(rows, "герберт", ["title"]) == [], "Ищем только в указанных полях"
assert admin_search([], "x", ["title"]) == [], "Пустой список"
--- solution
def admin_search(rows, query, search_fields):
    q = query.strip().lower()
    if not q:
        return list(rows)
    return [r for r in rows if any(q in str(r[f]).lower() for f in search_fields)]
--- hint
Ранний `return` для пустого запроса, а дальше списковое включение с `any(...)` по полям.
```

```exercise
# Фильтры и колонки
Напиши функцию `build_list(rows, list_display, filters)`. `filters` — словарь `{поле: значение}`; оставь только строки, где все поля равны нужным значениям (пустой словарь ничего не отфильтровывает). Затем для каждой оставшейся строки верни список значений колонок из `list_display` в этом порядке. Результат — список списков. Если в строке нет колонки, подставь `"—"`.
--- starter
def build_list(rows, list_display, filters):
    return []
--- tests
rows = [
    {"title": "Дюна", "year": 1965, "in_stock": True},
    {"title": "Эмма", "year": 1815, "in_stock": False},
    {"title": "Мастер", "year": 1967},
]
assert build_list(rows, ["title", "year"], {}) == [["Дюна", 1965], ["Эмма", 1815], ["Мастер", 1967]], "Без фильтров — все строки"
assert build_list(rows, ["title"], {"in_stock": True}) == [["Дюна"]], "Фильтр по in_stock=True"
assert build_list(rows, ["year", "title"], {"in_stock": False}) == [[1815, "Эмма"]], "Порядок колонок как в list_display"
assert build_list(rows, ["title", "in_stock"], {"year": 1967}) == [["Мастер", "—"]], "Нет колонки — тире"
assert build_list(rows, ["title"], {"year": 1965, "in_stock": False}) == [], "Несколько фильтров работают как И"
assert build_list([], ["title"], {}) == [], "Пустой вход"
--- solution
def build_list(rows, list_display, filters):
    result = []
    for row in rows:
        if all(row.get(k) == v for k, v in filters.items()):
            result.append([row.get(col, "—") for col in list_display])
    return result
--- hint
Условие фильтра: `all(row.get(k) == v for k, v in filters.items())`. Для пустого словаря `all` даёт `True`. Колонки бери через `row.get(col, "—")`.
```

```exercise bug
# Баг: действие без проверки прав
Действие `publish_selected(user, posts, ids)` помечает выбранные посты как опубликованные (`published = True`) и возвращает их число. Выполнять его может только суперпользователь (`is_superuser`) или сотрудник (`is_staff`), у которого в списке `perms` есть `"publish"`. Остальным нужно выбрасывать `PermissionError`, не меняя данные. Сейчас проверки нет, и действие доступно любому. Добавь её.
--- starter
def publish_selected(user, posts, ids):
    count = 0
    for post in posts:
        if post["id"] in ids:
            post["published"] = True
            count += 1
    return count
--- tests
def make():
    return [{"id": 1, "published": False}, {"id": 2, "published": False}, {"id": 3, "published": False}]

admin = {"is_superuser": True, "is_staff": True, "perms": []}
editor = {"is_superuser": False, "is_staff": True, "perms": ["publish"]}
intern = {"is_superuser": False, "is_staff": True, "perms": ["view"]}
guest = {"is_superuser": False, "is_staff": False, "perms": ["publish"]}

posts = make()
assert publish_selected(admin, posts, {1, 3}) == 2, "Суперпользователь публикует два поста"
assert [p["published"] for p in posts] == [True, False, True], "Опубликованы только выбранные"
posts = make()
assert publish_selected(editor, posts, {2}) == 1, "Редактор с правом publish может публиковать"
for user, who in [(intern, "стажёр без права"), (guest, "не сотрудник, даже с правом")]:
    posts = make()
    try:
        publish_selected(user, posts, {1, 2})
        assert False, f"Для пользователя ({who}) нужен PermissionError"
    except PermissionError:
        pass
    assert not any(p["published"] for p in posts), "При отказе данные не должны меняться"
posts = make()
assert publish_selected(editor, posts, set()) == 0, "Пустой выбор: ноль постов"
--- solution
def publish_selected(user, posts, ids):
    allowed = user["is_superuser"] or (user["is_staff"] and "publish" in user["perms"])
    if not allowed:
        raise PermissionError("Нет прав на публикацию")
    count = 0
    for post in posts:
        if post["id"] in ids:
            post["published"] = True
            count += 1
    return count
--- hint
Проверку прав делай в самом начале, до цикла. Условие: суперпользователь ИЛИ (сотрудник И есть право `publish`).
```

```exercise
# Мини-админка
Напиши класс `MiniAdmin`. Метод `register(name, list_display=(), search_fields=())` запоминает настройки модели. Метод `add(name, row)` добавляет словарь в хранилище модели. Метод `changelist(name, search="")` возвращает список строк (списков значений по `list_display`) с учётом поиска по `search_fields` без учёта регистра. Если модель не зарегистрирована, любой из методов `add` и `changelist` выбрасывает `KeyError`. Повторная регистрация того же имени выбрасывает `ValueError`.
--- starter
class MiniAdmin:
    def register(self, name, list_display=(), search_fields=()):
        pass

    def add(self, name, row):
        pass

    def changelist(self, name, search=""):
        return []
--- tests
admin = MiniAdmin()
admin.register("Book", list_display=("title", "year"), search_fields=("title", "author"))
admin.register("Tag", list_display=("name",))
admin.add("Book", {"title": "Дюна", "author": "Герберт", "year": 1965})
admin.add("Book", {"title": "Эмма", "author": "Остин", "year": 1815})
admin.add("Tag", {"name": "sci-fi"})
assert admin.changelist("Book") == [["Дюна", 1965], ["Эмма", 1815]], "Все записи в порядке добавления"
assert admin.changelist("Book", "герберт") == [["Дюна", 1965]], "Поиск по author (поле не в list_display)"
assert admin.changelist("Book", "ЭММА") == [["Эмма", 1815]], "Регистр не важен"
assert admin.changelist("Book", "нет такого") == [], "Ничего не найдено"
assert admin.changelist("Tag") == [["sci-fi"]], "Модели не смешиваются"
assert admin.changelist("Tag", "x") == [], "Для Tag нет search_fields, поиск ничего не находит"
for call in (lambda: admin.add("Nope", {}), lambda: admin.changelist("Nope")):
    try:
        call()
        assert False, "Незарегистрированная модель должна давать KeyError"
    except KeyError:
        pass
try:
    admin.register("Book")
    assert False, "Повторная регистрация должна давать ValueError"
except ValueError:
    pass
admin2 = MiniAdmin()
assert admin2.register("Book") is None
try:
    admin2.changelist("Tag")
    assert False, "У второго экземпляра свой реестр"
except KeyError:
    pass
--- solution
class MiniAdmin:
    def __init__(self):
        self._models = {}
        self._rows = {}

    def register(self, name, list_display=(), search_fields=()):
        if name in self._models:
            raise ValueError(f"{name} уже зарегистрирована")
        self._models[name] = (tuple(list_display), tuple(search_fields))
        self._rows[name] = []

    def add(self, name, row):
        self._rows[name].append(row)

    def changelist(self, name, search=""):
        display, fields = self._models[name]
        q = search.strip().lower()
        result = []
        for row in self._rows[name]:
            if q and not any(q in str(row.get(f, "")).lower() for f in fields):
                continue
            result.append([row.get(col) for col in display])
        return result
--- hint
Храни два словаря: настройки (`list_display`, `search_fields`) и строки по имени модели. Обращение по несуществующему ключу само выбросит `KeyError`. Пустой поисковый запрос не фильтрует ничего.
```
