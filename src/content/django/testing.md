---
title: "Тесты в Django"
xp: 35
minutes: 25
---

Сайт на Django быстро обрастает логикой: модели, формы, права, API. Менять такой код без тестов страшно: поправил одно, а отвалилось другое. В Django автотесты встроены: есть своя база данных для тестов, тестовый HTTP-клиент, откат изменений после каждого теста. Основы `assert` и pytest ты уже знаешь, здесь они применяются к веб-приложению.

В браузере Django не запускается, поэтому Django-код показан как `static`, а идеи тестирования мы повторяем на чистом Python.

## TestCase и тестовая БД

Тесты лежат в `tests.py` или в пакете `tests/` внутри приложения. Класс наследуется от `django.test.TestCase`, а методы называются `test_*`. Запуск: `python manage.py test`.

```python static
# blog/tests.py
from django.test import TestCase
from .models import Article

class ArticleModelTest(TestCase):
    def setUp(self):
        self.article = Article.objects.create(title="Привет", body="Мир")

    def test_str(self):
        self.assertEqual(str(self.article), "Привет")

    def test_default_not_published(self):
        self.assertFalse(self.article.is_published)
```

Что важно знать про базу данных:

- Для тестов Django **создаёт отдельную пустую БД** (`test_<имя>`), применяет к ней миграции и удаляет в конце. Рабочие данные не страдают.
- `TestCase` оборачивает каждый тест в транзакцию и откатывает её. Поэтому тесты независимы: объект, созданный в одном, в другом не виден.
- `setUp` выполняется перед каждым тестом, `setUpTestData` (метод класса) — один раз на весь класс, он быстрее для данных, которые тесты только читают.

Эту механику можно воспроизвести на чистом Python: подготовка, тест, уборка.

```python
class MiniTestCase:
    def setUp(self):
        pass

    def tearDown(self):
        pass

def run_tests(case_class):
    results = {}
    for name in dir(case_class):
        if not name.startswith("test_"):
            continue
        case = case_class()        # новый экземпляр на каждый тест
        case.setUp()
        try:
            getattr(case, name)()
            results[name] = "ok"
        except AssertionError as e:
            results[name] = f"FAIL: {e}"
        finally:
            case.tearDown()
    return results

DB = []

class ArticleTest(MiniTestCase):
    def setUp(self):
        DB.clear()
        DB.append({"title": "Привет"})

    def test_one_row(self):
        assert len(DB) == 1, "ожидалась одна запись"

    def test_title(self):
        assert DB[0]["title"] == "Привет"

    def test_broken(self):
        assert DB[0]["title"] == "Пока", "заголовок другой"

print(run_tests(ArticleTest))
```

Каждый тест получает свежее состояние, как и в настоящем `TestCase`.

```predict
class T:
    items = []
    def setUp(self):
        self.items.append(1)

for _ in range(3):
    t = T()
    t.setUp()
print(len(t.items))
--- explain
Список `items` создан один раз на уровне класса и общий для всех экземпляров, хотя `setUp` вызывается для каждого «теста». Изолированное состояние делают в `setUp` присваиванием `self.items = []`. Именно так тесты перестают влиять друг на друга.
```

## Тест-клиент

`self.client` — это «браузер без браузера»: он вызывает представление через весь стек Django (URL, middleware, шаблоны), но без сети. Можно делать `get`/`post`, входить пользователем и проверять ответ:

```python static
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse

class ArticleViewTest(TestCase):
    def test_list_page(self):
        response = self.client.get(reverse("article-list"))
        self.assertEqual(response.status_code, 200)
        self.assertTemplateUsed(response, "blog/list.html")

    def test_create_requires_login(self):
        response = self.client.post(reverse("article-create"), {"title": "X"})
        self.assertEqual(response.status_code, 302)   # редирект на страницу входа

    def test_create_logged_in(self):
        user = get_user_model().objects.create_user("anna", password="pass12345")
        self.client.login(username="anna", password="pass12345")
        response = self.client.post(reverse("article-create"), {"title": "X", "body": "Y"})
        self.assertRedirects(response, reverse("article-list"))
        self.assertEqual(Article.objects.count(), 1)
```

Идею тест-клиента легко показать без Django: «представление» — это просто функция, которую можно вызвать с фейковым запросом и проверить ответ.

```python
from types import SimpleNamespace

def article_list(request):
    if request.method != "GET":
        return {"status": 405}
    return {"status": 200, "count": len(request.db)}

def article_create(request):
    if not request.user:
        return {"status": 302, "location": "/login/"}
    title = request.POST.get("title", "").strip()
    if not title:
        return {"status": 400, "errors": {"title": "Обязательное поле"}}
    request.db.append(title)
    return {"status": 201}

def make_request(method="GET", user=None, post=None, db=None):
    return SimpleNamespace(method=method, user=user, POST=post or {}, db=db if db is not None else [])

assert article_list(make_request())["status"] == 200
assert article_list(make_request("POST"))["status"] == 405
assert article_create(make_request("POST", user=None))["status"] == 302
db = []
assert article_create(make_request("POST", "anna", {"title": "Hi"}, db))["status"] == 201
assert db == ["Hi"]
assert article_create(make_request("POST", "anna", {"title": " "}, db))["status"] == 400
print("Все проверки прошли")
```

```tip
Тестируй не только «счастливый путь». Для каждого представления проверь: гость, чужой пользователь, неверные данные, несуществующий объект (404). Именно на крайних случаях и появляются баги.
```

## Фикстуры и фабрики

В каждом тесте создавать объекты вручную утомительно. Есть два подхода:

- **Фикстуры** Django — JSON-файлы с данными (`dumpdata` / `loaddata`), указываются в `fixtures = [...]`. Они громоздки и ломаются при изменении моделей.
- **Фабрики** (библиотека `factory_boy` или своя функция) — код, который создаёт объект с разумными значениями по умолчанию, а нужные поля можно переопределить.

```python static
import factory
from django.contrib.auth import get_user_model

class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = get_user_model()

    username = factory.Sequence(lambda n: f"user{n}")
    email = factory.LazyAttribute(lambda o: f"{o.username}@example.com")

class ArticleFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Article

    title = factory.Faker("sentence")
    author = factory.SubFactory(UserFactory)

# в тесте
article = ArticleFactory(title="Особенный заголовок")
ArticleFactory.create_batch(10)
```

Свою фабрику можно написать за минуту:

```python
import itertools

_counter = itertools.count(1)

def make_user(**overrides):
    n = next(_counter)
    user = {"username": f"user{n}", "email": f"user{n}@example.com", "is_active": True}
    user.update(overrides)
    return user

print(make_user())
print(make_user(username="anna", is_active=False))
print([u["username"] for u in (make_user() for _ in range(3))])
```

Значения по умолчанию уникальны (`user1`, `user2`, ...), а тест переопределяет только то, что для него важно.

## pytest-django

Многие предпочитают pytest: короткие функции вместо классов, обычный `assert`, мощные **фикстуры**. Подключается плагин `pytest-django`, а в `pytest.ini` указывается модуль настроек:

```python static
# pytest.ini
# [pytest]
# DJANGO_SETTINGS_MODULE = config.settings
# python_files = tests.py test_*.py

import pytest
from django.urls import reverse

@pytest.fixture
def user(db):
    from django.contrib.auth import get_user_model
    return get_user_model().objects.create_user("anna", password="pass12345")

@pytest.mark.django_db
def test_article_str():
    assert str(Article.objects.create(title="Привет")) == "Привет"

def test_profile_requires_login(client):
    response = client.get(reverse("profile"))
    assert response.status_code == 302

def test_profile_ok(client, user):
    client.force_login(user)
    assert client.get(reverse("profile")).status_code == 200
```

`client` и `db` — готовые фикстуры плагина. Доступ к базе нужно разрешать явно (`@pytest.mark.django_db` или фикстура `db`), и это полезная дисциплина: тест без БД работает быстрее. Фикстура-«поставщик» в pytest работает так: тест просит аргумент по имени, а pytest подставляет значение:

```python
def fixture_user():
    return {"username": "anna"}

FIXTURES = {"user": fixture_user}

def run(test):
    names = test.__code__.co_varnames[:test.__code__.co_argcount]
    args = [FIXTURES[n]() for n in names]
    return test(*args)

def test_name(user):
    assert user["username"] == "anna"
    return "ok"

print(run(test_name))
```

```info
`force_login(user)` входит без проверки пароля и работает быстрее, чем `login()` с хешированием. В тестах на вход как таковой используй `login()`, во всех остальных — `force_login`.
```

```fact
Чтобы ускорить тесты, в настройках для тестов часто ставят слабый, но быстрый хешер паролей, например `MD5PasswordHasher`. Создание пользователя перестаёт тормозить, а в боевых настройках остаётся надёжный PBKDF2.
```

```quiz
? Что происходит с данными, созданными в тесте `TestCase`?
- Остаются в рабочей базе
+ Откатываются транзакцией после теста, а все тесты идут в отдельной тестовой базе
- Сохраняются до конца набора тестов и видны другим тестам
> Тестовая БД отдельная, а каждый тест завёрнут в транзакцию, которая откатывается. Тесты не влияют друг на друга.
```

```quiz
? Для чего нужен `self.client` в тестах Django?
- Для запуска сервера на порту 8000
+ Чтобы отправлять запросы к представлениям без сети и проверять ответы
- Для подключения к настоящей базе данных
> Тест-клиент прогоняет запрос через URL, middleware и представление, а вы получаете объект ответа для проверок.
```

```quiz
? В чём главное преимущество фабрики перед JSON-фикстурой?
- Фабрики работают быстрее любой базы
- Фабрики не требуют кода
+ Значения по умолчанию задаются в одном месте, а тест переопределяет только нужные поля
> Фабрика легко адаптируется при изменении модели, а JSON-файл придётся править вручную.
```

```exercise
# Мини-раннер тестов
Напиши функцию `run_tests(case)`, где `case` — класс. Для каждого метода, имя которого начинается с `test_`, нужно: создать новый экземпляр класса, вызвать `setUp()` (если он есть), вызвать тест, затем `tearDown()` (если он есть, и вызывать его всегда, даже при падении). Функция возвращает словарь `{имя_теста: "ok" | "fail" | "error"}`: `"fail"` при `AssertionError`, `"error"` при любом другом исключении.
--- starter
def run_tests(case):
    return {}
--- tests
log = []

class Sample:
    def setUp(self):
        log.append("set")
    def tearDown(self):
        log.append("tear")
    def test_ok(self):
        assert True
    def test_fail(self):
        assert 1 == 2
    def test_error(self):
        {}["x"]
    def helper(self):
        raise RuntimeError("не тест")

result = run_tests(Sample)
assert result == {"test_ok": "ok", "test_fail": "fail", "test_error": "error"}, "Результаты: ok, fail, error; helper пропускается"
assert log.count("set") == 3 and log.count("tear") == 3, "setUp и tearDown вызываются для каждого теста, даже упавшего"

class Bare:
    def test_a(self):
        pass

assert run_tests(Bare) == {"test_a": "ok"}, "setUp и tearDown необязательны"

class Fresh:
    def setUp(self):
        self.items = []
    def test_a(self):
        self.items.append(1)
        assert self.items == [1]
    def test_b(self):
        self.items.append(2)
        assert self.items == [2], "состояние не должно переходить из теста в тест"

assert run_tests(Fresh) == {"test_a": "ok", "test_b": "ok"}, "Для каждого теста создаётся новый экземпляр"
assert run_tests(type("Empty", (), {})) == {}, "Нет тестов — пустой результат"
--- solution
def run_tests(case):
    results = {}
    for name in dir(case):
        if not name.startswith("test_"):
            continue
        obj = case()
        if hasattr(obj, "setUp"):
            obj.setUp()
        try:
            getattr(obj, name)()
            results[name] = "ok"
        except AssertionError:
            results[name] = "fail"
        except Exception:
            results[name] = "error"
        finally:
            if hasattr(obj, "tearDown"):
                obj.tearDown()
    return results
--- hint
Перебирай `dir(case)`, отбирай имена с `test_` в начале. Внутри цикла создай `obj = case()`, а тест вызови в `try/except/finally`. Порядок `except`: сначала `AssertionError`, потом `Exception`.
```

```order
# Тест представления без сети
Собери тест: вызови представление с фейковым запросом, проверь статус и сообщи об успехе.
--- lines
from types import SimpleNamespace
def article_list(request):
    return {"status": 200}
request = SimpleNamespace(method="GET")
response = article_list(request)
assert response["status"] == 200
print("ok")
--- explain
Сначала импорт и представление, затем запрос, потом вызов, проверка ответа и только в конце сообщение об успехе.
```

```exercise
# Фабрика пользователей
Напиши функцию `make_factory(prefix)`, которая возвращает функцию-фабрику `make(**overrides)`. Фабрика создаёт словарь `{"username": f"{prefix}{n}", "email": f"{prefix}{n}@example.com", "is_active": True}`, где `n` — порядковый номер (1, 2, 3, ...) отдельный для каждой фабрики. Переданные `overrides` заменяют любые поля. Номер увеличивается при каждом вызове, даже если `username` переопределён.
--- starter
def make_factory(prefix):
    def make(**overrides):
        return {}
    return make
--- tests
make = make_factory("user")
a = make()
b = make()
assert a == {"username": "user1", "email": "user1@example.com", "is_active": True}, "Первый пользователь"
assert b["username"] == "user2" and b["email"] == "user2@example.com", "Второй получает номер 2"
c = make(username="anna", is_active=False)
assert c["username"] == "anna" and c["is_active"] is False, "Переопределение полей"
assert c["email"] == "user3@example.com", "Номер увеличился, даже если username переопределён"
d = make(role="admin")
assert d["role"] == "admin" and d["username"] == "user4", "Можно добавлять новые поля"
other = make_factory("bot")
assert other()["username"] == "bot1", "У каждой фабрики свой счётчик"
assert make()["username"] == "user5", "Счётчик первой фабрики не сбился"
x = make()
x["is_active"] = False
assert make()["is_active"] is True, "Каждый вызов возвращает новый словарь"
--- solution
def make_factory(prefix):
    counter = 0

    def make(**overrides):
        nonlocal counter
        counter += 1
        user = {
            "username": f"{prefix}{counter}",
            "email": f"{prefix}{counter}@example.com",
            "is_active": True,
        }
        user.update(overrides)
        return user

    return make
--- hint
Счётчик хранится в замыкании: объяви `counter = 0` в `make_factory` и меняй его в `make` через `nonlocal`. Сначала собери словарь по умолчанию, потом сделай `update(overrides)`.
```

```exercise
# Тест-клиент для представления
Напиши класс `TestClient`. В конструкторе он принимает функцию-представление `view`. Методы `get(path, user=None)` и `post(path, data=None, user=None)` создают запрос — объект с атрибутами `method` (`"GET"` или `"POST"`), `path`, `user`, `POST` (словарь данных, для GET пустой) — вызывают `view(request)` и возвращают ответ (словарь). Кроме того, клиент хранит историю: список `self.requests` с каждым отправленным запросом.
--- starter
class TestClient:
    pass
--- tests
def view(request):
    if request.method == "GET":
        return {"status": 200, "path": request.path}
    if not request.user:
        return {"status": 302}
    return {"status": 201, "title": request.POST.get("title")}

c = TestClient(view)
assert c.get("/a/") == {"status": 200, "path": "/a/"}, "GET возвращает ответ представления"
assert c.post("/a/", {"title": "X"}) == {"status": 302}, "POST без пользователя → 302"
assert c.post("/a/", {"title": "X"}, user="anna") == {"status": 201, "title": "X"}, "POST с пользователем → 201"
assert c.post("/a/", user="anna")["title"] is None, "data по умолчанию — пустой словарь"
assert len(c.requests) == 4, "В истории четыре запроса"
assert c.requests[0].method == "GET" and c.requests[0].POST == {}, "У GET-запроса пустой POST"
assert c.requests[2].method == "POST" and c.requests[2].user == "anna", "В истории хранится пользователь"
d = TestClient(view)
assert d.requests == [], "У каждого клиента своя история"
--- solution
from types import SimpleNamespace

class TestClient:
    def __init__(self, view):
        self.view = view
        self.requests = []

    def _send(self, method, path, data, user):
        request = SimpleNamespace(method=method, path=path, user=user, POST=data or {})
        self.requests.append(request)
        return self.view(request)

    def get(self, path, user=None):
        return self._send("GET", path, None, user)

    def post(self, path, data=None, user=None):
        return self._send("POST", path, data, user)
--- hint
Удобно сделать общий приватный метод `_send`. Для запроса подойдёт `types.SimpleNamespace(method=..., path=..., user=..., POST=...)`. Не используй изменяемое значение `{}` по умолчанию в сигнатуре: `data=None`, а внутри `data or {}`.
```

```exercise
# Проверка страниц на статусы
Напиши функцию `check_pages(view, cases)`. `cases` — список кортежей `(request, expected_status)`. Функция вызывает `view(request)` для каждого, берёт `response["status"]` и собирает все несовпадения. Возвращает список строк вида `"#2: ожидалось 404, получено 200"`, где число — номер случая с единицы. Если все случаи прошли, возвращает пустой список. Если представление бросило исключение, в списке должна быть строка `"#N: исключение ИмяКласса"`, а остальные случаи проверяются дальше.
--- starter
def check_pages(view, cases):
    return ["не проверено"]
--- tests
def view(request):
    if request == "boom":
        raise KeyError("x")
    return {"status": {"/": 200, "/admin/": 302}.get(request, 404)}

assert check_pages(view, [("/", 200), ("/admin/", 302), ("/nope/", 404)]) == [], "Все случаи верны → пустой список"
r = check_pages(view, [("/", 200), ("/admin/", 200), ("/nope/", 404), ("/", 404)])
assert r == ["#2: ожидалось 200, получено 302", "#4: ожидалось 404, получено 200"], "Нумерация с единицы, формат сообщений"
r = check_pages(view, [("boom", 200), ("/", 200)])
assert r == ["#1: исключение KeyError"], "Исключение попадает в отчёт, проверка идёт дальше"
assert check_pages(view, []) == [], "Нет случаев — нет ошибок"
--- solution
def check_pages(view, cases):
    problems = []
    for number, (request, expected) in enumerate(cases, start=1):
        try:
            status = view(request)["status"]
        except Exception as e:
            problems.append(f"#{number}: исключение {type(e).__name__}")
            continue
        if status != expected:
            problems.append(f"#{number}: ожидалось {expected}, получено {status}")
    return problems
--- hint
Используй `enumerate(cases, start=1)`, вызов `view` оберни в `try/except Exception`, а имя класса исключения возьми через `type(e).__name__`.
```
