---
title: "HTTP-клиенты: requests и httpx"
xp: 30
minutes: 15
---

Теперь встанем на другую сторону: не отвечаем на запросы, а **отправляем** их. Скрипт, который узнаёт курс валют, бот, который шлёт сообщения, интеграция с платёжным сервисом — всё это HTTP-клиенты. Самая популярная библиотека для них — `requests`, а её современный родственник `httpx` умеет ещё и `async`.

Обе ставятся через pip (`pip install requests httpx`). Из этого урока в сеть выйти не получится, поэтому код с настоящими запросами только показан, а запускать и тренироваться будем на фальшивом сервере.

## Путь запроса

Что происходит, когда скрипт вызывает `requests.get(...)`:

```flow
Скрипт | вызывает `requests.get(url, params=..., timeout=5)`
requests | собирает URL с закодированными параметрами и заголовки
Сеть | находит сервер по имени (DNS), открывает соединение, отправляет запрос
Сервер | обрабатывает запрос и возвращает код, заголовки и тело
Response | объект с `status_code`, `headers`, `text` и методом `json()`
Скрипт | проверяет код (`raise_for_status()`) и разбирает данные
```

## Первый запрос

```python static
import requests

response = requests.get("https://api.example.com/books/7", timeout=5)

print(response.status_code)               # 200
print(response.headers["Content-Type"])   # application/json
print(response.text)                      # тело строкой
print(response.json())                    # тело, разобранное из JSON
```

Объект ответа несёт всё, что ты уже знаешь по HTTP: код, заголовки и тело. Соберём его маленькую копию, чтобы увидеть, что внутри нет магии:

```python
import json

class Response:
    def __init__(self, status_code, text=""):
        self.status_code = status_code
        self.text = text

    @property
    def ok(self):
        return self.status_code < 400

    def json(self):
        return json.loads(self.text)

r = Response(200, '{"title": "Дюна"}')
print(r.ok, r.json()["title"])
print(Response(404).ok)
```

## Параметры, тело и заголовки

Не склеивай URL руками. Передай словари, а библиотека сама всё закодирует:

```python static
requests.get(
    "https://api.example.com/search",
    params={"q": "война и мир", "page": 2},
    headers={"Authorization": "Bearer МОЙ_ТОКЕН"},
    timeout=5,
)

requests.post(
    "https://api.example.com/books",
    json={"title": "Эмма"},   # превратится в JSON и получит нужный Content-Type
    timeout=5,
)
```

Вот что происходит с `params` под капотом — пробелы и кириллица кодируются:

```python
from urllib.parse import urlencode

params = {"q": "война и мир", "page": 2, "tags": ["a", "b"]}
print(urlencode(params, doseq=True))
```

```predict
from urllib.parse import urlencode

print(urlencode({"q": "a b", "ok": True, "page": None}))
--- explain
Пробел кодируется как `+`. `urlencode` не знает про «пустые» значения и просто превращает всё в строки: `True` в `"True"`, `None` в `"None"`. Поэтому параметры со значением `None` нужно убирать до вызова (в `requests` это делается автоматически, но в ручной сборке адреса надо помнить).
```

## Ошибки: их два вида

Первый вид: сервер ответил, но кодом `4xx` или `5xx`. Исключения при этом **не возникает**! Второй вид: ответа нет вовсе (нет сети, таймаут) — тогда вылетает исключение.

```python static
try:
    response = requests.get("https://api.example.com/books", timeout=5)
    response.raise_for_status()   # превращает 4xx/5xx в исключение
    books = response.json()
except requests.Timeout:
    print("Сервер думает слишком долго")
except requests.HTTPError as e:
    print("Сервер вернул ошибку:", e)
except requests.RequestException as e:
    print("Не удалось выполнить запрос:", e)
```

То же самое на фальшивом клиенте, который можно запустить:

```python
def fake_get(url):
    if "offline" in url:
        raise ConnectionError("нет сети")
    if url.endswith("/books"):
        return 200, ["Дюна", "Эмма"]
    return 404, None

for url in ["/books", "/nothing", "/offline"]:
    try:
        status, data = fake_get(url)
    except ConnectionError as error:
        print(url, "— запрос не дошёл:", error)
        continue
    print(url, "— ответ:", status, data)
```

```warn
Всегда указывай `timeout`. По умолчанию `requests` готов ждать ответа бесконечно, и программа может молча зависнуть.
```

## Повторные попытки

Сеть ненадёжна, а серверы иногда временно перегружены. Типичное решение — попробовать ещё раз:

```python
answers = [503, 503, 200]

def flaky_get():
    return answers.pop(0)

for attempt in range(1, 4):
    status = flaky_get()
    print("Попытка", attempt, "→", status)
    if status < 500:
        break
```

```predict
answers = [503, 404, 200]

for attempt in range(1, 4):
    status = answers.pop(0)
    if status < 500:
        break
print(attempt, status)
--- explain
Первая попытка вернула `503` (временная ошибка, повторяем). Вторая вернула `404`: это меньше 500, значит, повторять нечего, и цикл прерывается. До `200` дело не дошло.
```

Повторяют только то, что может измениться само: обрывы связи и `5xx`. Ошибка `404` от повтора никуда не денется. В настоящих проектах между попытками ещё делают паузу, каждый раз всё длиннее.

## Сессии и httpx

Если запросов к одному сервису много, используют сессию (клиент): она переиспользует соединение и хранит общие заголовки.

```python static
import httpx

with httpx.Client(base_url="https://api.example.com", timeout=5) as client:
    client.headers["Authorization"] = "Bearer МОЙ_ТОКЕН"
    books = client.get("/books").json()
    first = client.get(f"/books/{books[0]['id']}").json()
```

В `requests` то же самое делает `requests.Session()`. А `httpx` вдобавок умеет работать с `asyncio` и отправлять много запросов одновременно:

```python static
import asyncio
import httpx

async def main():
    async with httpx.AsyncClient(timeout=5) as client:
        responses = await asyncio.gather(
            client.get("https://api.example.com/books/1"),
            client.get("https://api.example.com/books/2"),
        )
    print([r.status_code for r in responses])

asyncio.run(main())
```

```tip
Передавай функцию запроса в свой код параметром (`def load_books(get): ...`). В программе это будет настоящий клиент, а в тестах — фальшивый, и сеть для проверки не понадобится. Именно так устроены задачи ниже.
```

```quiz
? Сервер вернул `404`. Что сделает `requests.get(...)` без `raise_for_status()`?
- Выбросит `HTTPError`
+ Вернёт обычный объект ответа с `status_code == 404`
- Вернёт `None`
> Для библиотеки ответ получен успешно. Проверять код нужно самому или вызвать `raise_for_status()`.
```

```quiz
? Какую ошибку имеет смысл повторить автоматически?
- `400 Bad Request`
- `401 Unauthorized`
+ `503 Service Unavailable`
> `503` — временная проблема сервера. А неверный запрос или токен от повтора не исправятся.
```

```exercise bug
# Баг: слишком широкий except
Функция `status_or_none(get, url)` вызывает `get(url)` и возвращает код ответа. Если связь оборвалась (`ConnectionError` или `TimeoutError`), она должна вернуть `None`. Но сейчас она прячет и настоящие ошибки программиста (например, опечатку, из-за которой возникает `KeyError`), и такие баги становятся невидимыми. Исправь: ловить нужно только сетевые ошибки.
--- starter
def status_or_none(get, url):
    try:
        return get(url)
    except Exception:
        return None
--- tests
def ok(url):
    return 200
def offline(url):
    raise ConnectionError("нет сети")
def slow(url):
    raise TimeoutError("долго")
def buggy(url):
    return {}["нет такого ключа"]
assert status_or_none(ok, "/a") == 200, "Успешный запрос возвращает код"
assert status_or_none(offline, "/a") is None, "ConnectionError → None"
assert status_or_none(slow, "/a") is None, "TimeoutError → None"
try:
    status_or_none(buggy, "/a")
    hidden = True
except KeyError:
    hidden = False
assert not hidden, "Ошибка программиста (KeyError) нельзя глотать: она должна выйти наружу"
--- solution
def status_or_none(get, url):
    try:
        return get(url)
    except (ConnectionError, TimeoutError):
        return None
--- hint
Вместо `except Exception` перечисли только те исключения, которые означают проблемы сети.
```

```exercise
# Сборка адреса
Напиши функцию `build_url(base, params)`: добавь к `base` параметры через `?` с помощью `urlencode`. Параметры со значением `None` пропускай. Если после этого ничего не осталось, верни `base` без `?`.
--- starter
def build_url(base, params):
    return base
--- tests
assert build_url("/search", {"q": "python", "page": 2}) == "/search?q=python&page=2", "Два параметра"
assert build_url("/search", {"q": "a b", "lang": None}) == "/search?q=a+b", "None пропускается, пробел кодируется"
assert build_url("/items", {}) == "/items", "Без параметров нет знака ?"
assert build_url("/items", {"x": None}) == "/items", "Только None → адрес без ?"
assert build_url("/items", {"page": 0}) == "/items?page=0", "Ноль — настоящее значение"
--- solution
from urllib.parse import urlencode

def build_url(base, params):
    clean = {k: v for k, v in params.items() if v is not None}
    if not clean:
        return base
    return f"{base}?{urlencode(clean)}"
--- hint
Сначала отфильтруй словарь генератором с условием `v is not None`, затем вызови `urlencode`.
```

```exercise
# Безопасное получение данных
Напиши функцию `load_json(get, url)`. `get(url)` возвращает объект с атрибутом `status_code` и методом `json()`, либо выбрасывает `ConnectionError`. Верни разобранные данные только при коде от 200 до 299. При другом коде или обрыве связи верни `None`.
--- starter
def load_json(get, url):
    return get(url).json()
--- tests
class R:
    def __init__(self, status_code, data):
        self.status_code = status_code
        self.data = data
    def json(self):
        return self.data
def broken(url):
    raise ConnectionError("нет сети")
assert load_json(lambda u: R(200, {"a": 1}), "/a") == {"a": 1}, "200 → данные"
assert load_json(lambda u: R(201, [u]), "/new") == [u for u in ["/new"]], "201 тоже успех, а url передаётся в get"
assert load_json(lambda u: R(404, {"error": "нет"}), "/a") is None, "404 → None"
assert load_json(lambda u: R(500, {}), "/a") is None, "500 → None"
assert load_json(lambda u: R(301, {}), "/a") is None, "301 → None"
assert load_json(broken, "/a") is None, "Обрыв связи → None"
--- solution
def load_json(get, url):
    try:
        response = get(url)
    except ConnectionError:
        return None
    if not 200 <= response.status_code < 300:
        return None
    return response.json()
--- hint
Оберни вызов `get(url)` в `try / except ConnectionError`, затем проверь `200 <= response.status_code < 300`.
```

```exercise
# Настойчивый клиент
Напиши функцию `fetch_with_retry(get, url, attempts=3)`. `get(url)` возвращает код ответа (число) или выбрасывает `ConnectionError`. Делай не больше `attempts` попыток:

- код меньше 500 — сразу верни его;
- код 500 и выше или `ConnectionError` — пробуй ещё раз;
- если все попытки неудачны, верни `None`.
--- starter
def fetch_with_retry(get, url, attempts=3):
    return get(url)
--- tests
def server(script):
    log = []
    def get(url):
        log.append(url)
        item = script[len(log) - 1]
        if item == "down":
            raise ConnectionError()
        return item
    return get, log
get, log = server([200, 200, 200])
assert fetch_with_retry(get, "/a") == 200 and len(log) == 1, "Успех с первого раза — один запрос"
get, log = server([503, "down", 201])
assert fetch_with_retry(get, "/a") == 201 and len(log) == 3, "После 503 и обрыва третья попытка удачна"
get, log = server([404, 200])
assert fetch_with_retry(get, "/a") == 404 and len(log) == 1, "404 не повторяем"
get, log = server([500, 500, 500, 200])
assert fetch_with_retry(get, "/a") is None and len(log) == 3, "После трёх неудач → None"
get, log = server(["down", "down", "down", "down", 200])
assert fetch_with_retry(get, "/a", attempts=5) == 200 and len(log) == 5, "Параметр attempts учитывается"
--- solution
def fetch_with_retry(get, url, attempts=3):
    for _ in range(attempts):
        try:
            status = get(url)
        except ConnectionError:
            continue
        if status < 500:
            return status
    return None
--- hint
Цикл `for _ in range(attempts)`, внутри `try / except ConnectionError: continue`. `return None` ставь после цикла.
```

```exercise
# Выкачать все страницы
API отдаёт заказы постранично. `get(url, params)` возвращает словарь `{"items": [...], "next": номер_следующей_страницы}`; на последней странице `next` равен `None`. Напиши функцию `total_paid(get)`: начни с `params={"page": 1}` по адресу `/orders`, обойди все страницы и верни сумму поля `amount` у заказов, где `status` равен `"paid"`.
--- starter
def total_paid(get):
    return 0
--- tests
def make(pages):
    log = []
    def get(url, params):
        log.append((url, params["page"]))
        n = params["page"]
        return {"items": pages[n - 1], "next": n + 1 if n < len(pages) else None}
    return get, log
paid = lambda a: {"amount": a, "status": "paid"}
new = lambda a: {"amount": a, "status": "new"}
get, log = make([[paid(100), new(5)], [paid(50)], [new(7), paid(1)]])
assert total_paid(get) == 151, "Складываются только оплаченные со всех страниц"
assert log == [("/orders", 1), ("/orders", 2), ("/orders", 3)], "Каждая страница /orders запрошена один раз по порядку"
get, log = make([[]])
assert total_paid(get) == 0, "Нет заказов → 0"
get, log = make([[new(10)], [], [paid(30)]])
assert total_paid(get) == 30, "Пустая страница в середине не останавливает обход"
--- solution
def total_paid(get):
    total = 0
    page = 1
    while page is not None:
        data = get("/orders", params={"page": page})
        total += sum(o["amount"] for o in data["items"] if o["status"] == "paid")
        page = data["next"]
    return total
--- hint
Используй `while page is not None:` и в конце каждой итерации бери новый номер из `data["next"]`.
```
