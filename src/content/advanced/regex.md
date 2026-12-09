---
title: Регулярные выражения
xp: 30
minutes: 18
---

Найти в тексте все телефоны, проверить, похоже ли это на email, заменить лишние пробелы — методами строк такое пишется долго и хрупко. **Регулярные выражения** описывают не конкретный текст, а его *шаблон*: «три цифры, дефис, две цифры».

```python
import re

text = "Заказ 4521 оплачен, заказ 77 в пути"
print(re.findall(r"\d+", text))
```

`\d` — любая цифра, `+` — «один или больше». Буква `r` перед строкой делает её «сырой»: обратный слэш остаётся слэшем. Шаблоны всегда пиши так.

## Азбука шаблонов

| Шаблон | Что подходит |
| --- | --- |
| `\d` | цифра |
| `\w` | буква, цифра или `_` |
| `\s` | пробельный символ |
| `.` | любой символ, кроме перевода строки |
| `[abc]`, `[a-z]` | один символ из набора |
| `[^0-9]` | любой символ, кроме перечисленных |
| `^`, `$` | начало и конец строки |

Квантификаторы говорят, сколько раз повторить то, что перед ними:

| Квантификатор | Сколько раз |
| --- | --- |
| `*` | 0 или больше |
| `+` | 1 или больше |
| `?` | 0 или 1 |
| `{3}` | ровно 3 |
| `{2,4}` | от 2 до 4 |

```python
import re

print(re.findall(r"colou?r", "color colour colouur"))
print(re.findall(r"\b\d{2}\b", "5 42 100 77"))
print(re.findall(r"[A-Z]\w*", "Python и Django, а также numpy"))
```

`\b` — граница слова: благодаря ей из `100` не «вырезаются» две цифры.

## search, match, fullmatch

- `re.search` — ищет первое совпадение **в любом месте**;
- `re.match` — только **с начала** строки;
- `re.fullmatch` — строка должна подходить **целиком**.

Все три возвращают объект совпадения или `None`.

```python
import re

s = "код: 1234"
print(re.search(r"\d+", s))
print(re.match(r"\d+", s))
print(re.fullmatch(r"\d{4}", "1234") is not None)
print(re.fullmatch(r"\d{4}", "12345") is not None)

m = re.search(r"\d+", s)
if m:
    print(m.group())
```

```warn
Не вызывай `.group()` сразу после `search`: если совпадения нет, получишь ошибку у `None`.
```

```python error
import re

re.search(r"\d+", "без цифр").group()
```

```predict
import re

print(bool(re.match(r"\d+$", "42\n")), bool(re.fullmatch(r"\d+", "42\n")))
--- explain
`$` совпадает и перед завершающим переводом строки, поэтому `match` говорит `True`. А `fullmatch` требует, чтобы под шаблон подошла вся строка, включая `\n`, и возвращает `None`.
```

## Группы

Круглые скобки выделяют части совпадения, чтобы достать их по отдельности. Группам можно давать имена: `(?P<имя>...)`.

```python
import re

m = re.search(r"(\d{2})\.(\d{2})\.(\d{4})", "Встреча 05.03.2026 в офисе")
print(m.group(0))
print(m.group(1), m.group(3))
print(m.groups())

m = re.search(r"(?P<user>[\w.]+)@(?P<host>\w+\.\w+)", "пиши на anna.k@mail.com")
print(m["user"], "|", m["host"])
```

Символ `.` в шаблоне значит «любой символ», поэтому настоящую точку экранируют: `\.`.

Если в шаблоне есть группы, `findall` возвращает именно их — списком кортежей:

```python
import re

print(re.findall(r"(\w+)=(\d+)", "w=100 h=50 depth=7"))
```

```predict
import re

print(re.findall(r"id=(\d+)", "id=5 id=17"))
print(re.findall(r"id=\d+", "id=5 id=17"))
--- explain
Если в шаблоне есть группа, `findall` возвращает только её содержимое: `['5', '17']`. Без групп возвращается совпадение целиком.
```

## sub: замена по шаблону

```python
import re

print(re.sub(r"\s+", " ", "слишком    много     пробелов"))
print(re.sub(r"(\d{2})\.(\d{2})\.(\d{4})", r"\3-\2-\1", "05.03.2026"))
print(re.sub(r"\d+", lambda m: str(int(m.group()) * 2), "2 кота и 3 пса"))
```

В замене `\1` означает «текст первой группы». Вместо строки можно передать функцию — она получит объект совпадения.

## Жадность

Квантификаторы **жадные**: захватывают как можно больше. Знак `?` после них делает их ленивыми.

```python
import re

html = "<b>жирный</b> и <i>курсив</i>"
print(re.findall(r"<.+>", html))
print(re.findall(r"<.+?>", html))
```

```tip
Регулярки хороши для простых шаблонов. Для проверки «начинается с» есть `startswith`, для разбора HTML и JSON — специальные парсеры. Не усложняй там, где хватает метода строки.
```

```quiz
? Что вернёт `re.match(r"\d+", "abc123")`?
- `123`
+ `None`
- Ошибку
> `match` проверяет только начало строки, а там буквы.
```

```quiz
? Какой шаблон подходит ровно под три цифры подряд?
+ `\d{3}`
- `\d*3`
- `[3]`
> `{3}` повторяет предыдущий элемент ровно три раза.
```

```quiz
? Что вернёт `re.findall(r"a.*?b", "aXbaYb")`?
- `['aXbaYb']`
+ `['aXb', 'aYb']`
- `[]`
> Ленивый `*?` останавливается на первом подходящем `b`.
```

```exercise
# Все числа из текста
Напиши `find_numbers(text)`: возвращает список всех целых чисел из текста (как `int`). Минус перед числом учитывать: в строке `"-5 градусов"` это `-5`.
--- starter
import re

def find_numbers(text):
    return []
--- tests
assert find_numbers("Купил 3 яблока за 150 сумов") == [3, 150], "Находятся все числа"
assert find_numbers("Ночью -5, днём 12") == [-5, 12], "Минус учитывается"
assert find_numbers("нет чисел") == [], "Без чисел → пустой список"
assert find_numbers("a1b22c333") == [1, 22, 333], "Числа внутри слов тоже"
--- solution
import re

def find_numbers(text):
    return [int(x) for x in re.findall(r"-?\d+", text)]
--- hint
Шаблон `-?` означает «минус может быть, а может не быть». Найденные строки преобразуй в `int`.
```

```exercise
# Проверка логина
Напиши `is_valid_login(login)`: `True`, если логин состоит из 3–16 символов, начинается с латинской буквы, а дальше идут латинские буквы, цифры или `_`. Иначе `False`.
--- starter
import re

def is_valid_login(login):
    pass
--- tests
assert is_valid_login("husan") is True, "Обычный логин подходит"
assert is_valid_login("a_1") is True, "3 символа — минимум"
assert is_valid_login("A" * 16) is True, "16 символов — максимум"
assert is_valid_login("ab") is False, "Слишком короткий"
assert is_valid_login("a" * 17) is False, "Слишком длинный"
assert is_valid_login("1abc") is False, "Не может начинаться с цифры"
assert is_valid_login("_abc") is False, "Не может начинаться с _"
assert is_valid_login("ab cd") is False, "Пробелы запрещены"
assert is_valid_login("abc!") is False, "Лишний символ в конце"
assert is_valid_login("абвг") is False, "Только латиница"
--- solution
import re

def is_valid_login(login):
    return re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{2,15}", login) is not None
--- hint
Первый символ — `[A-Za-z]`, остальные — набор с `{2,15}`. Проверяй всю строку через `fullmatch`. `\w` не подойдёт: он пропускает и кириллицу.
```

```exercise
# Спрятать номера карт
Напиши `mask_cards(text)`: каждый номер карты вида `1234 5678 9012 3456` (четыре группы по 4 цифры через пробел) замени на `**** **** **** 3456`, сохранив последнюю группу.
--- starter
import re

def mask_cards(text):
    return text
--- tests
assert mask_cards("Карта 1234 5678 9012 3456.") == "Карта **** **** **** 3456.", "Номер замаскирован"
assert mask_cards("1111 2222 3333 4444 и 5555 6666 7777 8888") == "**** **** **** 4444 и **** **** **** 8888", "Маскируются все карты"
assert mask_cards("Телефон 90 123 45 67") == "Телефон 90 123 45 67", "Другие числа не трогаем"
assert mask_cards("") == "", "Пустая строка остаётся пустой"
--- solution
import re

def mask_cards(text):
    return re.sub(r"\b\d{4} \d{4} \d{4} (\d{4})\b", r"**** **** **** \1", text)
--- hint
Возьми последние четыре цифры в скобки и подставь их в замене через `\1`. Звёздочки в строке замены экранировать не нужно.
```

```exercise
# Разбор логов
Строки лога выглядят так: `2026-03-05 ERROR Диск заполнен`. Напиши `parse_log(lines)`, которая возвращает список словарей с ключами `date`, `level`, `message` только для строк правильного формата. Уровень — одно из `INFO`, `WARN`, `ERROR`. Остальные строки пропускай.
--- starter
import re

def parse_log(lines):
    return []
--- tests
logs = ["2026-03-05 ERROR Диск заполнен", "мусор", "2026-03-06 INFO Всё ок", "2026-03-07 DEBUG скрыто", "05.03.2026 ERROR не тот формат"]
assert parse_log(logs) == [{"date": "2026-03-05", "level": "ERROR", "message": "Диск заполнен"}, {"date": "2026-03-06", "level": "INFO", "message": "Всё ок"}], "Разбираются только правильные строки"
assert parse_log(["2025-12-31 WARN мало памяти: 5%"]) == [{"date": "2025-12-31", "level": "WARN", "message": "мало памяти: 5%"}], "Сообщение берётся целиком"
assert parse_log([]) == [], "Пустой лог → пустой список"
assert parse_log(["INFO без даты"]) == [], "Строка без даты пропускается"
--- solution
import re

def parse_log(lines):
    pattern = r"(?P<date>\d{4}-\d{2}-\d{2}) (?P<level>INFO|WARN|ERROR) (?P<message>.+)"
    result = []
    for line in lines:
        m = re.fullmatch(pattern, line)
        if m:
            result.append(m.groupdict())
    return result
--- hint
Используй именованные группы `(?P<date>...)`, а варианты уровня перечисли через `|`. У совпадения есть метод `groupdict()`.
```

```exercise bug
# Найди баг: цена и теги
`is_price(s)` проверяет цену вида `12.50`: цифры, точка, ровно две цифры, и ничего больше. `tags(html)` возвращает список всех тегов вида `<b>` и `</b>` из строки. Сейчас `is_price("12x50")` почему-то даёт `True`, а `tags` склеивает всё в один кусок. Исправь шаблоны.
--- starter
import re

def is_price(s):
    return re.match(r"\d+.\d\d", s) is not None

def tags(html):
    return re.findall(r"<.+>", html)
--- tests
assert is_price("12.50") is True, "12.50 — цена"
assert is_price("0.99") is True, "0.99 — цена"
assert is_price("12x50") is False, "Точка должна быть настоящей точкой"
assert is_price("12.505") is False, "Лишняя цифра в конце"
assert is_price("a12.50") is False, "Мусор в начале"
assert tags("<b>жирный</b> и <i>курсив</i>") == ["<b>", "</b>", "<i>", "</i>"], "Каждый тег отдельно"
assert tags("без тегов") == [], "Тегов нет"
--- solution
import re

def is_price(s):
    return re.fullmatch(r"\d+\.\d\d", s) is not None

def tags(html):
    return re.findall(r"<.+?>", html)
--- hint
Три проблемы в двух функциях: точку надо экранировать, проверять надо всю строку, а квантификатор должен быть ленивым.
```
