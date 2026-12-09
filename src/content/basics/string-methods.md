---
title: Методы строк
xp: 25
minutes: 12
---

Строка в Python — это не просто набор букв. У каждой строки есть встроенные «умения» — **методы**. Метод — это функция, которая вызывается через точку: `строка.метод()`. Нужно привести имя к красивому виду, убрать лишние пробелы, найти слово в тексте? Всё это уже умеют методы строк.

## Регистр: upper, lower, title

```python
name = "хусан абдигафуров"
print(name.upper())
print(name.lower())
print(name.title())
print(name.capitalize())
```

- `upper()` — все буквы заглавные, `lower()` — все строчные;
- `title()` — каждое слово с заглавной буквы;
- `capitalize()` — заглавной становится только первая буква всей строки.

`lower()` особенно полезен для сравнения: пользователь может написать `"Да"`, `"ДА"` или `"да"`, а вы приведёте всё к одному виду.

## Методы возвращают новую строку

Самое важное правило: строки в Python **неизменяемы**. Метод не меняет исходную строку, а возвращает новую. Поэтому результат нужно куда-то сохранить или сразу напечатать.

```python
word = "python"
word.upper()          # результат потерялся!
print(word)

word = word.upper()   # сохранили результат
print(word)
```

```warn
Частая ошибка новичков — вызвать `text.strip()` и ожидать, что `text` изменится. Не изменится! Пиши `text = text.strip()`.
```

```predict
s = "a-b-c"
t = s.replace("-", "")
print(s, t)
--- explain
`replace()` возвращает новую строку, а `s` остаётся прежней, ведь строки неизменяемы. Поэтому в выводе обе версии: `a-b-c abc`.
```

## strip и replace

Пользователи любят случайно ставить пробелы по краям. `strip()` их убирает (а ещё переносы строк и табуляции):

```python
raw = "   привет!   "
print("[" + raw + "]")
print("[" + raw.strip() + "]")
print("[" + raw.lstrip() + "]")
print("[" + raw.rstrip() + "]")
```

`replace(старое, новое)` заменяет все вхождения подстроки:

```python
phone = "+998 90 123 45 67"
print(phone.replace(" ", ""))
print(phone.replace(" ", "-"))
```

## split и join

`split()` разрезает строку на части, а `join()` склеивает их обратно. Результат `split()` — **список** (о списках мы поговорим позже, пока просто посмотри, как он выглядит):

```python
line = "яблоко,груша,слива"
print(line.split(","))

sentence = "Python это просто"
print(sentence.split())    # без аргумента — делит по пробелам
```

`join()` вызывается у строки-разделителя и склеивает элементы:

```python
words = ["Python", "это", "просто"]
print(" ".join(words))
print("-".join(words))
```

## Поиск и проверки

```python
text = "Мама мыла раму"
print(text.find("мыла"))     # индекс начала подстроки
print(text.find("кот"))      # -1, если не нашли
print(text.count("м"))       # сколько раз встречается
print(text.startswith("Мама"))
print(text.endswith("?"))
print("12345".isdigit())     # только цифры?
print("12a45".isdigit())
```

`find()` возвращает позицию (счёт с нуля) или `-1`, если ничего не найдено. `startswith()`, `endswith()` и `isdigit()` отвечают `True` или `False`.

```predict
text = "banana"
print(text.find("an"), text.count("an"), text.replace("an", ""))
--- explain
`"an"` впервые встречается с индекса `1`. Всего таких фрагментов два (`b`-`an`-`an`-`a`), а если удалить оба, останется `ba`.
```

## Цепочки методов

Раз каждый метод возвращает строку, к результату можно сразу применить следующий метод. Выполняется всё слева направо:

```python
raw = "   ХУСАН   "
clean = raw.strip().lower().title()
print(clean)
```

```tip
Длинные цепочки читаются тяжело. Две-три операции подряд — нормально, а если больше, лучше разбить на несколько строк с промежуточными переменными.
```

```quiz
? Что выведет код?

`s = "abc"`
`s.upper()`
`print(s)`
- `ABC`
+ `abc`
- Ошибку
> Метод `upper()` вернул новую строку `"ABC"`, но мы её нигде не сохранили. Исходная `s` не изменилась.
```

```quiz
? Что вернёт `"hello".find("z")`?
- `0`
- `None`
+ `-1`
- Ошибку
> Если подстрока не найдена, `find()` возвращает `-1`.
```

```quiz
? Чему равно `"  a b  ".strip().split()`?
- `"a b"`
+ `["a", "b"]`
- `["  a", "b  "]`
> Сначала `strip()` убирает пробелы по краям и даёт `"a b"`, затем `split()` делит по пробелам на `["a", "b"]`.
```

```exercise
# Красивое имя
В переменной `raw_name` имя написано неаккуратно. Приведи его к виду «Каждое Слово С Заглавной», без пробелов по краям, и сохрани в переменную `name`.
--- starter
raw_name = "  иВАН пЕтРОв  "
name = raw_name
--- tests
assert name == "Иван Петров", "name должно быть равно «Иван Петров»"
assert raw_name == "  иВАН пЕтРОв  ", "Исходную переменную raw_name менять не нужно"
--- solution
raw_name = "  иВАН пЕтРОв  "
name = raw_name.strip().title()
--- hint
Сначала `strip()`, потом `title()` — `title()` сам исправит и регистр остальных букв (`lower()` не нужен).
```

```exercise
# Телефон без мусора
Из строки `phone` убери пробелы, дефисы и скобки, чтобы остались только `+` и цифры. Результат сохрани в `clean`.
--- starter
phone = "+998 (90) 123-45-67"
clean = phone
--- tests
assert clean == "+998901234567", "clean должно быть «+998901234567»"
assert clean.replace("+", "").isdigit(), "В результате только плюс и цифры"
--- solution
phone = "+998 (90) 123-45-67"
clean = phone.replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
--- hint
Вызывай `replace()` несколько раз подряд, заменяя каждый лишний символ на пустую строку `""`.
```

```exercise
# Слова через запятую
Есть строка `line` со словами через пробел. Сделай из неё строку, где слова разделены запятой и пробелом (`", "`), и выведи её через `print()`.
--- starter
line = "красный зелёный синий"
--- tests
assert _output.strip() == "красный, зелёный, синий", "Выведено «красный, зелёный, синий»"
assert "split" in _code and "join" in _code, "Используй split() и join()"
--- solution
line = "красный зелёный синий"
print(", ".join(line.split()))
--- hint
`line.split()` даёт список слов, а `", ".join(...)` склеивает его с нужным разделителем.
```

```exercise bug
# Команда без пробелов
Команда пришла от пользователя в переменной `command`, возможно с пробелами по краям и в любом регистре. Программа должна печатать `True`, если после очистки команда равна `stop`, иначе `False`. Сейчас для `"  Stop  "` печатается `False`. Найди причину и исправь.
--- starter
command = "  Stop  "
command.strip()
command.lower()
print(command == "stop")
--- tests
import re, io, contextlib
def run(v):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(re.sub(r"(?m)^command\s*=.*$", lambda m: f"command = {v!r}", _code, count=1), {})
    return buf.getvalue().strip()
for v, e in [("  Stop  ", "True"), ("STOP", "True"), ("go", "False"), (" stopp ", "False"), ("stop", "True")]:
    assert run(v) == e, f"Для команды {v!r} должно быть выведено {e}"
--- solution
command = "  Stop  "
command = command.strip().lower()
print(command == "stop")
--- hint
Методы строк возвращают новую строку и не меняют старую. Результат нужно сохранить: `command = command.strip().lower()`.
```

```exercise
# Проверка почты
Пользователь ввёл почту в переменную `email`. Напиши проверку: адрес считается подходящим, если после очистки от пробелов и приведения к нижнему регистру он оканчивается на `@gmail.com`. Сохрани очищенный адрес в `clean`, а результат проверки (`True` или `False`) — в `ok`. Затем выведи `ok`.
--- starter
email = "  Husan.Dev@GMAIL.com "
clean = email
ok = False
--- tests
assert clean == "husan.dev@gmail.com", "clean — адрес без пробелов и в нижнем регистре"
assert ok is True, "ok должно быть True для этого адреса"
assert _output.strip() == "True", "Программа печатает True"
--- solution
email = "  Husan.Dev@GMAIL.com "
clean = email.strip().lower()
ok = clean.endswith("@gmail.com")
print(ok)
--- hint
Очисти строку цепочкой `strip().lower()`, а потом примени `endswith()` — он сразу вернёт `True` или `False`.
```
