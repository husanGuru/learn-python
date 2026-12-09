---
title: "Представления и маршруты"
xp: 30
minutes: 18
---

Пользователь открывает адрес `/books/7/`. Django должен ответить на два вопроса: **какой код** обработает этот адрес и **что** он вернёт. На первый отвечает **маршрутизатор** (`urls.py`), на второй — **представление** (view, `views.py`).

Представление — обычная функция: получает `request` (что пришло от клиента), возвращает `response` (что отправить обратно). Знакомая идея из HTTP-урока, только оформленная.

## Первое представление и маршрут

Так это выглядит в настоящем Django (в браузере он не работает, поэтому код только для чтения):

```python static
# shop/views.py
from django.http import HttpResponse

def hello(request):
    return HttpResponse("Привет из Django!")

# shop/urls.py
from django.urls import path
from . import views

urlpatterns = [
    path("hello/", views.hello, name="hello"),
]
```

`path("hello/", ...)` связывает адрес с функцией, а `name` — это внутреннее имя маршрута, по которому его можно найти, не помня сам адрес.

```flow
Браузер | отправляет `GET /shop/7/`
config/urls.py | видит префикс `shop/` и передаёт остаток `7/` через `include`
shop/urls.py | сопоставляет `<int:pk>/` и выбирает `book_detail`
views.py | `book_detail(request, pk=7)` ищет книгу, при неудаче даёт 404
Шаблон | `render` превращает контекст в HTML
Ответ | `HttpResponse` со статусом `200` уходит браузеру
```

## Как работает диспетчер: модель на Python

Суть маршрутизатора проста: перебрать шаблоны по порядку и вызвать функцию первого подошедшего. Соберём такой на `re`. Конвертер `<int:pk>` превращается в группу регулярки:

```python
import re

def compile_path(route):
    pattern = re.sub(r"<int:(\w+)>", r"(?P<\1>\\d+)", route)
    pattern = re.sub(r"<str:(\w+)>", r"(?P<\1>[^/]+)", pattern)
    return re.compile("^" + pattern + "$")

print(compile_path("books/<int:pk>/").pattern)

m = compile_path("books/<int:pk>/").match("books/7/")
print(m.groupdict())
print(compile_path("books/<int:pk>/").match("books/abc/"))
```

Теперь сам диспетчер: список пар «шаблон → функция» и поиск по порядку.

```python
import re

def compile_path(route):
    pattern = re.sub(r"<int:(\w+)>", r"(?P<\1>\\d+)", route)
    pattern = re.sub(r"<str:(\w+)>", r"(?P<\1>[^/]+)", pattern)
    return re.compile("^" + pattern + "$")

def home(request):
    return {"status": 200, "body": "Главная"}

def book_detail(request, pk):
    return {"status": 200, "body": f"Книга №{pk}"}

routes = [
    (compile_path(""), home),
    (compile_path("books/<int:pk>/"), book_detail),
]

def dispatch(request):
    path = request["path"].lstrip("/")
    for regex, view in routes:
        m = regex.match(path)
        if m:
            kwargs = {k: int(v) if v.isdigit() else v for k, v in m.groupdict().items()}
            return view(request, **kwargs)
    return {"status": 404, "body": "Не найдено"}

print(dispatch({"path": "/"}))
print(dispatch({"path": "/books/7/"}))
print(dispatch({"path": "/nothing/"}))
```

Настоящий Django делает то же самое, только умнее: `<int:pk>` сам превращает значение в `int`, а при неудаче отдаёт страницу 404.

```predict
import re
routes = [(r"books/\w+/", "detail"), (r"books/new/", "create")]
def pick(path):
    for pattern, name in routes:
        if re.fullmatch(pattern, path):
            return name
    return "404"
print(pick("books/new/"), pick("books/7/"), pick("books/"))
--- explain
Маршруты проверяются по порядку, побеждает первый подошедший. `\w+` совпадает и со словом `new`, поэтому `books/new/` уйдёт в `detail`, а `create` недостижим. Конкретные маршруты ставят выше общих. Путь `books/` не подходит ни под один шаблон — `404`.
```

## Представление как функция request → response

Представление не должно знать, как устроен сервер. Ему дали запрос — оно вернуло ответ. Смоделируем запрос и ответ словарями и вспомним про методы `GET` и `POST`:

```python
def book_create(request):
    if request["method"] != "POST":
        return {"status": 405, "body": "Только POST"}
    title = request["POST"].get("title", "").strip()
    if not title:
        return {"status": 400, "body": "Нужен title"}
    return {"status": 201, "body": f"Создана книга «{title}»"}

print(book_create({"method": "GET"}))
print(book_create({"method": "POST", "POST": {"title": ""}}))
print(book_create({"method": "POST", "POST": {"title": "Дюна"}}))
```

В Django та же логика пишется через `request.method` и `request.POST`:

```python static
from django.http import HttpResponse, HttpResponseNotAllowed

def book_create(request):
    if request.method != "POST":
        return HttpResponseNotAllowed(["POST"])
    title = request.POST.get("title", "").strip()
    return HttpResponse(f"Создана книга «{title}»", status=201)
```

## Список, деталь и 404

В паре с ORM представление обычно берёт данные из базы. Для одного объекта есть короткая функция `get_object_or_404`: она либо вернёт объект, либо сама ответит 404. Вот как это выглядит:

```python static
from django.shortcuts import render, get_object_or_404
from .models import Book

def book_list(request):
    books = Book.objects.order_by("title")
    return render(request, "shop/book_list.html", {"books": books})

def book_detail(request, pk):
    book = get_object_or_404(Book, pk=pk)
    return render(request, "shop/book_detail.html", {"book": book})
```

`render` склеивает запрос, шаблон и контекст в готовый ответ. Про шаблоны поговорим в следующем уроке. А смысл `get_object_or_404` легко смоделировать:

```python
class Http404(Exception):
    pass

books = {1: "Дюна", 2: "Эмма"}

def get_object_or_404(storage, pk):
    if pk not in storage:
        raise Http404(f"Объект {pk} не найден")
    return storage[pk]

def book_detail(pk):
    try:
        return 200, get_object_or_404(books, pk)
    except Http404 as e:
        return 404, str(e)

print(book_detail(1))
print(book_detail(99))
```

## include, namespace и reverse

Проект делится на приложения, у каждого свой `urls.py`. Корневой подключает их через `include`:

```python static
# config/urls.py
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),
    path("shop/", include("shop.urls")),
]

# shop/urls.py
from django.urls import path
from . import views

app_name = "shop"
urlpatterns = [
    path("", views.book_list, name="book_list"),
    path("<int:pk>/", views.book_detail, name="book_detail"),
]
```

Адрес теперь зависит от двух файлов. Чтобы не вписывать его руками, используют `reverse("shop:book_detail", args=[7])` — получится `/shop/7/`. Если завтра префикс поменяется, ссылки не сломаются. Смоделируем `reverse`:

```python
routes = {
    "shop:book_list": "/shop/",
    "shop:book_detail": "/shop/<pk>/",
}

def reverse(name, args=()):
    url = routes[name]
    for a in args:
        start = url.index("<")
        end = url.index(">") + 1
        url = url[:start] + str(a) + url[end:]
    return url

print(reverse("shop:book_list"))
print(reverse("shop:book_detail", args=[7]))
```

```tip
Всегда давай маршрутам `name` и ссылайся на них через `reverse()` в коде и `{% url %}` в шаблонах. Вписанные руками адреса ломаются при первом же переезде.
```

## Class-based и generic views

Список и деталь пишут почти в каждом проекте, поэтому Django даёт готовые классы:

```python static
from django.views.generic import ListView, DetailView
from .models import Book

class BookListView(ListView):
    model = Book
    paginate_by = 10

class BookDetailView(DetailView):
    model = Book

# urls.py:  path("<int:pk>/", BookDetailView.as_view(), name="book_detail")
```

По умолчанию `ListView` ищет шаблон `shop/book_list.html`, а `DetailView` — `shop/book_detail.html`. Сам класс — это те же функции `get()` и `post()`, сгруппированные по методам HTTP:

```python
class View:
    def dispatch(self, request):
        handler = getattr(self, request["method"].lower(), None)
        if handler is None:
            return {"status": 405, "body": "Метод не поддерживается"}
        return handler(request)

class HelloView(View):
    def get(self, request):
        return {"status": 200, "body": "GET: привет"}

    def post(self, request):
        return {"status": 201, "body": "POST: принято"}

v = HelloView()
for method in ["GET", "POST", "DELETE"]:
    print(method, v.dispatch({"method": method}))
```

```info
Функции проще и нагляднее для нестандартной логики, а generic-классы экономят код на типовых страницах. Выбирай по задаче, обе формы нормальны.
```

```quiz
? Что делает `path("books/<int:pk>/", views.book_detail)` с адресом `/books/abc/`?
- Передаст `pk="abc"` в представление
+ Не совпадёт: конвертер `int` принимает только цифры, Django продолжит поиск и в итоге вернёт 404
- Вызовет исключение `ValueError` в представлении
> Конвертер `<int:...>` соответствует только цифрам. Нет подходящего маршрута — ответ 404.
```

```quiz
? Зачем маршрутам даётся `name`?
- Без него маршрут не будет работать
- Чтобы Django быстрее искал адрес
+ Чтобы строить URL через `reverse()` и `{% url %}`, не вписывая адреса вручную
> Имя нужно для обратного построения адреса. Сам маршрут работает и без него.
```

```quiz
? Что вернёт `get_object_or_404(Book, pk=999)`, если такой книги нет?
- `None`
- Пустой объект `Book`
+ Ничего: выбросится `Http404`, и пользователь увидит страницу 404
> В отличие от `Book.objects.get()`, который падает с `DoesNotExist` (это дало бы ошибку 500), здесь клиент получает корректный 404.
```

```exercise
# Мини-диспетчер
Напиши функцию `resolve(path, routes)`. `routes` — словарь `{"шаблон": имя_представления}`, например `{"books/": "list", "books/<int:pk>/": "detail"}`. Функция принимает путь без начального слэша (например `"books/7/"`) и возвращает кортеж `(имя, kwargs)`. Параметр `<int:pk>` превращается в `int`. Если ничего не подошло, верни `(None, {})`.
--- starter
import re

def resolve(path, routes):
    return None, {}
--- tests
routes = {"": "home", "books/": "list", "books/<int:pk>/": "detail", "authors/<str:slug>/": "author"}
assert resolve("", routes) == ("home", {}), "Пустой путь — главная"
assert resolve("books/", routes) == ("list", {}), "books/ → list"
assert resolve("books/7/", routes) == ("detail", {"pk": 7}), "pk должен стать int 7"
assert resolve("books/120/", routes) == ("detail", {"pk": 120}), "pk = 120"
assert resolve("books/abc/", routes) == (None, {}), "abc не число — маршрута нет"
assert resolve("authors/tolstoy/", routes) == ("author", {"slug": "tolstoy"}), "slug остаётся строкой"
assert resolve("nothing/", routes) == (None, {}), "Неизвестный путь → (None, {})"
assert resolve("books/7/extra/", routes) == (None, {}), "Лишний хвост — не совпадение"
assert resolve("x/5/", {"x/<int:id>/": "y"}) == ("y", {"id": 5}), "Имя параметра берётся из шаблона"
--- solution
import re

def resolve(path, routes):
    for route, name in routes.items():
        pattern = re.sub(r"<int:(\w+)>", r"(?P<\1>\\d+)", route)
        pattern = re.sub(r"<str:(\w+)>", r"(?P<\1>[^/]+)", pattern)
        m = re.fullmatch(pattern, path)
        if m:
            kwargs = {}
            for key, value in m.groupdict().items():
                kwargs[key] = int(value) if f"<int:{key}>" in route else value
            return name, kwargs
    return None, {}
--- hint
Превращай каждый шаблон в регулярку заменой `<int:имя>` на `(?P<имя>\d+)`, затем `re.fullmatch`. Какие ключи были `int`, узнаёшь по подстроке `<int:имя>` в шаблоне.
```

```exercise
# Представление с методами
Напиши функцию-представление `subscribe(request)`. `request` — словарь с ключом `"method"` и, для POST, словарём `"POST"`. Для любого метода кроме POST верни `{"status": 405, "body": "Только POST"}`. Для POST возьми `email` из `request["POST"]`, обрежь пробелы и приведи к нижнему регистру. Если в нём нет символа `@` (или он пуст), верни `{"status": 400, "body": "Некорректный email"}`. Иначе верни `{"status": 201, "body": "Подписан: <email>"}`.
--- starter
def subscribe(request):
    return {"status": 200, "body": ""}
--- tests
assert subscribe({"method": "GET"}) == {"status": 405, "body": "Только POST"}, "GET → 405"
assert subscribe({"method": "PUT", "POST": {}}) == {"status": 405, "body": "Только POST"}, "PUT → 405"
assert subscribe({"method": "POST", "POST": {}}) == {"status": 400, "body": "Некорректный email"}, "Нет email → 400"
assert subscribe({"method": "POST", "POST": {"email": "   "}})["status"] == 400, "Пробелы вместо email → 400"
assert subscribe({"method": "POST", "POST": {"email": "abc"}})["status"] == 400, "Без @ → 400"
r = subscribe({"method": "POST", "POST": {"email": "  Anna@Mail.RU "}})
assert r == {"status": 201, "body": "Подписан: anna@mail.ru"}, "Email чистится: пробелы и регистр"
--- solution
def subscribe(request):
    if request["method"] != "POST":
        return {"status": 405, "body": "Только POST"}
    email = request["POST"].get("email", "").strip().lower()
    if "@" not in email:
        return {"status": 400, "body": "Некорректный email"}
    return {"status": 201, "body": f"Подписан: {email}"}
--- hint
Ранние return: сначала проверь метод, потом достань email через `.get("email", "")`, затем проверь `"@" not in email`.
```

```exercise bug
# Баг: неверные статус-коды
Два представления работают с списком книг. `create_book` должен вернуть `201`, если книга создана, и `400`, если название пустое. `get_book` должен вернуть `200` с названием или `404`, если такой книги нет (индекс вне списка, в том числе отрицательный). Сейчас представления всегда отвечают `200`. Исправь коды и добавь недостающую проверку.
--- starter
def create_book(books, title):
    title = title.strip()
    if not title:
        return {"status": 200, "body": "Нужен title"}
    books.append(title)
    return {"status": 200, "body": title}

def get_book(books, index):
    if index >= len(books):
        return {"status": 200, "body": "Не найдено"}
    return {"status": 200, "body": books[index]}
--- tests
books = []
r = create_book(books, "  Дюна ")
assert r["status"] == 201 and r["body"] == "Дюна", "Создание: 201 и очищенное название"
assert books == ["Дюна"], "Книга добавлена в список"
r = create_book(books, "   ")
assert r["status"] == 400, "Пустое название: 400"
assert books == ["Дюна"], "При ошибке список не меняется"
assert get_book(books, 0) == {"status": 200, "body": "Дюна"}, "Существующая книга: 200"
assert get_book(books, 1)["status"] == 404, "Индекс за границей: 404"
assert get_book(books, -1)["status"] == 404, "Отрицательный индекс: тоже 404, а не последняя книга"
assert get_book([], 0)["status"] == 404, "Пустой список: 404"
--- solution
def create_book(books, title):
    title = title.strip()
    if not title:
        return {"status": 400, "body": "Нужен title"}
    books.append(title)
    return {"status": 201, "body": title}

def get_book(books, index):
    if index < 0 or index >= len(books):
        return {"status": 404, "body": "Не найдено"}
    return {"status": 200, "body": books[index]}
--- hint
Успешное создание — `201 Created`, ошибка клиента — `400`, отсутствие объекта — `404`. Отрицательный индекс в Python валиден, но как адрес ресурса бессмыслен.
```

```exercise
# reverse для маршрутов
Напиши функцию `reverse(name, routes, **kwargs)`. `routes` — словарь `{имя: шаблон}`, например `{"detail": "books/<int:pk>/"}`. Функция подставляет значения из `kwargs` вместо `<конвертер:имя>` и возвращает адрес с ведущим слэшем: `reverse("detail", routes, pk=7)` даёт `"/books/7/"`. Если имени нет в `routes`, выбрось `KeyError`. Если для параметра не передано значение, выбрось `ValueError`.
--- starter
def reverse(name, routes, **kwargs):
    return ""
--- tests
routes = {"home": "", "list": "books/", "detail": "books/<int:pk>/", "post": "blog/<str:slug>/<int:page>/"}
assert reverse("home", routes) == "/", "Главная → /"
assert reverse("list", routes) == "/books/", "list → /books/"
assert reverse("detail", routes, pk=7) == "/books/7/", "detail с pk=7"
assert reverse("detail", routes, pk=123) == "/books/123/", "detail с pk=123"
assert reverse("post", routes, slug="hello", page=2) == "/blog/hello/2/", "Несколько параметров"
try:
    reverse("nope", routes)
    assert False, "Для неизвестного имени нужен KeyError"
except KeyError:
    pass
try:
    reverse("detail", routes)
    assert False, "Без pk нужен ValueError"
except ValueError:
    pass
--- solution
import re

def reverse(name, routes, **kwargs):
    template = routes[name]
    def replace(m):
        key = m.group(1)
        if key not in kwargs:
            raise ValueError(f"Нет значения для {key}")
        return str(kwargs[key])
    return "/" + re.sub(r"<\w+:(\w+)>", replace, template)
--- hint
`re.sub` принимает функцию вместо строки замены: она получает совпадение и возвращает текст. Группа в `<\w+:(\w+)>` — имя параметра.
```

```exercise
# Мини-«Django»: приложение
Собери простое приложение. Напиши класс `App` с методами `route(pattern)` (декоратор, регистрирует функцию для шаблона вида `"users/<int:pk>/"`) и `handle(path)`. Представление получает аргументы из пути как именованные и возвращает строку. `handle` возвращает `(200, результат)`, а если путь не подошёл — `(404, "Не найдено")`. Если представление выбросило `ValueError`, верни `(400, текст_ошибки)`.
--- starter
class App:
    def __init__(self):
        self.routes = []

    def route(self, pattern):
        pass

    def handle(self, path):
        return 200, ""
--- tests
app = App()

@app.route("users/<int:pk>/")
def user(pk):
    if pk == 0:
        raise ValueError("pk должен быть больше нуля")
    return f"Пользователь {pk}"

@app.route("hello/<str:name>/")
def hello(name):
    return f"Привет, {name}!"

@app.route("")
def home():
    return "Главная"

assert app.handle("users/5/") == (200, "Пользователь 5"), "users/5/"
assert app.handle("users/42/") == (200, "Пользователь 42"), "users/42/"
assert app.handle("hello/Аня/") == (200, "Привет, Аня!"), "hello/Аня/"
assert app.handle("") == (200, "Главная"), "Пустой путь"
assert app.handle("users/x/") == (404, "Не найдено"), "Не число — 404"
assert app.handle("zzz/") == (404, "Не найдено"), "Неизвестный путь — 404"
assert app.handle("users/0/") == (400, "pk должен быть больше нуля"), "ValueError → 400"
app2 = App()
assert app2.handle("users/5/") == (404, "Не найдено"), "У нового приложения свои маршруты"
--- solution
import re

class App:
    def __init__(self):
        self.routes = []

    def route(self, pattern):
        regex = re.sub(r"<int:(\w+)>", r"(?P<\1>\\d+)", pattern)
        regex = re.sub(r"<str:(\w+)>", r"(?P<\1>[^/]+)", regex)
        compiled = re.compile(regex)
        ints = set(re.findall(r"<int:(\w+)>", pattern))
        def decorator(func):
            self.routes.append((compiled, ints, func))
            return func
        return decorator

    def handle(self, path):
        for compiled, ints, func in self.routes:
            m = compiled.fullmatch(path)
            if m:
                kwargs = {k: int(v) if k in ints else v for k, v in m.groupdict().items()}
                try:
                    return 200, func(**kwargs)
                except ValueError as e:
                    return 400, str(e)
        return 404, "Не найдено"
--- hint
`route` возвращает декоратор, который кладёт `(скомпилированная регулярка, имена int-параметров, функция)` в `self.routes` и возвращает функцию. В `handle` перебирай маршруты через `fullmatch`, а вызов функции оберни в `try/except ValueError`.
```
