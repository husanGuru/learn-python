---
title: "Django REST Framework"
xp: 35
minutes: 25
---

Обычные представления Django возвращают HTML. Но мобильному приложению или React-фронтенду нужен **JSON**. Можно собирать его руками через `JsonResponse`, но очень быстро придётся повторять одно и то же: превратить объекты в словари, проверить входные данные, вернуть правильные коды, разбить длинный список на страницы, проверить права. **Django REST Framework (DRF)** делает всё это готовыми кирпичиками. Ставится `pip install djangorestframework`, в `INSTALLED_APPS` добавляется `"rest_framework"`. Актуальная ветка — DRF 3.15+ для Django 5.x.

Django и DRF в браузере не запускаются, поэтому их код показан как `static`, а саму идею мы повторяем на чистом Python.

## Сериализатор: объект ↔ JSON

**Сериализатор** делает две вещи: превращает объекты в простые данные для JSON (`to_representation`) и проверяет входящие данные (`validate`, потом сохраняет). Так он выглядит в DRF:

```python static
from rest_framework import serializers
from .models import Book

class BookSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    title = serializers.CharField(max_length=200)
    year = serializers.IntegerField(min_value=1450)

    def validate_title(self, value):
        if not value.strip():
            raise serializers.ValidationError("Название не может быть пустым")
        return value.strip()

    def create(self, validated_data):
        return Book.objects.create(**validated_data)
```

Для моделей есть короткая форма: `ModelSerializer` сам берёт поля и валидаторы из модели.

```python static
class BookModelSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["id", "title", "year", "author"]
        read_only_fields = ["id"]
```

Принцип работы можно воспроизвести за двадцать строк:

```python
class ValidationError(Exception):
    def __init__(self, errors):
        super().__init__(errors)
        self.errors = errors

class BookSerializer:
    def __init__(self, instance=None, data=None):
        self.instance = instance
        self.data_in = data
        self.errors = {}

    def to_representation(self, book):
        return {"id": book["id"], "title": book["title"], "year": book["year"]}

    def validate(self, data):
        errors = {}
        title = str(data.get("title", "")).strip()
        if not title:
            errors["title"] = "Обязательное поле"
        year = data.get("year")
        if not isinstance(year, int) or year < 1450:
            errors["year"] = "Нужен год не раньше 1450"
        if errors:
            raise ValidationError(errors)
        return {"title": title, "year": year}

    def is_valid(self):
        try:
            self.validated_data = self.validate(self.data_in)
            return True
        except ValidationError as e:
            self.errors = e.errors
            return False

    @property
    def data(self):
        return self.to_representation(self.instance)

print(BookSerializer({"id": 1, "title": "Дюна", "year": 1965}).data)

ok = BookSerializer(data={"title": "  Солярис ", "year": 1961})
print(ok.is_valid(), ok.validated_data)

bad = BookSerializer(data={"title": " ", "year": 1000})
print(bad.is_valid(), bad.errors)
```

Это ровно та схема, которой пользуется DRF: `serializer.is_valid()`, затем `serializer.validated_data` или `serializer.errors`.

```predict
raw = {"title": "  Дюна ", "year": 1965, "is_admin": True}
allowed = ("title", "year")
validated = {k: raw[k] for k in allowed}
validated["title"] = validated["title"].strip()
print(validated, "is_admin" in validated)
--- explain
Сериализатор пропускает в `validated_data` только объявленные поля и очищает значения. Лишний ключ `is_admin` из запроса отбрасывается, поэтому работать надо с `validated_data`, а не с сырым `request.data`.
```

```tip
Пользователь прислал данные, значит, им нельзя доверять. Всегда прогоняй их через `is_valid()` и работай только с `validated_data`, а не с сырым `request.data`.
```

## APIView и @api_view

Представление DRF принимает запрос, вызывает сериализатор и возвращает `Response`. Оно само выбирает формат (JSON), разбирает тело запроса в `request.data` и понимает коды HTTP:

```python static
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

class BookList(APIView):
    def get(self, request):
        books = Book.objects.all()
        return Response(BookSerializer(books, many=True).data)

    def post(self, request):
        serializer = BookSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)   # при ошибке сам ответит 400
        book = serializer.save()
        return Response(BookSerializer(book).data, status=status.HTTP_201_CREATED)
```

Тест-клиент и «вьюха» без фреймворка — это просто функция, принимающая запрос и возвращающая ответ. Смоделируем с кодами из REST-урока:

```python
BOOKS = {1: {"id": 1, "title": "Дюна", "year": 1965}}

def validate(data):
    errors = {}
    if not str(data.get("title", "")).strip():
        errors["title"] = "Обязательное поле"
    if not isinstance(data.get("year"), int):
        errors["year"] = "Нужно целое число"
    return errors

def book_list(request):
    if request["method"] == "GET":
        return {"status": 200, "data": list(BOOKS.values())}
    if request["method"] == "POST":
        errors = validate(request["data"])
        if errors:
            return {"status": 400, "data": errors}
        new_id = max(BOOKS, default=0) + 1
        BOOKS[new_id] = {"id": new_id, **request["data"]}
        return {"status": 201, "data": BOOKS[new_id]}
    return {"status": 405, "data": {"detail": "Метод не разрешён"}}

print(book_list({"method": "POST", "data": {"title": "Солярис", "year": 1961}}))
print(book_list({"method": "POST", "data": {"title": ""}}))
print(book_list({"method": "DELETE"}))
print(len(book_list({"method": "GET"})["data"]))
```

## ViewSet и Router

Пара «список + создание» и пара «деталь + изменение + удаление» встречаются в каждой модели. Поэтому DRF предлагает `ModelViewSet`: один класс даёт все пять операций, а **роутер** сам придумывает URL-адреса.

```python static
from rest_framework import viewsets
from rest_framework.routers import DefaultRouter

class BookViewSet(viewsets.ModelViewSet):
    queryset = Book.objects.all()
    serializer_class = BookModelSerializer

router = DefaultRouter()
router.register("books", BookViewSet)

urlpatterns = router.urls
# GET/POST /books/  ·  GET/PUT/PATCH/DELETE /books/<pk>/
```

Роутер по сути — генератор таблицы «метод + путь → действие». Принцип можно показать на словаре:

```python
def make_routes(prefix):
    return {
        ("GET", f"/{prefix}/"): "list",
        ("POST", f"/{prefix}/"): "create",
        ("GET", f"/{prefix}/<pk>/"): "retrieve",
        ("PUT", f"/{prefix}/<pk>/"): "update",
        ("PATCH", f"/{prefix}/<pk>/"): "partial_update",
        ("DELETE", f"/{prefix}/<pk>/"): "destroy",
    }

routes = make_routes("books")
for (method, path), action in routes.items():
    print(f"{method:6} {path:15} -> {action}")
```

```flow
Клиент | отправляет `POST /books/` с JSON и заголовком авторизации
Router | выбирает `BookViewSet` и действие `create`
Аутентификация и права | `permission_classes` решают: `401`, `403` или пропустить
Сериализатор | `is_valid()` проверяет `request.data`, при ошибке ответ `400`
ORM | `serializer.save()` создаёт запись в базе
Response | JSON с созданным объектом и статусом `201`
```

```info
ViewSet удобен для типового CRUD. Когда логика нестандартна, берут `APIView` или `@api_view`, а для «почти CRUD» — готовые `generics.ListCreateAPIView` и `RetrieveUpdateDestroyAPIView`. Это золотая середина.
```

## Пагинация

Отдавать сразу 100 000 записей нельзя. Пагинация режет список на страницы, а в ответе дополнительно указывает `count`, `next` и `previous`:

```python static
# settings.py
REST_FRAMEWORK = {
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
}
# GET /books/?page=2  ->  {"count": 95, "next": "...?page=3", "previous": "...", "results": [...]}
```

Логика проста: срез списка плюс немного арифметики.

```python
import math

def paginate(items, page=1, page_size=3):
    total_pages = max(1, math.ceil(len(items) / page_size))
    page = min(max(page, 1), total_pages)
    start = (page - 1) * page_size
    return {
        "count": len(items),
        "page": page,
        "has_next": page < total_pages,
        "results": items[start:start + page_size],
    }

data = list(range(1, 9))
print(paginate(data, 1))
print(paginate(data, 3))
```

## Права доступа (permissions)

Класс разрешений решает, пускать ли запрос к представлению. Встроенные: `AllowAny`, `IsAuthenticated`, `IsAdminUser`, `IsAuthenticatedOrReadOnly`. Свои пишутся методом `has_permission` (на весь запрос) и `has_object_permission` (на конкретный объект):

```python static
from rest_framework import permissions

class IsOwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:   # GET, HEAD, OPTIONS
            return True
        return obj.owner == request.user

class BookViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
```

```python
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}

def is_owner_or_read_only(method, user, obj):
    if method in SAFE_METHODS:
        return True
    return obj["owner"] == user

note = {"id": 1, "owner": "anna"}
print(is_owner_or_read_only("GET", "boris", note))
print(is_owner_or_read_only("DELETE", "boris", note))
print(is_owner_or_read_only("DELETE", "anna", note))
```

```warn
По умолчанию DRF разрешает всё (`AllowAny`). Выставь в `REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"]` что-то строгое, например `IsAuthenticated`, и открывай отдельные эндпоинты явно.
```

```quiz
? Что делает `serializer.is_valid(raise_exception=True)` при неверных данных?
- Возвращает `False`, и код продолжает работу
+ Бросает исключение, и DRF отвечает клиенту кодом 400 с описанием ошибок
- Молча исправляет данные
> DRF превращает `ValidationError` в ответ `400 Bad Request` с телом, где перечислены ошибки по полям.
```

```quiz
? Что даёт регистрация `ModelViewSet` в `router.register("books", ...)`?
- Только список книг
- Только страницы админки
+ Набор адресов `/books/` и `/books/<pk>/` для всех CRUD-операций
> Роутер строит маршруты автоматически для действий list, create, retrieve, update, partial_update и destroy.
```

```quiz
? Какие методы HTTP входят в `SAFE_METHODS`?
+ `GET`, `HEAD`, `OPTIONS`
- `GET`, `POST`
- `GET`, `PUT`, `DELETE`
> Безопасные методы ничего не изменяют на сервере. Поэтому `IsAuthenticatedOrReadOnly` разрешает их всем.
```

```exercise
# Сериализатор карточки товара
Напиши класс `ProductSerializer` с методами `to_representation(obj)` и `validate(data)`. `to_representation` принимает словарь товара и возвращает словарь только с ключами `id`, `name`, `price` (остальные ключи отбрасываются). `validate(data)` проверяет данные: `name` — непустая строка (после `strip()`), `price` — число (`int` или `float`, но не `bool`) не меньше 0. При ошибках бросает `ValueError` с текстом, содержащим имя неверного поля (`name` или `price`); при успехе возвращает словарь `{"name": очищенное_имя, "price": цена}`.
--- starter
class ProductSerializer:
    def to_representation(self, obj):
        return {}

    def validate(self, data):
        return data
--- tests
s = ProductSerializer()
obj = {"id": 7, "name": "Чай", "price": 150, "secret_cost": 40}
assert s.to_representation(obj) == {"id": 7, "name": "Чай", "price": 150}, "В ответ идут только id, name, price"
assert "secret_cost" not in s.to_representation(obj), "Лишние поля не раскрываются"
assert s.validate({"name": "  Кофе ", "price": 99.5}) == {"name": "Кофе", "price": 99.5}, "Имя очищается от пробелов"
assert s.validate({"name": "Хлеб", "price": 0}) == {"name": "Хлеб", "price": 0}, "Цена 0 допустима"
def err(data):
    try:
        s.validate(data)
    except ValueError as e:
        return str(e)
    return None
assert "name" in (err({"name": "   ", "price": 10}) or ""), "Пустое имя → ошибка про name"
assert "name" in (err({"price": 10}) or ""), "Нет имени → ошибка про name"
assert "price" in (err({"name": "X", "price": -1}) or ""), "Отрицательная цена → ошибка про price"
assert "price" in (err({"name": "X", "price": "10"}) or ""), "Цена-строка → ошибка про price"
assert "price" in (err({"name": "X", "price": True}) or ""), "bool не считается числом"
assert "price" in (err({"name": "X"}) or ""), "Нет цены → ошибка про price"
--- solution
class ProductSerializer:
    def to_representation(self, obj):
        return {"id": obj["id"], "name": obj["name"], "price": obj["price"]}

    def validate(self, data):
        name = data.get("name")
        if not isinstance(name, str) or not name.strip():
            raise ValueError("name: обязательное поле")
        price = data.get("price")
        if isinstance(price, bool) or not isinstance(price, (int, float)) or price < 0:
            raise ValueError("price: нужно число не меньше 0")
        return {"name": name.strip(), "price": price}
--- hint
Проверяй по очереди: сначала `name` (`isinstance(name, str)` и `name.strip()`), затем `price`. Не забудь, что `True` — это тоже `int`, поэтому исключи `bool` отдельно.
```

```exercise
# Пагинация
Напиши функцию `paginate(items, page, page_size)`, которая возвращает словарь `{"count": всего_элементов, "page": номер_страницы, "total_pages": число_страниц, "next": следующая_страница_или_None, "previous": предыдущая_или_None, "results": элементы_страницы}`. Страницы нумеруются с 1. Номер страницы, выходящий за границы, приводится к ближайшей допустимой. Для пустого списка `total_pages` равно 1, а `results` пустой список. Если `page_size` меньше 1, бросай `ValueError`.
--- starter
def paginate(items, page, page_size):
    return {}
--- tests
data = list(range(1, 11))
r = paginate(data, 1, 4)
assert r == {"count": 10, "page": 1, "total_pages": 3, "next": 2, "previous": None, "results": [1, 2, 3, 4]}, "Первая страница из трёх"
r = paginate(data, 2, 4)
assert r["results"] == [5, 6, 7, 8] and r["next"] == 3 and r["previous"] == 1, "Вторая страница"
r = paginate(data, 3, 4)
assert r["results"] == [9, 10] and r["next"] is None and r["previous"] == 2, "Последняя страница неполная"
assert paginate(data, 99, 4)["page"] == 3, "Слишком большая страница → последняя"
assert paginate(data, 0, 4)["page"] == 1, "Страница 0 → первая"
assert paginate(data, -5, 4)["results"] == [1, 2, 3, 4], "Отрицательная страница → первая"
e = paginate([], 1, 5)
assert e == {"count": 0, "page": 1, "total_pages": 1, "next": None, "previous": None, "results": []}, "Пустой список"
assert paginate(list("abc"), 1, 3)["total_pages"] == 1, "Ровно одна страница"
assert paginate(list("abcdef"), 2, 3)["next"] is None, "Шесть элементов по три — две страницы"
raised = False
try:
    paginate(data, 1, 0)
except ValueError:
    raised = True
assert raised, "page_size=0 → ValueError"
--- solution
def paginate(items, page, page_size):
    if page_size < 1:
        raise ValueError("page_size должен быть не меньше 1")
    total_pages = max(1, -(-len(items) // page_size))
    page = min(max(page, 1), total_pages)
    start = (page - 1) * page_size
    return {
        "count": len(items),
        "page": page,
        "total_pages": total_pages,
        "next": page + 1 if page < total_pages else None,
        "previous": page - 1 if page > 1 else None,
        "results": items[start:start + page_size],
    }
--- hint
Число страниц — это деление с округлением вверх: `-(-n // size)` или `math.ceil`. Номер страницы ограничь через `min(max(page, 1), total_pages)`, потом срез `items[start:start + page_size]`.
```

```exercise
# Мини-роутер ViewSet
Напиши класс `BookViewSet` с методами `list(request)`, `create(request)`, `retrieve(request, pk)`, `destroy(request, pk)`. Хранилище — словарь `self.items` (создаётся в `__init__`). Запрос — словарь с ключом `"data"`. Ответы — словари `{"status": код, "data": ...}`. `list` → 200 и список элементов. `create` → 201 и созданный элемент `{"id": новый_id, "title": ...}`, id растут с 1; если в `data` нет непустого `title`, ответ `{"status": 400, "data": {"title": "Обязательное поле"}}`. `retrieve` → 200 и элемент или 404 `{"detail": "Не найдено"}`. `destroy` → 204 с `data` равным `None` или 404.
--- starter
class BookViewSet:
    pass
--- tests
v = BookViewSet()
assert v.list({}) == {"status": 200, "data": []}, "Пустой список → 200 и []"
r = v.create({"data": {"title": "Дюна"}})
assert r == {"status": 201, "data": {"id": 1, "title": "Дюна"}}, "Первое создание → id 1"
r = v.create({"data": {"title": "Солярис"}})
assert r["data"]["id"] == 2, "id растут"
assert v.create({"data": {"title": "  "}}) == {"status": 400, "data": {"title": "Обязательное поле"}}, "Пустой title → 400"
assert v.create({"data": {}})["status"] == 400, "Нет title → 400"
assert len(v.list({})["data"]) == 2, "Невалидные не сохраняются"
assert v.retrieve({}, 2) == {"status": 200, "data": {"id": 2, "title": "Солярис"}}, "retrieve находит элемент"
assert v.retrieve({}, 99) == {"status": 404, "data": {"detail": "Не найдено"}}, "Нет такого → 404"
assert v.destroy({}, 1) == {"status": 204, "data": None}, "Удаление → 204"
assert v.retrieve({}, 1)["status"] == 404, "После удаления элемента нет"
assert v.destroy({}, 1)["status"] == 404, "Повторное удаление → 404"
assert v.create({"data": {"title": "Новая"}})["data"]["id"] == 3, "id не переиспользуются"
w = BookViewSet()
assert w.list({})["data"] == [], "Экземпляры независимы"
--- solution
class BookViewSet:
    def __init__(self):
        self.items = {}
        self.next_id = 1

    def list(self, request):
        return {"status": 200, "data": list(self.items.values())}

    def create(self, request):
        title = str(request.get("data", {}).get("title", "")).strip()
        if not title:
            return {"status": 400, "data": {"title": "Обязательное поле"}}
        item = {"id": self.next_id, "title": title}
        self.items[self.next_id] = item
        self.next_id += 1
        return {"status": 201, "data": item}

    def retrieve(self, request, pk):
        if pk not in self.items:
            return {"status": 404, "data": {"detail": "Не найдено"}}
        return {"status": 200, "data": self.items[pk]}

    def destroy(self, request, pk):
        if pk not in self.items:
            return {"status": 404, "data": {"detail": "Не найдено"}}
        del self.items[pk]
        return {"status": 204, "data": None}
--- hint
Заведи в `__init__` словарь `self.items` и счётчик `self.next_id`. Счётчик увеличивай только при успешном создании, тогда удалённые id не повторятся.
```

```exercise bug
# Баг: чужие заметки в списке
В API заметок каждый пользователь должен видеть только свои заметки. `list_notes(notes, user)` возвращает заметки пользователя, а `get_note(notes, user, pk)` — одну заметку в виде `{"status": 200, "data": заметка}`. Если заметки нет или она принадлежит другому, нужно ответить `{"status": 404, "data": None}` (чужую заметку не выдают и не признают, что она есть). Сейчас функции отдают всё подряд. Исправь.
--- starter
def list_notes(notes, user):
    return list(notes)

def get_note(notes, user, pk):
    for note in notes:
        if note["id"] == pk:
            return {"status": 200, "data": note}
    return {"status": 404, "data": None}
--- tests
notes = [
    {"id": 1, "owner": "anna", "text": "a1"},
    {"id": 2, "owner": "boris", "text": "b1"},
    {"id": 3, "owner": "anna", "text": "a2"},
]
assert [n["id"] for n in list_notes(notes, "anna")] == [1, 3], "Анна видит свои заметки"
assert [n["id"] for n in list_notes(notes, "boris")] == [2], "Борис видит только свою"
assert list_notes(notes, "vera") == [], "У Веры заметок нет"
assert get_note(notes, "anna", 1) == {"status": 200, "data": notes[0]}, "Своя заметка доступна"
assert get_note(notes, "anna", 2) == {"status": 404, "data": None}, "Чужая заметка: 404"
assert get_note(notes, "boris", 1)["status"] == 404, "Борис не видит заметку Анны"
assert get_note(notes, "anna", 99) == {"status": 404, "data": None}, "Несуществующая: 404"
assert len(notes) == 3, "Исходный список не меняется"
--- solution
def list_notes(notes, user):
    return [n for n in notes if n["owner"] == user]

def get_note(notes, user, pk):
    for note in notes:
        if note["id"] == pk and note["owner"] == user:
            return {"status": 200, "data": note}
    return {"status": 404, "data": None}
--- hint
Фильтруй по владельцу в обеих функциях. В `get_note` условие найти заметку должно включать и `id`, и `owner`.
```

```exercise
# Права: владелец или чтение
Напиши функцию `check_access(request, obj)`. `request` — словарь `{"method": "GET", "user": "anna"}`, где `user` может быть `None` (аноним). `obj` — словарь `{"owner": "anna"}`. Верни `(True, 200)` если доступ разрешён, иначе `(False, код)`. Правила: безопасные методы (`GET`, `HEAD`, `OPTIONS`) разрешены всем, даже анонимам; небезопасные методы от анонима дают `(False, 401)`; от вошедшего не-владельца — `(False, 403)`; от владельца — `(True, 200)`. Название метода может быть записано в любом регистре.
--- starter
def check_access(request, obj):
    return (True, 200)
--- tests
note = {"owner": "anna"}
assert check_access({"method": "GET", "user": None}, note) == (True, 200), "Аноним может читать"
assert check_access({"method": "head", "user": "boris"}, note) == (True, 200), "Регистр метода не важен"
assert check_access({"method": "OPTIONS", "user": None}, note) == (True, 200), "OPTIONS безопасен"
assert check_access({"method": "POST", "user": None}, note) == (False, 401), "Аноним не может писать → 401"
assert check_access({"method": "DELETE", "user": "boris"}, note) == (False, 403), "Чужой не может удалять → 403"
assert check_access({"method": "patch", "user": "boris"}, note) == (False, 403), "PATCH от чужого → 403"
assert check_access({"method": "PUT", "user": "anna"}, note) == (True, 200), "Владелец может менять"
assert check_access({"method": "DELETE", "user": "bob"}, {"owner": "bob"}) == (True, 200), "Для другого владельца — своя проверка"
assert check_access({"method": "DELETE", "user": ""}, note) == (False, 401), "Пустой пользователь — аноним"
--- solution
def check_access(request, obj):
    method = request["method"].upper()
    user = request.get("user")
    if method in ("GET", "HEAD", "OPTIONS"):
        return (True, 200)
    if not user:
        return (False, 401)
    if user != obj["owner"]:
        return (False, 403)
    return (True, 200)
--- hint
Сначала приведи метод к верхнему регистру и проверь безопасные методы. Затем отдели аноним (401) от вошедшего чужого пользователя (403).
```
