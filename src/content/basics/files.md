---
title: "Работа с файлами"
xp: 30
minutes: 15
---

Пока программа работает, все данные лежат в переменных. Закончилась программа — данные пропали. Чтобы что-то сохранить между запусками (заметки, настройки, результаты), нужны **файлы**. Читать и писать их помогает встроенная функция `open()`.

```info
В этом курсе Python работает прямо в браузере, поэтому файлы здесь живут **в памяти** страницы: пока вкладка открыта, созданный файл можно читать и менять, а после перезагрузки он исчезнет. На обычном компьютере всё работает так же, только файлы остаются на диске навсегда.
```

## Запись: режим "w"

```python
f = open("hello.txt", "w", encoding="utf-8")
f.write("Привет, файл!\n")
f.write("Вторая строка\n")
f.close()

print(open("hello.txt", encoding="utf-8").read())
```

`open(имя, режим)` возвращает объект файла. Режимы:

| Режим | Что делает |
|-------|-----------|
| `"r"` | чтение (по умолчанию); если файла нет — ошибка |
| `"w"` | запись; файл **создаётся заново**, старое содержимое стирается |
| `"a"` | дописывание в конец; файл создаётся, если его нет |

`write()` не добавляет перенос строки сам — `\n` нужно ставить вручную. А `encoding="utf-8"` говорит, как превращать буквы в байты; с ним русский текст читается одинаково на любой системе.

## with: закрываем файл автоматически

Файл нужно закрывать (`close()`), иначе данные могут не дойти до диска. Забыть легко, особенно если посреди работы случится ошибка. Поэтому файлы открывают через `with`: когда блок заканчивается, файл закрывается сам.

```python
with open("notes.txt", "w", encoding="utf-8") as f:
    f.write("купить хлеб\n")
    f.write("позвонить маме\n")
    f.write("выучить Python\n")

with open("notes.txt", encoding="utf-8") as f:
    text = f.read()

print(text)
print(len(text), "символов")
```

```tip
Всегда пиши `with open(...) as f:`. Это стандартная форма, и закрывать файл вручную больше не придётся.
```

## Чтение: read, readline, цикл

- `f.read()` — весь файл одной строкой;
- `f.readline()` — одна следующая строка (вместе с `\n` на конце);
- `f.readlines()` — список всех строк;
- `for line in f:` — перебор строк по одной, самый удобный и экономный способ.

```python
with open("notes.txt", encoding="utf-8") as f:
    first = f.readline()
    print(repr(first))

with open("notes.txt", encoding="utf-8") as f:
    for number, line in enumerate(f, start=1):
        print(number, line.strip())
```

Каждая строка из файла заканчивается символом `\n`. Чтобы убрать его, используют `.strip()` (или `.rstrip("\n")`).

## Дописывание: режим "a"

```python
with open("log.txt", "a", encoding="utf-8") as f:
    f.write("запуск 1\n")

with open("log.txt", "a", encoding="utf-8") as f:
    f.write("запуск 2\n")

with open("log.txt", encoding="utf-8") as f:
    print(f.read())
```

Если бы мы открыли тот же файл с `"w"`, остался бы только «запуск 2».

## Файл не найден

Попытка прочитать несуществующий файл даёт исключение `FileNotFoundError`, а его можно перехватить:

```python error
with open("no_such_file.txt", encoding="utf-8") as f:
    print(f.read())
```

```python
try:
    with open("no_such_file.txt", encoding="utf-8") as f:
        data = f.read()
except FileNotFoundError:
    data = ""
    print("Файла нет, начинаем с пустого")
print(repr(data))
```

## Простой CSV вручную

CSV — это текст, где значения в строке разделены запятыми, а первая строка обычно содержит названия колонок. Разобрать его можно обычным `split(",")`:

```python
with open("people.csv", "w", encoding="utf-8") as f:
    f.write("имя,возраст,город\n")
    f.write("Аня,25,Ташкент\n")
    f.write("Борис,31,Самарканд\n")

rows = []
with open("people.csv", encoding="utf-8") as f:
    header = f.readline().strip().split(",")
    for line in f:
        values = line.strip().split(",")
        rows.append(dict(zip(header, values)))

print(rows)
print(rows[1]["город"])
```

Так получается список словарей. Для сложных случаев (запятые внутри значений, кавычки) в стандартной библиотеке есть модуль `csv`, но для простых данных хватает `split`.

## pathlib коротко

Модуль `pathlib` даёт более удобную работу с путями: объект `Path` умеет проверять существование и читать/писать целиком.

```python
from pathlib import Path

p = Path("poem.txt")
print(p.exists())

p.write_text("Мороз и солнце;\nдень чудесный!\n", encoding="utf-8")
print(p.exists())
print(p.read_text(encoding="utf-8"))
print(p.suffix, p.stem)
```

```predict
with open("a.txt", "w", encoding="utf-8") as f:
    f.write("раз")
    f.write("два")

with open("a.txt", encoding="utf-8") as f:
    print(f.read())
    print(f.read() == "")
--- explain
`write` не добавляет перенос строки, поэтому в файле одна строка `раздва`. После первого `read()` позиция чтения стоит в конце файла, и второй `read()` возвращает пустую строку: `True`.
```

```predict
with open("b.txt", "w", encoding="utf-8") as f:
    f.write("a\nb\n")
with open("b.txt", "a", encoding="utf-8") as f:
    f.write("c")
with open("b.txt", encoding="utf-8") as f:
    lines = f.readlines()
print(len(lines), repr(lines[-1]))
--- explain
Режим `"a"` дописывает в конец и ничего не стирает: в файле `a\nb\nc`. Строк три. У последней нет `\n` на конце, потому что мы его не записывали.
```

```quiz
? Что случится с содержимым файла, если открыть его в режиме `"w"` и ничего не записать?
- Ничего, содержимое останется
- Файл будет открыт только для чтения
+ Файл станет пустым
> Режим `"w"` стирает старое содержимое сразу при открытии. Чтобы добавлять в конец, нужен режим `"a"`.
```

```quiz
? Что делает `with open("a.txt") as f:` по выходу из блока?
- Удаляет файл
+ Автоматически закрывает файл, даже если внутри была ошибка
- Ничего: закрывать нужно вручную
> `with` гарантирует закрытие файла. Именно поэтому его используют вместо пары `open`/`close`.
```

```quiz
? Файл содержит три строки, в конце каждой `\n`. Что вернёт `len(f.readlines())`?
- 1
- 2
+ 3
> `readlines()` возвращает список строк файла (каждая с `\n` на конце), то есть здесь 3 элемента.
```

```exercise
# Запись списка в файл
Напиши функцию `save_lines(path, lines)`: она записывает каждый элемент списка `lines` в файл `path` отдельной строкой (после каждой строки — `\n`). Файл перезаписывается. Для пустого списка файл должен получиться пустым.
--- starter
def save_lines(path, lines):
    pass
--- tests
save_lines("t1.txt", ["a", "b", "c"])
assert open("t1.txt", encoding="utf-8").read() == "a\nb\nc\n", "Каждая строка заканчивается переводом строки"
save_lines("t1.txt", ["привет"])
assert open("t1.txt", encoding="utf-8").read() == "привет\n", "Старое содержимое должно быть перезаписано, русский текст сохраняется"
save_lines("t2.txt", [])
assert open("t2.txt", encoding="utf-8").read() == "", "Пустой список даёт пустой файл"
--- solution
def save_lines(path, lines):
    with open(path, "w", encoding="utf-8") as f:
        for line in lines:
            f.write(line + "\n")
--- hint
Открой файл через `with open(path, "w", encoding="utf-8") as f:` и в цикле вызывай `f.write(line + "\n")`.
```

```exercise bug
# Сумма чисел из файла
Функция `sum_file(path)` читает файл, где на каждой строке записано целое число, и возвращает их сумму. Пустые строки нужно пропускать, пустой файл даёт `0`. Сейчас функция падает. Найди и исправь две ошибки.
--- starter
def sum_file(path):
    total = 0
    with open(path, encoding="utf-8") as f:
        for line in f:
            total += line
    return total
--- tests
with open("n1.txt", "w", encoding="utf-8") as f:
    f.write("1\n2\n3\n")
assert sum_file("n1.txt") == 6, "Сумма 1 + 2 + 3 равна 6"
with open("n2.txt", "w", encoding="utf-8") as f:
    f.write("5\n\n7\n  \n-2")
assert sum_file("n2.txt") == 10, "Пустые строки пропускаются, последняя строка без \\n тоже считается"
with open("n3.txt", "w", encoding="utf-8") as f:
    f.write("")
assert sum_file("n3.txt") == 0, "Пустой файл — 0"
--- solution
def sum_file(path):
    total = 0
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                total += int(line)
    return total
--- hint
Строка из файла — это текст, его нужно превратить в число через `int()`. А для пустой строки `int("")` падает: проверь `line.strip()` до преобразования.
```

```exercise
# Подсчёт строк
Напиши функцию `count_lines(path)`: она возвращает количество **непустых** строк в файле (строка из одних пробелов тоже считается пустой). Если файла не существует, верни `0`.
--- starter
def count_lines(path):
    return -1
--- tests
with open("c1.txt", "w", encoding="utf-8") as f:
    f.write("один\n\nдва\n   \nтри\n")
assert count_lines("c1.txt") == 3, "В файле три непустые строки"
with open("c2.txt", "w", encoding="utf-8") as f:
    f.write("")
assert count_lines("c2.txt") == 0, "Пустой файл — 0 строк"
with open("c3.txt", "w", encoding="utf-8") as f:
    f.write("без переноса в конце")
assert count_lines("c3.txt") == 1, "Последняя строка без \\n тоже считается"
assert count_lines("net_takogo_faila.txt") == 0, "Нет файла — результат 0"
--- solution
def count_lines(path):
    try:
        with open(path, encoding="utf-8") as f:
            return sum(1 for line in f if line.strip())
    except FileNotFoundError:
        return 0
--- hint
Оберни чтение в `try/except FileNotFoundError`. Внутри пройди циклом `for line in f` и считай только строки, где `line.strip()` не пуст.
```

```exercise
# Журнал событий
Напиши функцию `log(path, message)`, которая **дописывает** в конец файла строку `message` и перенос строки. Файл создаётся, если его ещё нет. Затем напиши `read_log(path)`, возвращающую список сообщений без `\n`; если файла нет, она возвращает пустой список.
--- starter
def log(path, message):
    pass

def read_log(path):
    return None
--- tests
assert read_log("nolog.txt") == [], "Нет файла — пустой список"
log("j.txt", "старт")
log("j.txt", "работа")
log("j.txt", "финиш")
assert read_log("j.txt") == ["старт", "работа", "финиш"], "Сообщения идут по порядку, каждое с новой строки"
log("j.txt", "ещё")
assert len(read_log("j.txt")) == 4, "Дописывание не стирает старые записи"
--- solution
def log(path, message):
    with open(path, "a", encoding="utf-8") as f:
        f.write(message + "\n")

def read_log(path):
    try:
        with open(path, encoding="utf-8") as f:
            return [line.rstrip("\n") for line in f]
    except FileNotFoundError:
        return []
--- hint
Для `log` нужен режим `"a"`. В `read_log` обработай `FileNotFoundError` и убери `\n` у каждой строки.
```

```exercise
# Читаем CSV
Напиши функцию `read_csv(path)`: первая строка файла — названия колонок через запятую, остальные — данные. Верни список словарей, где ключи — названия колонок. Пустые строки пропускай. Числа оставляй строками.
--- starter
def read_csv(path):
    return None
--- tests
with open("s.csv", "w", encoding="utf-8") as f:
    f.write("товар,цена\nхлеб,30\n\nмолоко,70\n")
rows = read_csv("s.csv")
assert len(rows) == 2, "Две строки с данными, пустая пропущена"
assert rows[0] == {"товар": "хлеб", "цена": "30"}, "Первая строка: хлеб, 30"
assert rows[1]["товар"] == "молоко", "Вторая строка: молоко"
with open("h.csv", "w", encoding="utf-8") as f:
    f.write("a,b,c\n")
assert read_csv("h.csv") == [], "Только заголовок — пустой список"
with open("o.csv", "w", encoding="utf-8") as f:
    f.write("имя\nАня\nБорис")
assert read_csv("o.csv") == [{"имя": "Аня"}, {"имя": "Борис"}], "Одна колонка и нет переноса в конце"
--- solution
def read_csv(path):
    rows = []
    with open(path, encoding="utf-8") as f:
        header = f.readline().strip().split(",")
        for line in f:
            line = line.strip()
            if not line:
                continue
            rows.append(dict(zip(header, line.split(","))))
    return rows
--- hint
Первую строку прочитай через `f.readline()` и разбей `split(",")`. Остальные строки пройди циклом и склей с заголовком через `dict(zip(header, values))`.
```
