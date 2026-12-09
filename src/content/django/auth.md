---
title: "Пользователи и авторизация"
xp: 35
minutes: 25
---

Почти любому сайту нужно знать, **кто** к нему пришёл. Django приносит готовую систему `django.contrib.auth`: модель пользователя, безопасное хранение паролей, вход и выход, права и группы. Писать всё это самому не нужно, но понимать, как оно устроено, очень полезно.

Три слова, которые часто путают:

- **Аутентификация** — «кто ты?»: проверка логина и пароля.
- **Авторизация** (в смысле прав) — «что тебе можно?»: права и группы.
- **Сессия** — способ «запомнить» вошедшего между запросами, потому что HTTP сам ничего не помнит.

В браузере Django не работает, поэтому Django-код ниже показан как `static`, а идеи мы пробуем руками на чистом Python.

## Модель User

В `django.contrib.auth` есть модель `User` с полями `username`, `password`, `email`, `first_name`, `last_name`, `is_active`, `is_staff`, `is_superuser`. Создавать пользователей нужно через специальные методы, которые сами хешируют пароль:

```python static
from django.contrib.auth import get_user_model

User = get_user_model()

user = User.objects.create_user("anna", email="anna@example.com", password="s3cret-pass")
admin = User.objects.create_superuser("root", "root@example.com", "another-pass")

print(user.password)         # pbkdf2_sha256$870000$соль$хеш — не сам пароль!
print(user.check_password("s3cret-pass"))  # True
user.set_password("new-pass")
user.save()
```

```warn
Никогда не делай `User.objects.create(username=..., password="123")`: пароль сохранится открытым текстом, и войти не получится. Только `create_user()` или `set_password()`.
```

## Как хранятся пароли

Пароль нельзя хранить в открытом виде: при утечке базы все аккаунты окажутся взломаны. Вместо этого хранят **хеш** — результат необратимой функции. Чтобы одинаковые пароли давали разные хеши и не работали радужные таблицы, к ним добавляют случайную **соль**. Чтобы подбор был медленным, хеш считают много раз (**итерации**). Django по умолчанию использует PBKDF2-SHA256, и мы можем повторить его на `hashlib`:

```python
import hashlib
import hmac
import os

def pbkdf2(password, salt, iterations):
    """PBKDF2-HMAC-SHA256 (в браузерном Python нет hashlib.pbkdf2_hmac, поэтому есть запасной вариант)."""
    if hasattr(hashlib, "pbkdf2_hmac"):
        return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iterations)
    u = hmac.new(password.encode(), salt.encode() + b"\x00\x00\x00\x01", "sha256").digest()
    result = int.from_bytes(u, "big")
    for _ in range(iterations - 1):
        u = hmac.new(password.encode(), u, "sha256").digest()
        result ^= int.from_bytes(u, "big")
    return result.to_bytes(32, "big")

def make_hash(password, salt=None, iterations=1000):
    salt = salt or os.urandom(8).hex()
    digest = pbkdf2(password, salt, iterations)
    return f"pbkdf2_sha256${iterations}${salt}${digest.hex()}"

h1 = make_hash("secret")
h2 = make_hash("secret")
print(h1)
print("Один пароль, разные хеши:", h1 != h2)
```

Функция `pbkdf2` — это тот самый `hashlib.pbkdf2_hmac`; в браузерной сборке Python его нет, поэтому рядом лежит запасная реализация на `hmac` (в обычном Python она не понадобится). Формат `алгоритм$итерации$соль$хеш` — ровно как в Django. Проверка пароля: берём соль и число итераций из сохранённой строки, считаем хеш заново и сравниваем.

```python
import hashlib
import hmac

def pbkdf2(password, salt, iterations):
    """PBKDF2-HMAC-SHA256 (в браузерном Python нет hashlib.pbkdf2_hmac, поэтому есть запасной вариант)."""
    if hasattr(hashlib, "pbkdf2_hmac"):
        return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iterations)
    u = hmac.new(password.encode(), salt.encode() + b"\x00\x00\x00\x01", "sha256").digest()
    result = int.from_bytes(u, "big")
    for _ in range(iterations - 1):
        u = hmac.new(password.encode(), u, "sha256").digest()
        result ^= int.from_bytes(u, "big")
    return result.to_bytes(32, "big")

def make_hash(password, salt, iterations=1000):
    digest = pbkdf2(password, salt, iterations)
    return f"pbkdf2_sha256${iterations}${salt}${digest.hex()}"

def check_password(password, stored):
    algo, iterations, salt, _ = stored.split("$")
    candidate = make_hash(password, salt, int(iterations))
    return hmac.compare_digest(candidate, stored)

stored = make_hash("secret", "ab12cd34")
print(check_password("secret", stored))
print(check_password("Secret", stored))
```

`hmac.compare_digest` сравнивает строки за постоянное время, чтобы по скорости ответа нельзя было угадывать символы.

```predict
import hashlib

def h(password, salt):
    return hashlib.sha256((salt + password).encode()).hexdigest()

a, b = h("pw", "1"), h("pw", "2")
print(a == b, a == h("pw", "1"))
--- explain
Пароль один, но соли разные, поэтому хеши `a` и `b` различаются. Одинаковые пароль и соль дают тот же хеш, и именно так проверяют вход: соль берут из сохранённой строки и считают хеш заново.
```

```fact
Django периодически увеличивает число итераций PBKDF2 в новых версиях. Старые хеши при следующем входе пользователя автоматически пересчитываются с новыми параметрами.
```

## authenticate, login, logout

Вход в Django состоит из двух шагов. `authenticate()` проверяет логин и пароль и возвращает пользователя или `None`. `login()` кладёт пользователя в сессию: в cookie уходит идентификатор сессии, а на сервере хранится «идентификатор → данные».

```python static
from django.contrib.auth import authenticate, login, logout
from django.shortcuts import redirect, render

def login_view(request):
    if request.method == "POST":
        user = authenticate(
            request,
            username=request.POST["username"],
            password=request.POST["password"],
        )
        if user is not None:
            login(request, user)
            return redirect("profile")
        return render(request, "login.html", {"error": "Неверный логин или пароль"})
    return render(request, "login.html")

def logout_view(request):
    logout(request)
    return redirect("login")
```

```flow
Браузер | отправляет форму входа: `POST /login/` с логином и паролем
authenticate | находит пользователя и сверяет хеш пароля, иначе возвращает `None`
login | кладёт `user_id` в сессию и создаёт запись в `django_session`
Ответ | `302` на профиль и cookie `sessionid` со случайным токеном
Следующий запрос | браузер присылает cookie, `SessionMiddleware` находит сессию
request.user | `AuthenticationMiddleware` подставляет пользователя, `@login_required` пропускает
```

Идею сессий легко смоделировать словарём «токен → пользователь»:

```python
import secrets

USERS = {"anna": "pass1", "boris": "pass2"}
SESSIONS = {}  # токен -> имя пользователя

def authenticate(username, password):
    if USERS.get(username) == password:
        return username
    return None

def login(username):
    token = secrets.token_hex(8)
    SESSIONS[token] = username
    return token  # его браузер получит в cookie

def logout(token):
    SESSIONS.pop(token, None)

user = authenticate("anna", "pass1")
token = login(user)
print("Сессия:", SESSIONS[token])
logout(token)
print("После выхода:", SESSIONS.get(token))
print("Неверный пароль:", authenticate("anna", "oops"))
```

На практике по умолчанию сессии лежат в таблице `django_session`, а в cookie `sessionid` едет только случайный токен.

## request.user и @login_required

Благодаря middleware в каждом запросе есть `request.user`. Для гостя это `AnonymousUser` с `is_authenticated == False`. Закрыть страницу от гостей можно декоратором:

```python static
from django.contrib.auth.decorators import login_required
from django.contrib.auth.mixins import LoginRequiredMixin
from django.views.generic import ListView

@login_required
def profile(request):
    return render(request, "profile.html", {"user": request.user})

class OrderList(LoginRequiredMixin, ListView):
    model = Order

# settings.py
LOGIN_URL = "login"
LOGIN_REDIRECT_URL = "profile"
```

Неавторизованный посетитель будет перенаправлен на `LOGIN_URL` с параметром `?next=/profile/`, чтобы после входа вернуться на нужную страницу. Сам декоратор — обычная функция-обёртка, как в уроке про декораторы:

```python
from types import SimpleNamespace

def login_required(view):
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return {"status": 302, "location": "/login/?next=" + request.path}
        return view(request, *args, **kwargs)
    return wrapper

@login_required
def profile(request):
    return {"status": 200, "body": "Привет, " + request.user.username}

guest = SimpleNamespace(path="/profile/", user=SimpleNamespace(is_authenticated=False, username=""))
anna = SimpleNamespace(path="/profile/", user=SimpleNamespace(is_authenticated=True, username="anna"))

print(profile(guest))
print(profile(anna))
```

## Права и группы

У каждой модели автоматически появляются четыре права: `add_`, `change_`, `delete_` и `view_`. Их можно выдавать пользователю напрямую или через **группу**: например, группа «Редакторы» получает право менять статьи, и в неё добавляют людей. Суперпользователь имеет все права сразу.

```python static
from django.contrib.auth.decorators import permission_required
from django.contrib.auth.models import Group, Permission

editors, _ = Group.objects.get_or_create(name="Редакторы")
perm = Permission.objects.get(codename="change_article")
editors.permissions.add(perm)
anna.groups.add(editors)

anna.has_perm("blog.change_article")   # True (app_label.codename)

@permission_required("blog.change_article", raise_exception=True)
def edit_article(request, pk):
    ...
```

Модель прав в миниатюре — множества:

```python
GROUP_PERMS = {
    "editors": {"blog.change_article", "blog.view_article"},
    "readers": {"blog.view_article"},
}
USER_GROUPS = {"anna": ["editors"], "boris": ["readers"]}

def has_perm(username, perm):
    return any(perm in GROUP_PERMS[g] for g in USER_GROUPS.get(username, []))

print(has_perm("anna", "blog.change_article"))
print(has_perm("boris", "blog.change_article"))
print(has_perm("nobody", "blog.view_article"))
```

```tip
Выдавай права группам, а не людям по одному. Когда сотрудник меняет роль, достаточно сменить группу, а не вспоминать десять отдельных прав.
```

```quiz
? Что делает `authenticate(request, username=..., password=...)`?
- Входит на сайт и создаёт сессию
+ Проверяет пароль и возвращает пользователя или `None`
- Создаёт нового пользователя с таким паролем
> `authenticate` только проверяет учётные данные. Создаёт сессию уже `login()`.
```

```quiz
? Почему в базе хранят хеш пароля с солью, а не сам пароль?
- Хеш занимает меньше места
- Так пароль можно восстановить, если пользователь забыл его
+ При утечке базы пароли нельзя прочитать, а соль делает одинаковые пароли разными хешами
> Хеш необратим, соль защищает от радужных таблиц и сравнения хешей между пользователями.
```

```quiz
? Что произойдёт, если гость откроет страницу под `@login_required`?
- Увидит ошибку 404
+ Его перенаправят на `LOGIN_URL` с параметром `next`
- Страница откроется, но без данных пользователя
> Декоратор делает редирект на страницу входа и запоминает исходный адрес в `?next=`.
```

```exercise
# Хеш пароля
Напиши функцию `hash_password(password, salt, iterations=1000)`, которая возвращает строку формата `pbkdf2_sha256$итерации$соль$хеш`, где хеш — результат готовой функции `pbkdf2(password, salt, iterations)` (она есть в заготовке) в шестнадцатеричном виде. Затем напиши `verify_password(password, stored)`: она берёт соль и итерации из `stored` и сообщает, подходит ли пароль.
--- starter
import hashlib
import hmac

def pbkdf2(password, salt, iterations):
    # готовый помощник: PBKDF2-HMAC-SHA256, возвращает bytes
    if hasattr(hashlib, "pbkdf2_hmac"):
        return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iterations)
    u = hmac.new(password.encode(), salt.encode() + b"\x00\x00\x00\x01", "sha256").digest()
    result = int.from_bytes(u, "big")
    for _ in range(iterations - 1):
        u = hmac.new(password.encode(), u, "sha256").digest()
        result ^= int.from_bytes(u, "big")
    return result.to_bytes(32, "big")

def hash_password(password, salt, iterations=1000):
    pass

def verify_password(password, stored):
    pass
--- tests
h = hash_password("secret", "salt1")
assert isinstance(h, str) and h.startswith("pbkdf2_sha256$1000$salt1$"), "Строка начинается с 'pbkdf2_sha256$1000$salt1$'"
assert h == hash_password("secret", "salt1"), "Одинаковые данные дают одинаковый хеш"
assert h != hash_password("secret", "salt2"), "Другая соль даёт другой хеш"
assert "secret" not in h, "Сам пароль в строке быть не должен"
assert verify_password("secret", h) is True, "Верный пароль принимается"
assert verify_password("Secret", h) is False, "Неверный пароль отклоняется"
assert verify_password("", h) is False, "Пустой пароль отклоняется"
h2 = hash_password("пароль", "xyz", 50)
assert h2.split("$")[1] == "50", "Число итераций записано в строку"
assert verify_password("пароль", h2) is True, "Итерации берутся из сохранённой строки"
--- solution
import hashlib
import hmac

def pbkdf2(password, salt, iterations):
    """PBKDF2-HMAC-SHA256 (в браузерном Python нет hashlib.pbkdf2_hmac, поэтому есть запасной вариант)."""
    if hasattr(hashlib, "pbkdf2_hmac"):
        return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iterations)
    u = hmac.new(password.encode(), salt.encode() + b"\x00\x00\x00\x01", "sha256").digest()
    result = int.from_bytes(u, "big")
    for _ in range(iterations - 1):
        u = hmac.new(password.encode(), u, "sha256").digest()
        result ^= int.from_bytes(u, "big")
    return result.to_bytes(32, "big")

def hash_password(password, salt, iterations=1000):
    digest = pbkdf2(password, salt, iterations)
    return f"pbkdf2_sha256${iterations}${salt}${digest.hex()}"

def verify_password(password, stored):
    algo, iterations, salt, _ = stored.split("$")
    return hash_password(password, salt, int(iterations)) == stored
--- hint
Хеш: `pbkdf2(password, salt, iterations).hex()`. В `verify_password` разбери строку через `split("$")` и пересчитай хеш с теми же солью и итерациями.
```

```exercise
# Хранилище сессий
Напиши класс `SessionStore` с методами: `login(username)` возвращает новый уникальный токен (строку) и запоминает пользователя; `get_user(token)` возвращает имя или `None` для неизвестного токена; `logout(token)` удаляет сессию (для неизвестного токена ничего не делает).
--- starter
class SessionStore:
    pass
--- tests
s = SessionStore()
t1 = s.login("anna")
t2 = s.login("anna")
t3 = s.login("boris")
assert isinstance(t1, str) and t1, "Токен — непустая строка"
assert len({t1, t2, t3}) == 3, "Каждый вход даёт новый уникальный токен"
assert s.get_user(t1) == "anna", "По токену находится пользователь"
assert s.get_user(t3) == "boris", "Токен boris относится к boris"
assert s.get_user("fake") is None, "Неизвестный токен → None"
s.logout(t1)
assert s.get_user(t1) is None, "После выхода токен недействителен"
assert s.get_user(t2) == "anna", "Другая сессия anna не затронута"
s.logout("fake")
s2 = SessionStore()
assert s2.get_user(t3) is None, "Разные хранилища независимы"
--- solution
import secrets

class SessionStore:
    def __init__(self):
        self.sessions = {}

    def login(self, username):
        token = secrets.token_hex(8)
        self.sessions[token] = username
        return token

    def get_user(self, token):
        return self.sessions.get(token)

    def logout(self, token):
        self.sessions.pop(token, None)
--- hint
В `__init__` заведи словарь `self.sessions`. Токен можно сделать через `secrets.token_hex(8)`. Для безопасного удаления подойдёт `pop(token, None)`.
```

```exercise
# Декоратор login_required
Напиши декоратор `login_required(view)` для функции-представления `view(request)`. Если у `request` атрибут `user_name` равен `None` или пустой строке, верни словарь `{"status": 302, "location": "/login/?next=" + request.path}`. Иначе верни результат `view(request)`. Дополнительные позиционные аргументы тоже передавай дальше, а имя функции сохрани через `functools.wraps`.
--- starter
def login_required(view):
    return view
--- tests
from types import SimpleNamespace as R

@login_required
def secret(request, n=1):
    "Docstring"
    return {"status": 200, "body": request.user_name * n}

assert secret(R(user_name="anna", path="/p/")) == {"status": 200, "body": "anna"}, "Вошедший пользователь видит страницу"
assert secret(R(user_name=None, path="/p/")) == {"status": 302, "location": "/login/?next=/p/"}, "Гость → редирект на вход с next"
assert secret(R(user_name="", path="/a/b/")) == {"status": 302, "location": "/login/?next=/a/b/"}, "Пустое имя — тоже гость"
assert secret(R(user_name="ab", path="/"), 2)["body"] == "abab", "Дополнительные аргументы передаются дальше"
assert secret.__name__ == "secret", "Имя функции сохраняется (functools.wraps)"
assert secret.__doc__ == "Docstring", "Docstring сохраняется"
--- solution
from functools import wraps

def login_required(view):
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        if not request.user_name:
            return {"status": 302, "location": "/login/?next=" + request.path}
        return view(request, *args, **kwargs)
    return wrapper
--- hint
Внутри `login_required` определи `wrapper(request, *args, **kwargs)` с декоратором `@wraps(view)`. Проверь `if not request.user_name:` и верни редирект, иначе вызови `view`.
```

```exercise bug
# Баг: пароль сравнивается без хеша
В базе лежит строка `соль$хеш`, где хеш — это `sha256(соль + пароль)`. Функция `verify(stored, password)` должна сообщать, подходит ли введённый пароль. Сейчас она сравнивает пароль с сохранённой строкой напрямую, поэтому правильный пароль никогда не проходит. Исправь: возьми соль из `stored`, посчитай хеш с помощью `make_hash` и сравни безопасным способом.
--- starter
import hashlib
import hmac

def make_hash(password, salt):
    digest = hashlib.sha256((salt + password).encode()).hexdigest()
    return f"{salt}${digest}"

def verify(stored, password):
    return stored == password
--- tests
stored = make_hash("s3cret", "ab12")
assert verify(stored, "s3cret") is True, "Правильный пароль должен проходить"
assert verify(stored, "S3cret") is False, "Регистр важен"
assert verify(stored, "") is False, "Пустой пароль не подходит"
assert verify(stored, stored) is False, "Нельзя войти, предъявив сам хеш"
other = make_hash("s3cret", "zz99")
assert other != stored, "С другой солью хеш другой"
assert verify(other, "s3cret") is True, "Соль берётся из сохранённой строки"
assert verify(make_hash("пароль", "x"), "пароль") is True, "Не только латиница"
--- solution
import hashlib
import hmac

def make_hash(password, salt):
    digest = hashlib.sha256((salt + password).encode()).hexdigest()
    return f"{salt}${digest}"

def verify(stored, password):
    salt, _ = stored.split("$")
    return hmac.compare_digest(make_hash(password, salt), stored)
--- hint
Разбей `stored` по `$`, чтобы достать соль, затем посчитай `make_hash(password, salt)` и сравни результат со `stored` через `hmac.compare_digest`.
```

```exercise
# Проверка прав по группам
Напиши функцию `has_perm(user, perm, group_perms)`. `user` — словарь вида `{"name": "anna", "groups": ["editors"], "is_superuser": False, "is_active": True}`, `group_perms` — словарь «группа → множество прав». Правила: неактивный пользователь не имеет прав никогда (даже суперпользователь); суперпользователь имеет любое право; иначе право есть, если оно входит в права хотя бы одной из его групп. Неизвестные группы игнорируй.
--- starter
def has_perm(user, perm, group_perms):
    return False
--- tests
GP = {"editors": {"blog.change_article", "blog.view_article"}, "readers": {"blog.view_article"}}
anna = {"name": "anna", "groups": ["editors"], "is_superuser": False, "is_active": True}
boris = {"name": "boris", "groups": ["readers"], "is_superuser": False, "is_active": True}
assert has_perm(anna, "blog.change_article", GP) is True, "Редактор может менять статьи"
assert has_perm(boris, "blog.change_article", GP) is False, "Читатель не может менять"
assert has_perm(boris, "blog.view_article", GP) is True, "Читатель может смотреть"
both = {"name": "c", "groups": ["readers", "editors"], "is_superuser": False, "is_active": True}
assert has_perm(both, "blog.change_article", GP) is True, "Права объединяются по всем группам"
root = {"name": "root", "groups": [], "is_superuser": True, "is_active": True}
assert has_perm(root, "any.thing", GP) is True, "Суперпользователю можно всё"
off = dict(root, is_active=False)
assert has_perm(off, "any.thing", GP) is False, "Неактивному нельзя ничего"
ghost = {"name": "g", "groups": ["nope"], "is_superuser": False, "is_active": True}
assert has_perm(ghost, "blog.view_article", GP) is False, "Неизвестная группа не даёт прав"
nogroups = {"name": "n", "groups": [], "is_superuser": False, "is_active": True}
assert has_perm(nogroups, "blog.view_article", GP) is False, "Без групп прав нет"
--- solution
def has_perm(user, perm, group_perms):
    if not user["is_active"]:
        return False
    if user["is_superuser"]:
        return True
    return any(perm in group_perms.get(g, set()) for g in user["groups"])
--- hint
Сначала ранние `return` для неактивного и суперпользователя, потом `any(...)` по группам с `group_perms.get(g, set())`.
```
