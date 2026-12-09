---
title: "Django и архитектура MVT"
xp: 30
minutes: 15
---

Когда ты пишешь сайт «с нуля», быстро обнаруживается, что половина работы одинакова в любом проекте: разобрать адрес запроса, сходить в базу, проверить форму, показать страницу, не пустить чужого в админку. **Фреймворк** — это набор готовых решений для таких задач плюс правила, куда класть свой код.

Главное отличие от обычной библиотеки: библиотеку вызываешь ты, а фреймворк вызывает **твой** код, когда приходит запрос. Ты пишешь маленькие кусочки (функции-обработчики, модели, шаблоны), а Django сам решает, когда их запустить.

```info
Django появился в 2005 году в редакции газеты, где новости нужно было публиковать быстро. Отсюда девиз: «Фреймворк для перфекционистов с дедлайнами».
```

## Путь запроса

Что происходит, когда браузер открывает `/posts/42/`:

1. Запрос приходит на веб-сервер и превращается в объект `HttpRequest`.
2. Проходит через **middleware** (слои: сессии, безопасность, авторизация).
3. **Маршрутизатор** (`urls.py`) сопоставляет путь с функцией-обработчиком.
4. Обработчик (**view**) получает запрос, при необходимости спрашивает данные у **модели**.
5. Данные отдаются в **шаблон**, получается HTML.
6. Ответ `HttpResponse` идёт обратно через middleware к браузеру.

```flow
Браузер | отправляет `GET /posts/42/`
Middleware | слои на входе: сессии, безопасность, авторизация
urls.py | находит `posts/<int:pk>/` и выбирает view
View | берёт данные у модели и готовит контекст
Model | достаёт пост из базы через ORM
Template | превращает данные в HTML
Ответ | `HttpResponse` идёт обратно через middleware к браузеру
```

Смоделируем это на чистом Python. Сначала самый простой маршрутизатор: словарь «путь → функция».

```python
def home(request):
    return "Главная страница"

def about(request):
    return "О нас"

routes = {
    "/": home,
    "/about/": about,
}

def handle(path):
    view = routes.get(path)
    if view is None:
        return "404 Not Found"
    return view({"path": path})

print(handle("/"))
print(handle("/about/"))
print(handle("/nope/"))
```

Настоящий Django делает то же самое, только список маршрутов лежит в `urls.py`, а вместо словаря там `path()`.

## Маршруты с параметрами

Адрес `/posts/42/` должен вести в одну функцию для любого номера. Для этого в шаблоне пути есть «дырка» вроде `<int:pk>`. Сделаем похожее на регулярных выражениях:

```python
import re

def post_detail(request, pk):
    return f"Пост №{pk}"

def user_page(request, name):
    return f"Страница пользователя {name}"

patterns = [
    (r"^/posts/(?P<pk>\d+)/$", post_detail),
    (r"^/users/(?P<name>\w+)/$", user_page),
]

def resolve(path):
    for regex, view in patterns:
        m = re.match(regex, path)
        if m:
            return view, m.groupdict()
    return None, {}

for p in ["/posts/42/", "/users/anya/", "/posts/abc/"]:
    view, kwargs = resolve(p)
    if view:
        print(p, "->", view({}, **kwargs))
    else:
        print(p, "-> 404")
```

Именованные группы `(?P<pk>...)` превращаются в именованные аргументы функции. В Django ты напишешь `path("posts/<int:pk>/", views.post_detail)`, и результат будет тот же.

## MVT: Model, View, Template

Django делит приложение на три роли:

| Слой | За что отвечает | Где живёт |
|---|---|---|
| **Model** | данные и правила работы с ними, общение с БД | `models.py` |
| **View** | логика: принять запрос, собрать данные, вернуть ответ | `views.py` |
| **Template** | внешний вид: HTML с вставками | `templates/*.html` |

Роль «контроллера» из классического **MVC** выполняет сам фреймворк: маршрутизатор решает, какой обработчик вызвать. Поэтому в Django view, по сути, ближе к контроллеру, а template — к «view» из MVC. Названия путают всех, главное запомнить три роли.

Соберём мини-версию: «модель» хранит данные, «view» их выбирает, «шаблон» оформляет.

```python
from string import Template

# Model: данные
POSTS = [
    {"id": 1, "title": "Привет, Django", "likes": 10},
    {"id": 2, "title": "Про MVT", "likes": 25},
]

# Template: оформление
page = Template("<h1>$title</h1><p>Лайков: $likes</p>")

# View: логика
def post_view(request, pk):
    for post in POSTS:
        if post["id"] == pk:
            return page.substitute(post)
    return "404"

print(post_view({}, 2))
print(post_view({}, 99))
```

Заметь: шаблон ничего не знает про список `POSTS`, а данные не знают про HTML. Поменять дизайн можно, не трогая логику, и наоборот.

```tip
Если в view появился длинный HTML в строке или в шаблоне — SQL-запрос, значит, роли перемешались. Данные в модели, логика во view, разметка в шаблоне.
```

## Middleware: слои вокруг обработчика

Middleware оборачивает view, как луковица: код выполняется «на входе», потом сам обработчик, потом «на выходе». Это те же декораторы, которые ты уже знаешь.

```python
def logging_middleware(next_handler):
    def wrapper(request):
        print("-> запрос", request["path"])
        response = next_handler(request)
        print("<- ответ", response)
        return response
    return wrapper

def auth_middleware(next_handler):
    def wrapper(request):
        if not request.get("user"):
            return "403 Forbidden"
        return next_handler(request)
    return wrapper

def secret_view(request):
    return "Секретные данные"

app = logging_middleware(auth_middleware(secret_view))
app({"path": "/secret/"})
app({"path": "/secret/", "user": "anya"})
```

```predict
def mw(name):
    def wrap(nxt):
        def handler(req):
            return f"{name}({nxt(req)})"
        return handler
    return wrap

app = mw("A")(mw("B")(lambda req: "view"))
print(app(1))
--- explain
Первым применили `mw("B")`, он обернул view. Затем `mw("A")` обернул уже результат, поэтому `A` — самый внешний слой: `A(B(view))`.
```

## «Батарейки в комплекте»

Django называют фреймворком «с батарейками»: почти всё нужное уже внутри.

| Нужно | В Django |
|---|---|
| работа с БД | ORM и миграции |
| формы и проверка данных | `django.forms` |
| админ-панель | `django.contrib.admin` |
| пользователи и права | `django.contrib.auth` |
| шаблоны | Django Template Language |
| защита от CSRF, XSS, SQL-инъекций | встроено |

Минимальный `views.py` и `urls.py` выглядят так (запустить в браузере их нельзя, поэтому только смотрим):

```python static
# views.py
from django.http import HttpResponse

def home(request):
    return HttpResponse("Привет из Django!")

# urls.py
from django.urls import path
from . import views

urlpatterns = [
    path("", views.home),
]
```

```warn
Django в этом курсе не запускается в браузере: код с `django` мы только читаем, а идеи отрабатываем на чистом Python. Настоящий проект ты создашь на своём компьютере: `pip install django`.
```

```quiz
? Какую роль в MVT играет `Template`?
- Хранит данные и общается с базой
- Решает, какую функцию вызвать по адресу
+ Отвечает за внешний вид: HTML со вставками данных
> Данные живут в модели, логика во view, а шаблон только оформляет.
```

```quiz
? Чем фреймворк отличается от библиотеки?
- Фреймворк всегда быстрее
+ Фреймворк сам вызывает твой код в нужный момент, а библиотеку вызываешь ты
- Фреймворк нельзя расширять
> Это называют «инверсией управления»: ты пишешь обработчики, а запросы направляет фреймворк.
```

```quiz
? Что делает маршрутизатор (`urls.py`)?
- Рисует HTML-страницу
+ Сопоставляет путь запроса с функцией-обработчиком
- Создаёт таблицы в базе данных
> Маршрутизатор отвечает на вопрос «какой view вызвать для этого адреса».
```

## Практика

```exercise
# Простой роутер
Напиши функцию `dispatch(routes, path)`. Аргумент `routes` — словарь «путь → функция без аргументов». Если путь есть в словаре, верни результат вызова функции. Если нет — верни строку `"404"`.
--- starter
def dispatch(routes, path):
    pass
--- tests
r = {"/": lambda: "home", "/a/": lambda: "A"}
assert dispatch(r, "/") == "home", "Для '/' должна вызываться функция главной"
assert dispatch(r, "/a/") == "A", "Для '/a/' должна вызываться своя функция"
assert dispatch(r, "/b/") == "404", "Неизвестный путь даёт '404'"
assert dispatch({}, "/") == "404", "Пустой словарь маршрутов: всегда 404"
calls = []
dispatch({"/x/": lambda: calls.append(1)}, "/x/")
assert calls == [1], "Функция должна вызываться ровно один раз"
--- solution
def dispatch(routes, path):
    view = routes.get(path)
    if view is None:
        return "404"
    return view()
--- hint
Используй `routes.get(path)`: он вернёт `None`, если ключа нет.
```

```exercise
# Маршруты с параметром
Напиши функцию `match_route(pattern, path)`. Шаблон содержит параметры в угловых скобках, например `"/posts/<id>/"`. Если путь подходит, верни словарь значений (`{"id": "42"}`), иначе верни `None`. Параметр — это одна или больше любых символов, кроме `/`. Если параметров нет, подходящий путь даёт пустой словарь `{}`.
--- starter
import re

def match_route(pattern, path):
    return None
--- tests
assert match_route("/posts/<id>/", "/posts/42/") == {"id": "42"}, "Одиночный параметр"
assert match_route("/posts/<id>/", "/posts/42/x/") is None, "Лишний сегмент: не подходит"
assert match_route("/posts/<id>/", "/posts//") is None, "Пустой параметр не подходит"
assert match_route("/u/<name>/p/<pk>/", "/u/anya/p/7/") == {"name": "anya", "pk": "7"}, "Два параметра"
assert match_route("/about/", "/about/") == {}, "Без параметров: пустой словарь"
assert match_route("/about/", "/about") is None, "Слэш в конце важен"
assert match_route("/a.b/", "/aXb/") is None, "Точка в шаблоне — обычный символ, не 'любой символ'"
--- solution
import re

def match_route(pattern, path):
    parts = re.split(r"<(\w+)>", pattern)
    regex = ""
    for i, part in enumerate(parts):
        if i % 2 == 0:
            regex += re.escape(part)
        else:
            regex += f"(?P<{part}>[^/]+)"
    m = re.fullmatch(regex, path)
    return m.groupdict() if m else None
--- hint
Разбей шаблон через `re.split(r"<(\w+)>", pattern)`: чётные куски — обычный текст (обработай `re.escape`), нечётные — имена параметров. Собери регулярку с `(?P<имя>[^/]+)` и проверь `re.fullmatch`.
```

```exercise
# Цепочка middleware
Напиши функцию `build_app(view, middlewares)`. Каждый middleware — функция, которая принимает `next_handler` и возвращает новый обработчик (как в уроке). Первый в списке должен быть самым внешним: он выполняется первым на входе. Верни итоговый обработчик. Если список пустой, верни сам `view`.
--- starter
def build_app(view, middlewares):
    return view
--- tests
log = []
def make(name):
    def mw(nxt):
        def handler(req):
            log.append("in " + name)
            res = nxt(req)
            log.append("out " + name)
            return res
        return handler
    return mw
app = build_app(lambda req: req + "!", [make("A"), make("B")])
assert app("hi") == "hi!", "Результат view должен дойти до вызывающего"
assert log == ["in A", "in B", "out B", "out A"], "Первый middleware — самый внешний"
def v(req):
    return 1
assert build_app(v, []) is v, "Без middleware вернуть сам view"
def upper(nxt):
    return lambda req: nxt(req).upper()
def excl(nxt):
    return lambda req: nxt(req) + "!"
assert build_app(lambda r: "a", [upper, excl])("") == "A!", "upper снаружи: сначала '!' добавится внутри, затем upper"
assert build_app(lambda r: "a", [excl, upper])("") == "A!", "excl снаружи: upper внутри"
--- solution
def build_app(view, middlewares):
    handler = view
    for mw in reversed(middlewares):
        handler = mw(handler)
    return handler
--- hint
Оборачивай с конца списка: сначала самый внутренний middleware, последним — самый внешний. Пригодится `reversed`.
```

```order
# Сборка middleware
Собери программу: middleware `timing` дописывает к ответу view метку `[ok]`, затем приложение вызывается.
--- lines
def timing(next_handler):
    def wrapper(request):
        response = next_handler(request)
        return response + " [ok]"
    return wrapper
def view(request):
    return "hello"
app = timing(view)
print(app({}))
--- explain
Сначала объявляем middleware и view, затем оборачиваем view в middleware и только после этого вызываем приложение.
```

```exercise
# Мини-фреймворк
Напиши класс `MiniApp` с методами:
- `route(path)` — декоратор, регистрирует функцию для пути (возвращает функцию без изменений);
- `handle(path)` — вызывает функцию пути, передавая ей словарь `{"path": path}`, и возвращает результат. Если пути нет — возвращает `"404"`. Если функция выбросила исключение, верни `"500"`.
--- starter
class MiniApp:
    pass
--- tests
app = MiniApp()

@app.route("/")
def home(request):
    return "home " + request["path"]

@app.route("/boom/")
def boom(request):
    raise ValueError("ой")

assert home({"path": "x"}) == "home x", "Декоратор не должен менять функцию"
assert app.handle("/") == "home /", "Обработчик получает словарь с path"
assert app.handle("/zzz/") == "404", "Нет маршрута: 404"
assert app.handle("/boom/") == "500", "Исключение во view: 500"
app2 = MiniApp()
assert app2.handle("/") == "404", "У каждого приложения свои маршруты"
--- solution
class MiniApp:
    def __init__(self):
        self.routes = {}

    def route(self, path):
        def decorator(func):
            self.routes[path] = func
            return func
        return decorator

    def handle(self, path):
        view = self.routes.get(path)
        if view is None:
            return "404"
        try:
            return view({"path": path})
        except Exception:
            return "500"
--- hint
Храни словарь маршрутов в `self.routes`, создавая его в `__init__` (не на уровне класса). `route` — это фабрика декораторов: функция, возвращающая функцию.
```
