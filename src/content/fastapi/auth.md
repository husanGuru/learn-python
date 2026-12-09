---
title: "Авторизация: OAuth2 и JWT"
xp: 40
minutes: 25
---

Почти любому API надо знать, кто к нему обращается. Тут два разных вопроса:

- **Аутентификация**: «кто ты?» (логин и пароль, токен);
- **Авторизация**: «что тебе можно?» (роли, права).

Типичная схема для API выглядит так:

```flow
Клиент | отправляет логин и пароль на `POST /token`
Сервер | сверяет хеш пароля и выдаёт **токен** (обычно JWT) со сроком жизни
Клиент (дальше) | присылает заголовок `Authorization: Bearer <токен>`
get_current_user | зависимость проверяет подпись и срок `exp`, находит пользователя
Обработчик | получает пользователя и отвечает; нет токена даёт `401`, нет прав — `403`
```

Это и есть поток **OAuth2 Password Flow**, который FastAPI поддерживает из коробки. Но чтобы не воспринимать токены как магию, сначала разберём их своими руками.

## Пароли: хранить только хеш

Пароль в базе в открытом виде хранить нельзя: утечка базы раскроет все аккаунты. Хранят **хеш** с «солью» (случайной добавкой, чтобы одинаковые пароли давали разные хеши).

```python
import hashlib
import hmac
import os

def hash_password(password, salt=None):
    salt = salt or os.urandom(8).hex()
    digest = hmac.new(salt.encode(), password.encode(), hashlib.sha256).hexdigest()
    for _ in range(1000):  # замедляем перебор
        digest = hashlib.sha256(digest.encode()).hexdigest()
    return f"{salt}${digest}"

def verify_password(password, stored):
    salt, _ = stored.split("$")
    return hmac.compare_digest(hash_password(password, salt), stored)

stored = hash_password("qwerty123")
print(stored)
print(verify_password("qwerty123", stored))
print(verify_password("qwerty124", stored))
print(hash_password("qwerty123") == stored)
```

Хеш нельзя «развернуть» обратно: можно только хешировать введённый пароль и сравнить. `hmac.compare_digest` сравнивает за постоянное время, чтобы нельзя было подбирать значение по времени ответа.

```info
В боевом коде не изобретай это сам: настоящие алгоритмы (PBKDF2, bcrypt, Argon2) специально сделаны медленными и памятливыми. У нас упрощённая версия для понимания принципа. В реальном проекте используй `pwdlib` с Argon2 (его рекомендует документация FastAPI) или `bcrypt`.
```

## Что внутри JWT

**JWT** (JSON Web Token) — строка из трёх частей через точку: `заголовок.данные.подпись`. Первые две части — просто JSON в кодировке base64url. Подпись — HMAC-SHA256 от первых двух частей с секретным ключом. Соберём настоящий токен:

```python
import base64
import hashlib
import hmac
import json

def b64e(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def sign(payload, secret):
    header = b64e(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    body = b64e(json.dumps(payload).encode())
    sig = hmac.new(secret.encode(), f"{header}.{body}".encode(), hashlib.sha256).digest()
    return f"{header}.{body}.{b64e(sig)}"

token = sign({"sub": "anna", "role": "admin"}, "my-secret")
print(token)
print(len(token.split(".")))
```

Это формат, который читает любая JWT-библиотека (в том числе PyJWT).

```warn
Данные в JWT не зашифрованы! Любой может декодировать вторую часть и прочитать её. Подпись защищает только от подделки. Не клади в токен пароли и секреты.
```

```predict
import base64, json

body = base64.urlsafe_b64encode(json.dumps({"sub": "anna", "role": "user"}).encode()).decode()
print(json.loads(base64.urlsafe_b64decode(body))["role"])
--- explain
Содержимое JWT закодировано, а не зашифровано: любой, кто увидел токен, декодирует его без ключа и прочитает `user`. Подпись не прячет данные, а только мешает их незаметно изменить.
```

## Проверка подписи

Принятый токен нельзя использовать, пока не проверена подпись: пересчитываем её и сравниваем с присланной.

```python
import base64
import hashlib
import hmac
import json

def b64e(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def b64d(text):
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))

def sign(payload, secret):
    header = b64e(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    body = b64e(json.dumps(payload).encode())
    sig = hmac.new(secret.encode(), f"{header}.{body}".encode(), hashlib.sha256).digest()
    return f"{header}.{body}.{b64e(sig)}"

def verify(token, secret):
    try:
        header, body, sig = token.split(".")
    except ValueError:
        raise ValueError("неверный формат токена")
    expected = hmac.new(secret.encode(), f"{header}.{body}".encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(b64e(expected).encode(), sig.encode()):
        raise ValueError("подпись не совпала")
    return json.loads(b64d(body))

token = sign({"sub": "anna", "role": "user"}, "my-secret")
print(verify(token, "my-secret"))

# злоумышленник подменяет роль, но не знает секрета
header, body, sig = token.split(".")
fake_body = b64e(json.dumps({"sub": "anna", "role": "admin"}).encode())
for bad in (f"{header}.{fake_body}.{sig}", token):
    try:
        print(verify(bad, "другой-секрет"))
    except ValueError as e:
        print("отказ:", e)
```

Подмена данных ломает подпись, а без секрета правильную не посчитать. Вся безопасность держится на том, что секрет остаётся секретом.

## Срок жизни токена

Украденный токен вечно действовать не должен, поэтому в данные добавляют `exp` (время истечения в секундах Unix-времени) и проверяют его при каждом запросе.

```python
import base64, hashlib, hmac, json, time

def b64e(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def b64d(text):
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))

def create_token(sub, secret, ttl, now=None):
    now = time.time() if now is None else now
    header = b64e(b'{"alg":"HS256","typ":"JWT"}')
    body = b64e(json.dumps({"sub": sub, "exp": now + ttl}).encode())
    sig = hmac.new(secret.encode(), f"{header}.{body}".encode(), hashlib.sha256).digest()
    return f"{header}.{body}.{b64e(sig)}"

def decode_token(token, secret, now=None):
    now = time.time() if now is None else now
    header, body, sig = token.split(".")
    expected = hmac.new(secret.encode(), f"{header}.{body}".encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(b64e(expected).encode(), sig.encode()):
        raise ValueError("подпись не совпала")
    payload = json.loads(b64d(body))
    if now >= payload["exp"]:
        raise ValueError("токен просрочен")
    return payload

t = create_token("anna", "s3cret", ttl=60, now=1000)
print(decode_token(t, "s3cret", now=1030))
try:
    decode_token(t, "s3cret", now=1061)
except ValueError as e:
    print("отказ:", e)
```

Время мы передаём параметром `now`, чтобы пример был воспроизводимым. Тесты со «временем в параметре» гораздо проще, чем с `sleep`.

## Секрет живёт в окружении, а не в коде

```python
import os

os.environ["SECRET_KEY"] = "из-окружения"   # обычно задаётся снаружи: export SECRET_KEY=...
os.environ["TOKEN_TTL_MINUTES"] = "30"

class Settings:
    secret_key = os.environ.get("SECRET_KEY")
    token_ttl = int(os.environ.get("TOKEN_TTL_MINUTES", "15"))
    debug = os.environ.get("DEBUG", "0") == "1"

print(Settings.secret_key, Settings.token_ttl, Settings.debug)
```

Секреты не коммитят в репозиторий. Во FastAPI для этого есть `pydantic-settings`, а в деплое переменные задаёт окружение.

## Так это выглядит во FastAPI

```python static
import os
from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jwt import InvalidTokenError
from pwdlib import PasswordHash

SECRET_KEY = os.environ["SECRET_KEY"]
ALGORITHM = "HS256"

password_hash = PasswordHash.recommended()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")
app = FastAPI()

def create_access_token(sub: str, minutes: int = 30) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    return jwt.encode({"sub": sub, "exp": exp}, SECRET_KEY, algorithm=ALGORITHM)

@app.post("/token")
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()]):
    user = fake_users_db.get(form.username)
    if user is None or not password_hash.verify(form.password, user["password_hash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Неверный логин или пароль")
    return {"access_token": create_access_token(user["username"]), "token_type": "bearer"}

def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]):
    credentials_error = HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        "Не удалось проверить токен",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except InvalidTokenError:
        raise credentials_error
    user = fake_users_db.get(payload.get("sub"))
    if user is None:
        raise credentials_error
    return user

CurrentUser = Annotated[dict, Depends(get_current_user)]

@app.get("/me")
def read_me(user: CurrentUser):
    return {"username": user["username"]}
```

`OAuth2PasswordBearer` делает две вещи: достаёт токен из заголовка `Authorization: Bearer ...` и добавляет в Swagger UI (`/docs`) кнопку Authorize. `jwt.decode` сам проверяет подпись и срок `exp`. Обрати внимание на `algorithms=[ALGORITHM]`: всегда указывай список разрешённых алгоритмов явно.

## get_current_user на чистом Python

Моделируем цепочку: заголовок, токен, пользователь, проверка роли. Ошибки HTTP заменим исключением со статусом.

```python
import base64, hashlib, hmac, json

SECRET = "s3cret"

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code

def b64e(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def b64d(text):
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))

def make_token(payload):
    body = b64e(json.dumps(payload).encode())
    return body + "." + b64e(hmac.new(SECRET.encode(), body.encode(), hashlib.sha256).digest())

USERS = {"anna": {"name": "anna", "role": "admin"}, "bob": {"name": "bob", "role": "user"}}

def get_current_user(authorization):
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPError(401, "нужен заголовок Authorization: Bearer ...")
    body, _, sig = token.partition(".")
    good = b64e(hmac.new(SECRET.encode(), body.encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(good.encode(), sig.encode()):
        raise HTTPError(401, "плохой токен")
    user = USERS.get(json.loads(b64d(body)).get("sub"))
    if user is None:
        raise HTTPError(401, "пользователь не найден")
    return user

def admin_page(authorization):
    user = get_current_user(authorization)
    if user["role"] != "admin":
        raise HTTPError(403, "только для админов")
    return f"добро пожаловать, {user['name']}"

for header in ("Bearer " + make_token({"sub": "anna"}),
               "Bearer " + make_token({"sub": "bob"}),
               "Bearer мусор.подпись",
               None):
    try:
        print(admin_page(header))
    except HTTPError as e:
        print(e.status_code, e)
```

Обрати внимание на разные коды: **401**, когда мы не знаем, кто ты (нет или плохой токен), и **403**, когда знаем, но доступ запрещён.

```tip
Роли и права удобно оформлять как ещё одну зависимость: `def require_admin(user: CurrentUser)`, которая бросает 403. Тогда защита маршрута — это просто параметр `_: Annotated[dict, Depends(require_admin)]`.
```

```quiz
? Почему в базе хранят хеш пароля, а не сам пароль?
- Хеш занимает меньше места
+ Даже при утечке базы пароли нельзя просто прочитать
- Так пароль быстрее проверять
> Хеш необратим: сервер хеширует введённый пароль и сравнивает результаты. Утечка базы не раскрывает сами пароли.
```

```quiz
? Что даёт подпись JWT?
- Шифрует данные, чтобы их никто не прочитал
+ Позволяет обнаружить подмену данных: без секретного ключа верную подпись не посчитать
- Ограничивает число запросов
> Содержимое JWT читается любым желающим, а подпись гарантирует, что его не изменили.
```

```quiz
? Пользователь прислал корректный токен, но роль не `admin`, а маршрут только для админов. Какой статус вернуть?
- 401 Unauthorized
+ 403 Forbidden
- 404 Not Found
> 401 означает «не удалось определить, кто ты». Здесь пользователь известен, но прав у него нет, и это 403.
```

```exercise
# Достаём токен из заголовка
Напиши `parse_bearer(header)`. Для строки вида `Bearer abc123` верни `abc123`. Слово `Bearer` может быть в любом регистре. Если заголовок пустой, `None`, схема другая (например, `Basic`) или токена нет, верни `None`. Лишние пробелы вокруг токена убери.
--- starter
def parse_bearer(header):
    return header
--- tests
assert parse_bearer("Bearer abc123") == "abc123", "Обычный случай"
assert parse_bearer("bearer xyz") == "xyz", "Регистр схемы не важен"
assert parse_bearer("BEARER t.o.k") == "t.o.k", "Токен с точками возвращается целиком"
assert parse_bearer("Bearer   spaced  ") == "spaced", "Лишние пробелы убираются"
assert parse_bearer("Basic abc123") is None, "Другая схема: None"
assert parse_bearer("Bearer") is None, "Токена нет: None"
assert parse_bearer("Bearer ") is None, "Пустой токен: None"
assert parse_bearer("") is None, "Пустая строка: None"
assert parse_bearer(None) is None, "None на входе: None"
--- solution
def parse_bearer(header):
    if not header:
        return None
    scheme, _, token = header.partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token:
        return None
    return token
--- hint
`header.partition(" ")` разделит схему и остаток. Проверь `scheme.lower() == "bearer"`, а у остатка вызови `.strip()` и убедись, что он не пустой.
```

```exercise
# Хеширование паролей
Напиши `hash_password(password, salt=None)` и `verify_password(password, stored)`. Хеш считай как `hmac.new(соль, пароль, hashlib.sha256).hexdigest()` (соль и пароль в байтах), результат храни строкой `"соль$хеш"`. Если `salt` не передана, сгенерируй случайную, например `os.urandom(8).hex()`. `verify_password` должна сравнивать через `hmac.compare_digest`.
--- starter
import hashlib
import hmac
import os

def hash_password(password, salt=None):
    return password

def verify_password(password, stored):
    return False
--- tests
s1 = hash_password("qwerty")
s2 = hash_password("qwerty")
assert "qwerty" not in s1, "Пароль не должен лежать в открытом виде"
assert s1.count("$") == 1, "Формат: соль$хеш"
assert s1 != s2, "Соль случайная: два хеша одного пароля различаются"
assert verify_password("qwerty", s1) is True, "Верный пароль проходит"
assert verify_password("qwerty", s2) is True, "Верный пароль проходит и для второго хеша"
assert verify_password("Qwerty", s1) is False, "Другой регистр: отказ"
assert verify_password("", s1) is False, "Пустой пароль: отказ"
assert hash_password("a", salt="fixed") == hash_password("a", salt="fixed"), "С одной солью результат одинаков"
assert hash_password("a", salt="fixed").startswith("fixed$"), "Переданная соль идёт в начале"
assert verify_password("пароль-юникод", hash_password("пароль-юникод")) is True, "Юникод поддерживается"
assert "compare_digest" in _code, "Сравнивай через hmac.compare_digest"
--- solution
import hashlib
import hmac
import os

def hash_password(password, salt=None):
    salt = salt or os.urandom(8).hex()
    digest = hmac.new(salt.encode(), password.encode(), hashlib.sha256).hexdigest()
    return f"{salt}${digest}"

def verify_password(password, stored):
    salt = stored.split("$")[0]
    return hmac.compare_digest(hash_password(password, salt), stored)
--- hint
В `verify_password` достань соль из `stored` (всё до `$`), перехешируй пароль с этой солью и сравни результат со `stored`.
```

```exercise
# Токен с подписью и сроком
Напиши `create_token(sub, secret, ttl, now)` и `decode_token(token, secret, now)`. Токен состоит из двух частей `данные.подпись`: данные — JSON `{"sub": sub, "exp": now + ttl}` в `base64.urlsafe_b64encode` (без изменений, можно с `=`), подпись — hex от `hmac.new(secret, данные, sha256)`. `decode_token` возвращает словарь с данными. Любой неверный токен (другое число частей, чужая подпись, подмена данных) должен давать `ValueError`. Если `now >= exp`, выбрось `ValueError` с текстом, содержащим слово `expired`; для остальных ошибок этого слова в тексте быть не должно.
--- starter
import base64
import hashlib
import hmac
import json

def create_token(sub, secret, ttl, now):
    return ""

def decode_token(token, secret, now):
    return {}
--- tests
import base64, json

t = create_token("anna", "key", 60, now=1000)
assert decode_token(t, "key", now=1000) == {"sub": "anna", "exp": 1060}, "Токен раскрывается в данные"
assert decode_token(t, "key", now=1059)["sub"] == "anna", "За секунду до истечения токен ещё годен"

def fails(token, secret, now, word=None):
    try:
        decode_token(token, secret, now)
    except ValueError as e:
        return word is None or word in str(e)
    return False

assert fails(t, "key", 1060, "expired"), "now == exp: токен просрочен, в тексте слово expired"
assert fails(t, "key", 5000, "expired"), "Давно просроченный токен"
assert fails(t, "other", 1000), "Другой секрет: ValueError"
assert not fails(t, "other", 1000, "expired"), "Ошибка подписи не должна называться expired"

data, sig = t.split(".")
evil = base64.urlsafe_b64encode(json.dumps({"sub": "anna", "exp": 10**9}).encode()).decode()
assert fails(evil + "." + sig, "key", 1000), "Подмена данных ломает подпись"
assert fails("мусор", "key", 1000), "Одна часть: ValueError"
assert fails("a.b.c", "key", 1000), "Три части: ValueError"
assert fails("", "key", 1000), "Пустая строка: ValueError"
t2 = create_token("bob", "key", 10, now=0)
assert t2 != t, "Разные пользователи дают разные токены"
--- solution
import base64
import hashlib
import hmac
import json

def _sig(data, secret):
    return hmac.new(secret.encode(), data.encode(), hashlib.sha256).hexdigest()

def create_token(sub, secret, ttl, now):
    data = base64.urlsafe_b64encode(json.dumps({"sub": sub, "exp": now + ttl}).encode()).decode()
    return f"{data}.{_sig(data, secret)}"

def decode_token(token, secret, now):
    parts = token.split(".")
    if len(parts) != 2:
        raise ValueError("неверный формат")
    data, sig = parts
    if not hmac.compare_digest(_sig(data, secret).encode(), sig.encode()):
        raise ValueError("подпись не совпала")
    try:
        payload = json.loads(base64.urlsafe_b64decode(data.encode()))
    except Exception:
        raise ValueError("повреждены данные")
    if now >= payload["exp"]:
        raise ValueError("token expired")
    return payload
--- hint
Сначала проверь формат (`split(".")` даёт ровно две части), потом подпись, и только потом читай данные и сравнивай `now` с `exp`. Так подделанный токен не дойдёт до проверки срока.
```

```exercise bug
# Баг: перепутаны 401 и 403
Функция `check_access(user, required_role)` решает, пустить ли пользователя. Если пользователь не определён (`None`, токен не пришёл или плохой), нужно вернуть `401`. Если определён, но роль не подходит, — `403`. Если всё в порядке — `200`. Роль `"admin"` проходит на любой маршрут. Сейчас коды перепутаны, а админ не проходит на маршруты других ролей. Исправь.
--- starter
def check_access(user, required_role):
    if user is None:
        return 403
    if user["role"] != required_role:
        return 401
    return 200
--- tests
anna = {"name": "anna", "role": "admin"}
bob = {"name": "bob", "role": "user"}
assert check_access(None, "user") == 401, "Нет пользователя: 401"
assert check_access(None, "admin") == 401, "Нет пользователя на админском маршруте: тоже 401"
assert check_access(bob, "admin") == 403, "Пользователь без прав: 403"
assert check_access(bob, "user") == 200, "Роль совпала: 200"
assert check_access(anna, "admin") == 200, "Админ на админском маршруте: 200"
assert check_access(anna, "user") == 200, "Админ проходит и на пользовательский маршрут"
assert check_access({"name": "x", "role": "guest"}, "user") == 403, "Гость на маршруте для user: 403"
--- solution
def check_access(user, required_role):
    if user is None:
        return 401
    if user["role"] != required_role and user["role"] != "admin":
        return 403
    return 200
--- hint
401 означает «не знаю, кто ты», 403 — «знаю, но нельзя». Для админа добавь исключение в проверку роли.
```

```exercise
# Проверка доступа
Класс `HTTPError(status_code, detail)` и функции токена уже написаны. Реализуй `authenticate(header, users, secret, now, role=None)`. Алгоритм: из заголовка `Authorization` достань токен (схема `Bearer`, любой регистр); токен проверь через `decode_token`; по `sub` найди пользователя в словаре `users` и верни его. При любой проблеме с заголовком, токеном или отсутствии пользователя выбрось `HTTPError(401, ...)`. Если пользователь найден, но `role` указана и не совпадает с `user["role"]`, выбрось `HTTPError(403, ...)`.
--- starter
import base64
import hashlib
import hmac
import json

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code

def _sig(data, secret):
    return hmac.new(secret.encode(), data.encode(), hashlib.sha256).hexdigest()

def create_token(sub, secret, ttl, now):
    data = base64.urlsafe_b64encode(json.dumps({"sub": sub, "exp": now + ttl}).encode()).decode()
    return f"{data}.{_sig(data, secret)}"

def decode_token(token, secret, now):
    data, _, sig = token.partition(".")
    if not hmac.compare_digest(_sig(data, secret).encode(), sig.encode()):
        raise ValueError("bad signature")
    payload = json.loads(base64.urlsafe_b64decode(data.encode()))
    if now >= payload["exp"]:
        raise ValueError("expired")
    return payload

def authenticate(header, users, secret, now, role=None):
    pass
--- tests
users = {"anna": {"name": "anna", "role": "admin"}, "bob": {"name": "bob", "role": "user"}}
S = "k"

def status(header, role=None, now=100):
    try:
        authenticate(header, users, S, now, role)
    except HTTPError as e:
        return e.status_code
    return 200

good_anna = "Bearer " + create_token("anna", S, 50, 100)
good_bob = "Bearer " + create_token("bob", S, 50, 100)

assert authenticate(good_anna, users, S, 100) == users["anna"], "Возвращается пользователь из словаря"
assert authenticate(good_bob.replace("Bearer", "bearer"), users, S, 120)["name"] == "bob", "Схема в любом регистре"
assert status(good_anna, role="admin") == 200, "Админ проходит на админский маршрут"
assert status(good_bob, role="admin") == 403, "Обычный пользователь на админском маршруте: 403"
assert status(good_bob, role="user") == 200, "Роль совпадает: доступ есть"
assert status(None) == 401, "Нет заголовка: 401"
assert status("Basic abc") == 401, "Не Bearer: 401"
assert status("Bearer") == 401, "Нет токена: 401"
assert status(good_anna, now=500) == 401, "Просроченный токен: 401"
assert status("Bearer " + create_token("anna", "чужой", 50, 100)) == 401, "Токен с чужим секретом: 401"
assert status("Bearer " + create_token("ghost", S, 50, 100)) == 401, "Пользователь удалён или не существует: 401"
assert status("Bearer rubbish") == 401, "Мусор вместо токена: 401, а не падение"
--- solution
import base64
import hashlib
import hmac
import json

class HTTPError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code

def _sig(data, secret):
    return hmac.new(secret.encode(), data.encode(), hashlib.sha256).hexdigest()

def create_token(sub, secret, ttl, now):
    data = base64.urlsafe_b64encode(json.dumps({"sub": sub, "exp": now + ttl}).encode()).decode()
    return f"{data}.{_sig(data, secret)}"

def decode_token(token, secret, now):
    data, _, sig = token.partition(".")
    if not hmac.compare_digest(_sig(data, secret).encode(), sig.encode()):
        raise ValueError("bad signature")
    payload = json.loads(base64.urlsafe_b64decode(data.encode()))
    if now >= payload["exp"]:
        raise ValueError("expired")
    return payload

def authenticate(header, users, secret, now, role=None):
    scheme, _, token = (header or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPError(401, "нужен Bearer-токен")
    try:
        payload = decode_token(token.strip(), secret, now)
    except Exception:
        raise HTTPError(401, "плохой токен")
    user = users.get(payload.get("sub"))
    if user is None:
        raise HTTPError(401, "пользователь не найден")
    if role is not None and user["role"] != role:
        raise HTTPError(403, "недостаточно прав")
    return user
--- hint
Разбери заголовок через `partition(" ")`. Вызов `decode_token` оберни в `try/except Exception` и превращай любую ошибку в `HTTPError(401, ...)`. Роль проверяй в последнюю очередь.
```
