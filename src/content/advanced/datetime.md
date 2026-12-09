---
title: "Дата и время"
xp: 25
minutes: 15
---

Дедлайны, возраст, «сколько дней до отпуска», время сообщения в чате — даты есть почти в любой программе. Считать их вручную мучительно: разная длина месяцев, високосные годы, часовые пояса. Всё это уже умеет модуль `datetime`.

## date и datetime

`date` — это календарный день, `datetime` — день вместе со временем:

```python
from datetime import date, datetime

d = date(2026, 3, 15)
dt = datetime(2026, 3, 15, 18, 30)

print(d)
print(dt)
print(d.year, d.month, d.day)
print(dt.hour, dt.minute)
print(d.weekday())  # 0 — понедельник, 6 — воскресенье
```

Текущий момент дают `date.today()` и `datetime.now()` — у тебя на экране будет своё значение:

```python
from datetime import date, datetime

print(date.today())
print(datetime.now())
```

Несуществующую дату создать не получится — Python проверяет календарь за тебя:

```python error
from datetime import date

date(2026, 2, 30)
```

## timedelta: промежуток времени

Разность двух дат — это объект `timedelta`, то есть длительность. Его же можно прибавлять к дате:

```python
from datetime import date, timedelta

start = date(2026, 12, 25)
new_year = date(2027, 1, 1)

diff = new_year - start
print(diff.days)

print(start + timedelta(days=10))
print(start - timedelta(weeks=2))
print(start < new_year)
```

Переходы через месяц и год считаются сами. У `timedelta` есть дни, недели, часы, минуты и секунды, но **нет месяцев и лет**: их длина непостоянна.

```predict
from datetime import date, timedelta

d = date(2026, 1, 31) + timedelta(days=30)
print(d)
print(d - date(2026, 1, 31))
--- explain
Январь + 30 дней — это 2 марта (в феврале 28 дней). Разность двух дат печатается как `timedelta`: `30 days, 0:00:00`.
```

## Дата в текст: strftime

`strftime` (string **f**ormat time) превращает дату в строку по шаблону:

| Код | Что значит | Пример |
|---|---|---|
| `%d` | день | `05` |
| `%m` | месяц | `03` |
| `%Y` | год | `2026` |
| `%H` | часы | `09` |
| `%M` | минуты | `07` |

```python
from datetime import datetime

dt = datetime(2026, 3, 5, 9, 7)
print(dt.strftime("%d.%m.%Y"))
print(dt.strftime("%H:%M"))
print(f"{dt:%d.%m.%Y в %H:%M}")  # то же самое внутри f-строки
```

## Текст в дату: strptime

Обратная операция — `strptime` (string **p**arse time). Ты передаёшь строку и шаблон, по которому её читать:

```python
from datetime import datetime, date

dt = datetime.strptime("31.12.2026 23:59", "%d.%m.%Y %H:%M")
print(dt)
print(dt.date())

# Формат ISO (ГГГГ-ММ-ДД) читается без шаблона
print(date.fromisoformat("2026-07-01"))
```

Если строка не подходит под шаблон (или даты не существует), будет `ValueError` — лови его, когда данные пришли от пользователя.

```tip
Внутри программы храни даты как объекты `date` и `datetime`, а в строки превращай только на границах: при выводе, чтении файла или ответе пользователю. Строки `"05.03.2026"` и `"21.01.2026"` сравниваются по символам и дадут неверный порядок.
```

## Часовые пояса коротко

Обычный `datetime` «наивный»: он не знает, в каком поясе записано время. Если добавить `tzinfo`, получится «осведомлённый» момент, который можно переводить между поясами:

```python
from datetime import datetime, timezone, timedelta

tashkent = timezone(timedelta(hours=5))
moscow = timezone(timedelta(hours=3))

call = datetime(2026, 6, 1, 15, 0, tzinfo=tashkent)
print(call)
print(call.astimezone(moscow))
print(call.astimezone(timezone.utc))
```

```predict
from datetime import datetime, timezone, timedelta

a = datetime(2026, 6, 1, 15, 0, tzinfo=timezone(timedelta(hours=5)))
b = datetime(2026, 6, 1, 10, 0, tzinfo=timezone.utc)
print(a == b)
print(a - b)
--- explain
15:00 в поясе UTC+5 — это ровно 10:00 по UTC. Осведомлённые `datetime` сравниваются как моменты времени, поэтому равны, а разность нулевая: `0:00:00`.
```

В настоящих проектах пояса берут по названию из модуля `zoneinfo` — он учитывает переход на летнее время:

```python static
from datetime import datetime
from zoneinfo import ZoneInfo

now = datetime.now(ZoneInfo("Asia/Tashkent"))
print(now.astimezone(ZoneInfo("Europe/Berlin")))
```

```info
Распространённое правило для серверов: хранить время в UTC, а в местный пояс переводить только при показе человеку.
```

```quiz
? Что получится при вычитании `date(2026, 3, 10) - date(2026, 3, 1)`?
- Число `9`
+ Объект `timedelta` на 9 дней
- Новая дата `date(2026, 3, 9)`
> Разность дат — это длительность `timedelta`. Само число дней берут из атрибута `.days`.
```

```quiz
? Какой метод превращает строку `"01.09.2026"` в `datetime`?
- `strftime`
+ `strptime`
- `fromisoformat`
> `strptime` разбирает строку по шаблону. `strftime` делает обратное, а `fromisoformat` ждёт формат `2026-09-01`.
```

```exercise
# Сколько дней между
Напиши функцию `days_between(a, b)`. Она получает две даты строками вида `2026-03-15` и возвращает количество дней между ними — всегда неотрицательное число, в каком бы порядке даты ни передали.
--- starter
from datetime import date

def days_between(a, b):
    pass
--- tests
assert days_between("2026-03-01", "2026-03-10") == 9, "С 1 по 10 марта — 9 дней"
assert days_between("2026-03-10", "2026-03-01") == 9, "Порядок дат не важен"
assert days_between("2026-12-31", "2027-01-01") == 1, "Переход через год"
assert days_between("2028-02-28", "2028-03-01") == 2, "В високосном 2028 году есть 29 февраля"
assert days_between("2026-05-05", "2026-05-05") == 0, "Одна и та же дата — 0 дней"
--- solution
from datetime import date

def days_between(a, b):
    return abs((date.fromisoformat(b) - date.fromisoformat(a)).days)
--- hint
Преврати обе строки в даты через `date.fromisoformat`, вычти одну из другой, возьми `.days` и модуль `abs`.
```

```exercise
# Переводчик форматов
Пользователи вводят даты как `31.12.2026`, а база данных ждёт `2026-12-31`. Напиши функцию `to_iso(text)`: она возвращает дату в формате ISO, а если строка не является настоящей датой в формате `ДД.ММ.ГГГГ` — `None`.
--- starter
from datetime import datetime

def to_iso(text):
    pass
--- tests
assert to_iso("31.12.2026") == "2026-12-31", "31.12.2026 → 2026-12-31"
assert to_iso("05.03.2027") == "2027-03-05", "Нули в дне и месяце сохраняются"
assert to_iso("29.02.2028") == "2028-02-29", "29 февраля в високосный год — настоящая дата"
assert to_iso("29.02.2027") is None, "29 февраля 2027 не существует → None"
assert to_iso("привет") is None, "Мусор → None"
assert to_iso("2026-12-31") is None, "Другой формат → None"
--- solution
from datetime import datetime

def to_iso(text):
    try:
        parsed = datetime.strptime(text, "%d.%m.%Y")
    except ValueError:
        return None
    return parsed.date().isoformat()
--- hint
`strptime` сам бросит `ValueError` на неподходящей строке — поймай его. У объекта `date` есть метод `isoformat()`.
```

```exercise
# До дня рождения
Напиши функцию `days_to_birthday(birth, today)`, где оба аргумента — объекты `date`. Она возвращает, сколько дней осталось до ближайшего дня рождения (в сам день рождения — `0`). Тем, кто родился 29 февраля, в невисокосный год праздник назначаем на 1 марта.
--- starter
from datetime import date

def days_to_birthday(birth, today):
    pass
--- tests
from datetime import date
assert days_to_birthday(date(2000, 3, 15), date(2026, 3, 10)) == 5, "До 15 марта с 10 марта — 5 дней"
assert days_to_birthday(date(2000, 3, 15), date(2026, 3, 15)) == 0, "Сегодня день рождения → 0"
assert days_to_birthday(date(2000, 3, 15), date(2026, 3, 16)) == 364, "Только что прошёл — ждать до следующего года"
assert days_to_birthday(date(1999, 1, 1), date(2026, 12, 31)) == 1, "Переход через Новый год"
assert days_to_birthday(date(2004, 2, 29), date(2027, 2, 28)) == 1, "29 февраля в невисокосный год → 1 марта"
assert days_to_birthday(date(2004, 2, 29), date(2028, 2, 28)) == 1, "В високосный год — само 29 февраля"
--- solution
from datetime import date

def birthday_in(birth, year):
    try:
        return date(year, birth.month, birth.day)
    except ValueError:
        return date(year, 3, 1)

def days_to_birthday(birth, today):
    nearest = birthday_in(birth, today.year)
    if nearest < today:
        nearest = birthday_in(birth, today.year + 1)
    return (nearest - today).days
--- hint
Напиши помощника, который строит дату праздника в нужном году (и ловит `ValueError` для 29 февраля). Если праздник в этом году уже прошёл, возьми следующий год.
```

```exercise
# Созвон с коллегами
Напиши функцию `convert_time(text, from_offset, to_offset)`. `text` — время вида `10.05.2026 14:00` в поясе UTC+`from_offset` часов. Верни это же мгновение в поясе UTC+`to_offset` строкой в том же формате. Смещения могут быть отрицательными.
--- starter
from datetime import datetime, timezone, timedelta

def convert_time(text, from_offset, to_offset):
    return text
--- tests
assert convert_time("10.05.2026 14:00", 5, 3) == "10.05.2026 12:00", "Ташкент → Москва: на 2 часа раньше"
assert convert_time("10.05.2026 14:00", 0, 5) == "10.05.2026 19:00", "UTC → UTC+5"
assert convert_time("31.12.2026 22:30", 3, 9) == "01.01.2027 04:30", "Дата тоже может смениться"
assert convert_time("01.03.2026 01:00", 5, -5) == "28.02.2026 15:00", "Отрицательное смещение"
assert convert_time("15.07.2026 09:45", 2, 2) == "15.07.2026 09:45", "Один и тот же пояс — время не меняется"
--- solution
from datetime import datetime, timezone, timedelta

FORMAT = "%d.%m.%Y %H:%M"

def convert_time(text, from_offset, to_offset):
    source = timezone(timedelta(hours=from_offset))
    target = timezone(timedelta(hours=to_offset))
    moment = datetime.strptime(text, FORMAT).replace(tzinfo=source)
    return moment.astimezone(target).strftime(FORMAT)
--- hint
Разбери строку через `strptime`, «прикрепи» пояс методом `replace(tzinfo=...)`, переведи через `astimezone` и отформатируй `strftime`.
```

```exercise bug
# Найди баг: возраст и выходные
`age(birth, today)` возвращает полное число лет (день рождения в этом году мог ещё не наступить). `is_weekend(d)` — `True` для субботы и воскресенья. Сейчас возраст иногда завышен на год, а субботу функция выходным не считает.
--- starter
from datetime import date

def age(birth, today):
    return today.year - birth.year

def is_weekend(d):
    return d.weekday() > 5
--- tests
from datetime import date
assert age(date(2000, 3, 15), date(2026, 3, 15)) == 26, "В день рождения исполняется 26"
assert age(date(2000, 3, 15), date(2026, 3, 14)) == 25, "За день до дня рождения — ещё 25"
assert age(date(2000, 12, 31), date(2026, 1, 1)) == 25, "Декабрьский именинник в январе"
assert age(date(2026, 1, 1), date(2026, 1, 1)) == 0, "Новорождённому 0 лет"
assert is_weekend(date(2026, 3, 14)) is True, "14 марта 2026 — суббота"
assert is_weekend(date(2026, 3, 15)) is True, "15 марта 2026 — воскресенье"
assert is_weekend(date(2026, 3, 16)) is False, "16 марта 2026 — понедельник"
--- solution
from datetime import date

def age(birth, today):
    years = today.year - birth.year
    if (today.month, today.day) < (birth.month, birth.day):
        years -= 1
    return years

def is_weekend(d):
    return d.weekday() >= 5
--- hint
Из разности годов вычти единицу, если день рождения в этом году ещё впереди (сравни пары месяц-день). Суббота — это `weekday() == 5`.
```
