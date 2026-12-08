---
title: "Логирование"
xp: 25
minutes: 14
---

Пока программа маленькая, хватает `print()`. Но когда она работает на сервере ночью, нужно знать: **когда** это случилось, **насколько** это серьёзно и **где** в коде. И чтобы подробности можно было выключить, не удаляя строки. Всё это умеет стандартный модуль `logging`.

## Первые сообщения

```python
import logging
import sys

logging.basicConfig(level=logging.DEBUG, stream=sys.stdout, force=True)

logging.debug("значение x = 5")
logging.info("сервер запущен")
logging.warning("диск заполнен на 90%")
logging.error("не удалось сохранить файл")
logging.critical("база данных недоступна")
```

`basicConfig` настраивает логирование: `level` — с какого уровня показывать, `stream` — куда писать (по умолчанию в `stderr`), `force=True` — заменить прежнюю настройку. Без `force` повторный вызов молча ничего не сделает.

## Уровни

| Уровень | Число | Когда использовать |
|---|---|---|
| `DEBUG` | 10 | подробности для разработчика |
| `INFO` | 20 | обычный ход работы |
| `WARNING` | 30 | что-то подозрительное, но работаем дальше |
| `ERROR` | 40 | операция не удалась |
| `CRITICAL` | 50 | программа не может продолжать |

Сообщения ниже настроенного уровня отбрасываются:

```python
import logging
import sys

logging.basicConfig(level=logging.WARNING, stream=sys.stdout, force=True)

logging.debug("не увидишь")
logging.info("и это тоже")
logging.warning("а это увидишь")
logging.error("и это")
```

По умолчанию уровень — как раз `WARNING`. Поэтому новички часто удивляются, куда пропал их `logging.info()`.

## Формат сообщений

Параметр `format` задаёт вид строки с помощью полей `%(имя)s`:

```python
import logging
import sys

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%H:%M:%S",
    stream=sys.stdout,
    force=True,
)

logging.info("пользователь %s вошёл", "anna")
logging.warning("попыток входа: %d", 5)
```

Аргументы лучше передавать **отдельно** (`"%s", name`), а не через f-строку: тогда строка собирается, только если сообщение действительно будет выведено.

## Логгеры по имени

В настоящем проекте в каждом модуле заводят свой логгер:

```python
import logging
import sys

logging.basicConfig(level=logging.INFO, format="%(name)s %(levelname)s: %(message)s",
                    stream=sys.stdout, force=True)

db_log = logging.getLogger("shop.db")
pay_log = logging.getLogger("shop.payments")

db_log.info("подключились")
pay_log.info("платёж принят")

db_log.setLevel(logging.ERROR)   # база слишком болтливая
db_log.info("это уже не покажется")
pay_log.info("а платежи — по-прежнему")
```

Точки в имени образуют иерархию: `shop.db` — «потомок» `shop`, и его сообщения поднимаются к обработчикам родителей.

```tip
Обычно пишут `logger = logging.getLogger(__name__)`: имя логгера само совпадёт с именем модуля. А `basicConfig` вызывают **один раз** — в точке входа программы, но не в библиотечном коде.
```

## Обработчики и форматтеры

Логгер принимает сообщение, **обработчик** (handler) решает, куда его отправить, а **форматтер** — как оно выглядит. Обработчиков может быть несколько: например, всё в консоль, а ошибки ещё и в файл.

```python
import logging
import sys

logger = logging.getLogger("report")
logger.handlers.clear()          # чтобы повторный запуск не дублировал вывод
logger.setLevel(logging.DEBUG)
logger.propagate = False         # не передавать корневому логгеру

console = logging.StreamHandler(sys.stdout)
console.setFormatter(logging.Formatter("[%(levelname)s] %(message)s"))
logger.addHandler(console)

alerts = logging.StreamHandler(sys.stdout)
alerts.setLevel(logging.ERROR)
alerts.setFormatter(logging.Formatter("!!! СРОЧНО: %(message)s"))
logger.addHandler(alerts)

logger.info("отчёт начат")
logger.error("нет данных за март")
```

Для записи в файл вместо `StreamHandler` берут `logging.FileHandler("app.log", encoding="utf-8")`.

## Исключения в логах

Внутри блока `except` вызывай `logger.exception(...)`: он пишет сообщение уровня `ERROR` и прикладывает весь traceback.

```python
import logging
import sys

logging.basicConfig(level=logging.INFO, stream=sys.stdout, force=True)
logger = logging.getLogger("calc")

prices = {"чай": 100}
try:
    print(prices["кофе"])
except KeyError:
    logger.exception("не нашли цену")

print("программа работает дальше")
```

```warn
Никогда не пиши в логи пароли, токены и номера карт. Логи читают многие, и хранятся они долго.
```

```quiz
? Уровень настроен на `WARNING`. Какое сообщение будет выведено?
- `logger.debug(...)`
- `logger.info(...)`
+ `logger.error(...)`
> Проходят сообщения настроенного уровня и выше: `WARNING`, `ERROR`, `CRITICAL`.
```

```quiz
? Чем `logger.exception()` отличается от `logger.error()`?
- Он завершает программу
+ Он добавляет к сообщению traceback текущего исключения
- Он снова выбрасывает исключение
> Поэтому `exception()` вызывают внутри `except`.
```

```exercise
# Датчик температуры
Напиши функцию `check_temperature(t)`, которая пишет **ровно одно** сообщение в логгер с именем `"sensor"`:
- `t >= 90` — уровень `ERROR`;
- `t >= 70` — уровень `WARNING`;
- иначе — уровень `INFO`.

В тексте сообщения должна быть сама температура.
--- starter
import logging

logger = logging.getLogger("sensor")

def check_temperature(t):
    pass
--- tests
import logging
class Catch(logging.Handler):
    def __init__(self):
        super().__init__()
        self.records = []
    def emit(self, record):
        self.records.append(record)
def logged(t):
    log = logging.getLogger("sensor")
    h = Catch()
    log.addHandler(h)
    log.setLevel(logging.DEBUG)
    try:
        check_temperature(t)
    finally:
        log.removeHandler(h)
    return [(r.levelname, r.getMessage()) for r in h.records]
assert [lvl for lvl, _ in logged(25)] == ["INFO"], "25 градусов — одно сообщение INFO"
assert [lvl for lvl, _ in logged(70)] == ["WARNING"], "Ровно 70 — уже WARNING"
assert [lvl for lvl, _ in logged(89)] == ["WARNING"], "89 — ещё WARNING"
assert [lvl for lvl, _ in logged(90)] == ["ERROR"], "Ровно 90 — ERROR"
assert "73" in logged(73)[0][1], "В тексте есть значение температуры"
--- solution
import logging

logger = logging.getLogger("sensor")

def check_temperature(t):
    if t >= 90:
        logger.error("перегрев: %s", t)
    elif t >= 70:
        logger.warning("горячо: %s", t)
    else:
        logger.info("норма: %s", t)
--- hint
Обычная цепочка `if / elif / else`, в каждой ветке свой метод логгера. Начинай проверку с самого высокого порога.
```

```exercise
# Свой формат
Напиши функцию `make_formatter()`, которая возвращает объект `logging.Formatter`. Строка должна выглядеть так: `WARNING | shop | мало товара` — уровень, имя логгера и сообщение, разделённые ` | `.
--- starter
import logging

def make_formatter():
    return logging.Formatter()
--- tests
import logging
def render(name, level, msg, args=()):
    record = logging.LogRecord(name, level, "file.py", 1, msg, args, None)
    return make_formatter().format(record)
assert render("shop", logging.WARNING, "мало товара") == "WARNING | shop | мало товара", "Формат: уровень | имя | сообщение"
assert render("auth.api", logging.ERROR, "отказ") == "ERROR | auth.api | отказ", "Имя и уровень берутся из записи"
assert render("a", logging.INFO, "id=%s", (7,)) == "INFO | a | id=7", "Аргументы подставляются в сообщение"
--- solution
import logging

def make_formatter():
    return logging.Formatter("%(levelname)s | %(name)s | %(message)s")
--- hint
Передай в `logging.Formatter` строку с полями `%(levelname)s`, `%(name)s` и `%(message)s`.
```

```exercise
# Импорт не должен падать
Напиши функцию `parse_prices(items)`: она получает список строк и возвращает список чисел `float`. Строки, которые не превращаются в число, пропускаются, а о каждой пишется сообщение через `logger.exception` (логгер уже создан), и в тексте есть сама плохая строка.
--- starter
import logging

logger = logging.getLogger("prices")

def parse_prices(items):
    return [float(x) for x in items]
--- tests
import logging
class Catch(logging.Handler):
    def __init__(self):
        super().__init__()
        self.records = []
    def emit(self, record):
        self.records.append(record)
def run(items):
    log = logging.getLogger("prices")
    h = Catch()
    log.addHandler(h)
    try:
        result = parse_prices(items)
    finally:
        log.removeHandler(h)
    return result, h.records
assert run(["10", "2.5"]) == ([10.0, 2.5], []), "Хорошие данные — числа и пустой лог"
result, records = run(["5", "abc", "7", "n/a"])
assert result == [5.0, 7.0], "Плохие строки пропущены"
assert len(records) == 2, "По одному сообщению на каждую плохую строку"
assert all(r.levelname == "ERROR" for r in records), "Уровень сообщений — ERROR"
assert all(r.exc_info for r in records), "К сообщению приложен traceback (logger.exception)"
assert "abc" in records[0].getMessage() and "n/a" in records[1].getMessage(), "В сообщении есть плохая строка"
--- solution
import logging

logger = logging.getLogger("prices")

def parse_prices(items):
    result = []
    for item in items:
        try:
            result.append(float(item))
        except ValueError:
            logger.exception("не число: %r", item)
    return result
--- hint
Обычный цикл с `try / except ValueError` внутри, а в `except` — `logger.exception("не число: %r", item)`.
```

```exercise
# Разбор журнала
Ты получил журнал сервера. Каждая строка имеет вид `УРОВЕНЬ модуль: текст`, например `ERROR auth: неверный пароль`.

Напиши функцию `problems(lines, min_level="WARNING")`, которая возвращает словарь «модуль → количество сообщений уровня `min_level` и выше». Уровни: `DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`. Пустые строки пропускай. Числовое значение уровня можно взять так: `getattr(logging, "ERROR")`.
--- starter
import logging

def problems(lines, min_level="WARNING"):
    return {}
--- tests
log = [
    "INFO auth: вход",
    "ERROR auth: неверный пароль",
    "WARNING db: медленный запрос",
    "",
    "DEBUG db: SELECT",
    "CRITICAL db: нет соединения",
    "WARNING auth: подозрительный IP",
]
assert problems(log) == {"auth": 2, "db": 2}, "По умолчанию считаются WARNING и выше"
assert problems(log, "ERROR") == {"auth": 1, "db": 1}, "Порог ERROR"
assert problems(log, "CRITICAL") == {"db": 1}, "Модули без подходящих сообщений не попадают в словарь"
assert problems(log, "DEBUG") == {"auth": 3, "db": 3}, "Порог DEBUG — считается всё"
assert problems([]) == {}, "Пустой журнал → пустой словарь"
assert problems(["ERROR api: код: 500"]) == {"api": 1}, "Двоеточие в тексте не мешает"
--- solution
import logging

def problems(lines, min_level="WARNING"):
    threshold = getattr(logging, min_level)
    counts = {}
    for line in lines:
        if not line.strip():
            continue
        level, rest = line.split(" ", 1)
        module = rest.split(":", 1)[0]
        if getattr(logging, level) >= threshold:
            counts[module] = counts.get(module, 0) + 1
    return counts
--- hint
Отдели уровень через `line.split(" ", 1)`, модуль — через `rest.split(":", 1)[0]`, а уровни сравнивай как числа.
```
