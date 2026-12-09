---
title: "Как устроен HTTP"
xp: 25
minutes: 14
---

Когда ты открываешь сайт, браузер не «скачивает интернет»: он отправляет **запрос** на чужой компьютер и получает **ответ**. Правила этой переписки называются **HTTP**. Тот, кто спрашивает, — **клиент** (браузер, мобильное приложение, твой скрипт). Тот, кто отвечает, — **сервер**. Django и FastAPI, которые ждут тебя впереди, занимаются именно этим: принимают HTTP-запросы и формируют ответы.

## Путь запроса

Что происходит между вводом адреса и появлением страницы:

```flow
Браузер | разбирает адрес `https://shop.example.com/catalog` и вычленяет хост
DNS | переводит имя `shop.example.com` в IP-адрес сервера
Соединение | для `https` договаривается о шифровании (TLS)
Сервер | получает `GET /catalog HTTP/1.1` и готовит страницу
Ответ | `200 OK`, заголовки и тело (HTML)
Браузер | читает ответ и рисует страницу
```

## Из чего состоит URL

Адрес — это не просто строка, у него есть части. В стандартной библиотеке есть готовый разборщик:

```python
from urllib.parse import urlsplit, parse_qs

url = "https://shop.example.com:443/catalog/books?genre=fantasy&page=2#reviews"
parts = urlsplit(url)

print("Протокол:", parts.scheme)
print("Хост:", parts.hostname)
print("Порт:", parts.port)
print("Путь:", parts.path)
print("Параметры:", parts.query)
print("Якорь:", parts.fragment)
print(parse_qs(parts.query))
```

- **Протокол**: `http` или `https` (то же самое, но с шифрованием).
- **Хост**: какой сервер нужен.
- **Путь**: что именно на сервере.
- **Query-параметры** после `?`: уточнения вроде фильтра или номера страницы.
- **Якорь** после `#`: остаётся в браузере и на сервер не отправляется.

`parse_qs` кладёт значения в списки, потому что параметр может повторяться: `?tag=a&tag=b`.

```predict
from urllib.parse import urlsplit, parse_qs

parts = urlsplit("/search?tag=a&tag=b&q=#top")
print(parts.path, parse_qs(parts.query))
print(repr(parts.fragment))
--- explain
Параметр `tag` повторяется, поэтому его значения собраны в список. Параметр `q` пустой, и `parse_qs` по умолчанию такие параметры отбрасывает. Якорь `top` лежит отдельно в `fragment` (без `#`).
```

## Как выглядит запрос

HTTP — это обычный текст. Первая строка называет **метод**, путь и версию протокола, дальше идут **заголовки** `Имя: значение`, пустая строка и (не всегда) **тело**:

```python
request = (
    "POST /login HTTP/1.1\n"
    "Host: example.com\n"
    "Content-Type: application/json\n"
    "\n"
    '{"user": "anna", "password": "secret"}'
)

head, body = request.split("\n\n", 1)
first_line, *header_lines = head.split("\n")

print("Первая строка:", first_line)
for line in header_lines:
    name, value = line.split(": ", 1)
    print("Заголовок:", name, "=", value)
print("Тело:", body)
```

В настоящем HTTP строки разделяются парой символов `\r\n`, здесь для простоты мы пишем `\n`.

## Методы: что мы хотим сделать

| Метод | Смысл |
|---|---|
| `GET` | получить данные, ничего не меняя |
| `POST` | создать что-то или отправить данные на обработку |
| `PUT` | заменить ресурс целиком |
| `PATCH` | изменить часть ресурса |
| `HEAD` | как `GET`, но только заголовки, без тела |
| `DELETE` | удалить |

```warn
Параметры из URL остаются в истории браузера и в логах сервера. Пароли и токены не передают в адресе: для них есть тело запроса и заголовки, и всё это только по `https`.
```

## Ответ и коды состояния

Ответ устроен похоже: строка статуса, заголовки, пустая строка, тело. Главное в нём — трёхзначный **код**. По первой цифре сразу понятно, что произошло:

- `2xx` — успех (`200 OK`, `201 Created`);
- `3xx` — перенаправление (`301`, `302`);
- `4xx` — ошибка клиента (`400` неверный запрос, `401` не авторизован, `403` запрещено, `404` не найдено);
- `5xx` — ошибка сервера (`500`, `503`).

Названия кодов уже есть в модуле `http`:

```python
from http import HTTPStatus

for code in [200, 201, 301, 404, 500]:
    print(code, HTTPStatus(code).phrase)
```

## Игрушечный сервер

Настоящий сервер слушает сеть, но его суть — это функция «запрос на входе, ответ на выходе». Напишем такую на словаре:

```python
PAGES = {"/": "Главная", "/about": "О нас"}

def server(method, path):
    if method != "GET":
        return 405, "Метод не поддерживается"
    if path not in PAGES:
        return 404, "Страница не найдена"
    return 200, PAGES[path]

print(server("GET", "/"))
print(server("GET", "/secret"))
print(server("DELETE", "/about"))
```

```predict
PAGES = {"/": "Главная", "/about": "О нас"}

def server(method, path):
    if method != "GET":
        return 405, "Метод не поддерживается"
    if path not in PAGES:
        return 404, "Страница не найдена"
    return 200, PAGES[path]

print(server("get", "/about"))
print(server("GET", "/about/"))
--- explain
Методы в HTTP чувствительны к регистру, и `"get"` не равно `"GET"`: сервер отвечает `405`, не дойдя до проверки пути. Во втором вызове метод верный, но ключа `"/about/"` (со слешем) в словаре нет, поэтому `404`.
```

HTTP **не запоминает** клиента: каждый запрос самостоятельный. Чтобы сервер узнал тебя снова, клиент каждый раз присылает метку — cookie или токен в заголовке:

```python
SESSIONS = {"abc123": "Анна"}

def profile(headers):
    token = headers.get("Authorization")
    if token not in SESSIONS:
        return 401, "Кто вы?"
    return 200, f"Привет, {SESSIONS[token]}!"

print(profile({}))
print(profile({"Authorization": "abc123"}))
```

```info
Имена заголовков нечувствительны к регистру: `Content-Type` и `content-type` — одно и то же. Поэтому при разборе их удобно приводить к нижнему регистру.
```

```quiz
? Какая часть адреса `https://site.com/docs?lang=ru#install` не отправляется на сервер?
- `/docs`
- `lang=ru`
+ `install`
> Якорь после `#` нужен только браузеру, чтобы прокрутить страницу к нужному месту.
```

```quiz
? Сервер ответил кодом `503`. Где проблема?
+ На стороне сервера
- Клиент написал неверный адрес
- Это успешный ответ
> Коды `5xx` означают, что запрос мог быть правильным, но сервер не смог его обработать.
```

```order
# Разбор запроса по частям
Собери программу, которая отделяет заголовки от тела, берёт первую строку запроса и печатает метод и адрес.
--- lines
request = "GET /a?x=1 HTTP/1.1\nHost: site.com\n\n"
head, body = request.split("\n\n", 1)
first_line, *headers = head.split("\n")
method, target, version = first_line.split()
print(method, target)
--- explain
Сначала отделяем голову запроса от тела по пустой строке, потом выделяем из головы первую строку (остальное — заголовки) и только после этого разбираем первую строку на три части.
```

```exercise
# Расшифровка кода
Напиши функцию `status_category(code)`, которая по коду возвращает: `"информация"` (100–199), `"успех"` (200–299), `"перенаправление"` (300–399), `"ошибка клиента"` (400–499), `"ошибка сервера"` (500–599). Для остальных чисел верни `"неизвестно"`.
--- starter
def status_category(code):
    pass
--- tests
assert status_category(200) == "успех", "200 → 'успех'"
assert status_category(299) == "успех", "299 → 'успех'"
assert status_category(101) == "информация", "101 → 'информация'"
assert status_category(302) == "перенаправление", "302 → 'перенаправление'"
assert status_category(404) == "ошибка клиента", "404 → 'ошибка клиента'"
assert status_category(500) == "ошибка сервера", "500 → 'ошибка сервера'"
assert status_category(600) == "неизвестно", "600 → 'неизвестно'"
assert status_category(42) == "неизвестно", "42 → 'неизвестно'"
--- solution
def status_category(code):
    names = {
        1: "информация",
        2: "успех",
        3: "перенаправление",
        4: "ошибка клиента",
        5: "ошибка сервера",
    }
    return names.get(code // 100, "неизвестно")
--- hint
Первую цифру трёхзначного кода даёт `code // 100`. Дальше пригодится словарь или цепочка `if`.
```

```exercise
# Разбор первой строки запроса
Напиши функцию `parse_request_line(line)`. На входе строка вида `GET /search?q=python&page=2 HTTP/1.1`. Верни словарь с ключами `"method"`, `"path"` (без параметров) и `"params"` (словарь параметров, значения — строки). Если параметров нет, `"params"` — пустой словарь. Повторяющихся параметров не будет.
--- starter
def parse_request_line(line):
    return {"method": "", "path": "", "params": {}}
--- tests
assert parse_request_line("GET /search?q=python&page=2 HTTP/1.1") == {"method": "GET", "path": "/search", "params": {"q": "python", "page": "2"}}, "Метод, путь и два параметра"
assert parse_request_line("DELETE /users/7 HTTP/1.1") == {"method": "DELETE", "path": "/users/7", "params": {}}, "Без параметров params пустой"
assert parse_request_line("GET / HTTP/1.1") == {"method": "GET", "path": "/", "params": {}}, "Корневой путь"
assert parse_request_line("GET /a?x=1 HTTP/1.1")["params"] == {"x": "1"}, "Один параметр, значение — строка"
--- solution
from urllib.parse import urlsplit, parse_qs

def parse_request_line(line):
    method, target, version = line.split()
    parts = urlsplit(target)
    params = {key: values[0] for key, values in parse_qs(parts.query).items()}
    return {"method": method, "path": parts.path, "params": params}
--- hint
Раздели строку через `split()` на три части. Вторую разбери с помощью `urlsplit` и `parse_qs`, а из каждого списка значений возьми первый элемент.
```

```exercise
# Разбор ответа сервера
Напиши функцию `parse_response(text)`. Текст ответа: строка статуса (`HTTP/1.1 404 Not Found`), заголовки `Имя: значение`, пустая строка, тело. Разделитель строк — `\n`. Верни кортеж `(код, заголовки, тело)`: код — число, заголовки — словарь с именами в нижнем регистре, тело — строка (может быть пустой и может содержать пустые строки).
--- starter
def parse_response(text):
    return 0, {}, ""
--- tests
r = "HTTP/1.1 200 OK\nContent-Type: text/html\nContent-Length: 5\n\nhello"
assert parse_response(r) == (200, {"content-type": "text/html", "content-length": "5"}, "hello"), "Обычный ответ 200"
assert parse_response("HTTP/1.1 404 Not Found\nX-ID: 9\n\n") == (404, {"x-id": "9"}, ""), "404 с пустым телом"
assert parse_response("HTTP/1.1 200 OK\nA: b\n\nline1\n\nline2")[2] == "line1\n\nline2", "Пустые строки внутри тела сохраняются"
assert parse_response("HTTP/1.1 302 Found\nLocation: https://a.com/x: y\n\n")[1] == {"location": "https://a.com/x: y"}, "Двоеточия внутри значения не ломают разбор"
--- solution
def parse_response(text):
    head, body = text.split("\n\n", 1)
    status_line, *lines = head.split("\n")
    code = int(status_line.split()[1])
    headers = {}
    for line in lines:
        name, value = line.split(": ", 1)
        headers[name.lower()] = value
    return code, headers, body
--- hint
Сначала `text.split("\n\n", 1)` отделит тело. Заголовки тоже дели с ограничением: `split(": ", 1)`.
```

```exercise
# Мини-сервер сайта
Напиши функцию `handle(method, url, pages)`, где `pages` — словарь «путь → содержимое». Верни кортеж `(код, тело)` по правилам:

- метод не `GET` и не `HEAD` — `(405, "")`;
- параметры после `?` на выбор страницы не влияют;
- страницы нет — `(404, "")`;
- для `GET` — `(200, содержимое)`;
- для `HEAD` — `(200, "")`: тот же статус, но без тела;
- если путь заканчивается на `/` и это не сам `/`, верни `(301, путь_без_слеша)`.
--- starter
def handle(method, url, pages):
    return 200, ""
--- tests
site = {"/": "home", "/blog": "posts"}
assert handle("GET", "/", site) == (200, "home"), "GET / → главная"
assert handle("GET", "/blog?page=3", site) == (200, "posts"), "Параметры не мешают найти страницу"
assert handle("HEAD", "/blog", site) == (200, ""), "HEAD → 200 без тела"
assert handle("GET", "/nope", site) == (404, ""), "Неизвестный путь → 404"
assert handle("HEAD", "/nope", site) == (404, ""), "HEAD на неизвестный путь → 404"
assert handle("POST", "/blog", site) == (405, ""), "POST → 405"
assert handle("GET", "/blog/", site) == (301, "/blog"), "Лишний слеш → 301 на путь без слеша"
assert handle("GET", "/x", {"/x": "other"}) == (200, "other"), "Страницы берутся из переданного словаря"
--- solution
def handle(method, url, pages):
    if method not in ("GET", "HEAD"):
        return 405, ""
    path = url.split("?")[0]
    if path != "/" and path.endswith("/"):
        return 301, path.rstrip("/")
    if path not in pages:
        return 404, ""
    if method == "HEAD":
        return 200, ""
    return 200, pages[path]
--- hint
Проверяй по порядку с ранними `return`: метод, затем отрежь параметры (`url.split("?")[0]`), затем слеш на конце, затем наличие страницы.
```
