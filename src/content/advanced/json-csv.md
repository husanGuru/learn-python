---
title: "JSON и CSV"
xp: 25
minutes: 15
---

Программы постоянно обмениваются данными: сайт получает ответ от сервера, бухгалтер выгружает таблицу, настройки лежат в файле. Два самых частых формата — **JSON** (вложенные структуры) и **CSV** (простые таблицы). Для обоих есть модули в стандартной библиотеке.

## JSON: из Python в строку

JSON — это текст, очень похожий на словари и списки Python. `json.dumps` превращает объект в такую строку:

```python
import json

user = {"name": "Аня", "age": 25, "admin": False, "phone": None, "tags": ("a", "b")}
print(json.dumps(user))
```

Обрати внимание: `False` стал `false`, `None` — `null`, кортеж — списком. А русские буквы превратились в коды `\u....`. Это корректно, но нечитаемо. Исправляют это два параметра:

```python
import json

user = {"name": "Аня", "city": "Ташкент", "langs": ["ru", "uz"]}
print(json.dumps(user, ensure_ascii=False))
print(json.dumps(user, ensure_ascii=False, indent=2))
```

`ensure_ascii=False` оставляет буквы как есть, `indent` добавляет переносы и отступы.

## JSON: из строки в Python

`json.loads` (load **s**tring) делает обратное:

```python
import json

text = '{"title": "Заказ", "items": [{"name": "чай", "price": 12.5}], "paid": true}'
order = json.loads(text)

print(type(order))
print(order["items"][0]["name"])
print(order["paid"])
```

Для файлов есть пара без буквы `s`: `json.dump(obj, f)` и `json.load(f)`.

JSON строже Python: только двойные кавычки и никаких лишних запятых. Иначе получишь `json.JSONDecodeError`:

```python error
import json

json.loads("{'name': 'Аня'}")
```

Не всё можно записать в JSON: множества, даты и свои объекты придётся сначала превратить в списки, строки или словари. А ключи словаря всегда становятся строками:

```python
import json

data = {1: "один", 2: "два"}
restored = json.loads(json.dumps(data, ensure_ascii=False))
print(restored)
```

```predict
import json

data = {"p": (1, 2), 3: None}
print(json.loads(json.dumps(data)))
--- explain
В JSON нет кортежей, поэтому `(1, 2)` вернулся списком. Ключи объектов всегда строки, так что `3` стал `'3'`, а `None` прошёл через `null` и вернулся как `None`.
```

## CSV: таблица в тексте

CSV — строки таблицы, где ячейки разделены запятыми. Кажется, что хватит `split(",")`, но запятая может быть и внутри ячейки. Модуль `csv` это учитывает.

Он работает с файлами. Чтобы потренироваться без файла, обернём строку в `io.StringIO` — объект, который ведёт себя как файл в памяти:

```python
import csv, io

text = 'name,city,note\nАня,Ташкент,"любит чай, кофе"\nБек,Самарканд,нет\n'

for row in csv.reader(io.StringIO(text)):
    print(row)
```

## DictReader: строки как словари

Когда в первой строке заголовки, удобнее `DictReader` — к ячейкам обращаешься по имени:

```python
import csv, io

text = "product,price,qty\nчай,12,3\nкофе,40,1\n"

total = 0
for row in csv.DictReader(io.StringIO(text)):
    print(row)
    total += int(row["price"]) * int(row["qty"])
print("Итого:", total)
```

```warn
CSV не хранит типы: каждая ячейка читается как **строка**. Без `int()` или `float()` выражение `"12" * 3` даст `"121212"`.
```

```predict
import csv, io

rows = list(csv.DictReader(io.StringIO("a,b\n1,2\n")))
print(rows[0]["a"] + rows[0]["b"])
--- explain
CSV хранит только текст: обе ячейки читаются как строки `"1"` и `"2"`, и `+` склеивает их. Получается `12`, а не `3`.
```

## DictWriter: записываем таблицу

```python
import csv, io

students = [{"name": "Аня", "score": 91}, {"name": "Бек", "score": 78}]

buffer = io.StringIO()
writer = csv.DictWriter(buffer, fieldnames=["name", "score"], lineterminator="\n")
writer.writeheader()
writer.writerows(students)

print(buffer.getvalue())
```

```tip
С настоящими файлами открывай CSV так: `open("data.csv", newline="", encoding="utf-8")`. Без `newline=""` в Windows могут появиться пустые строки. Excel с русской локалью часто использует разделитель `;` — передай `delimiter=";"`.
```

```quiz
? Какой параметр `json.dumps` оставит русские буквы читаемыми?
- `indent=2`
+ `ensure_ascii=False`
- `encoding="utf-8"`
> По умолчанию `ensure_ascii=True`, и все не-ASCII символы заменяются кодами `\u....`.
```

```quiz
? Какого типа будет `row["age"]` после чтения CSV через `DictReader`?
- `int`
- Зависит от содержимого
+ `str`
> CSV — это просто текст. Преобразовывать типы нужно самому.
```

```exercise
# Красивый JSON
Напиши функцию `pretty(data)`, которая возвращает JSON-строку с отступом в 2 пробела и читаемыми русскими буквами.
--- starter
import json

def pretty(data):
    return json.dumps(data)
--- tests
import json
sample = {"имя": "Аня", "оценки": [5, 4]}
assert json.loads(pretty(sample)) == sample, "Результат читается обратно в те же данные"
assert "Аня" in pretty(sample), "Русские буквы не превращаются в коды"
assert pretty({"a": 1}) == '{\n  "a": 1\n}', "Отступ — 2 пробела"
assert pretty([]) == "[]", "Пустой список → []"
--- solution
import json

def pretty(data):
    return json.dumps(data, ensure_ascii=False, indent=2)
--- hint
Нужны два именованных аргумента `json.dumps`.
```

```exercise
# Активные пользователи
Сервер прислал JSON-строку: список объектов с полями `name` и `active`. Напиши функцию `active_names(text)`, которая возвращает отсортированный список имён активных пользователей. Если строка не является корректным JSON, верни пустой список.
--- starter
import json

def active_names(text):
    pass
--- tests
a = '[{"name": "Вика", "active": true}, {"name": "Аня", "active": true}, {"name": "Бек", "active": false}]'
assert active_names(a) == ["Аня", "Вика"], "Только активные, по алфавиту"
assert active_names('[{"name": "Zed", "active": false}]') == [], "Никто не активен → []"
assert active_names("[]") == [], "Пустой список → []"
assert active_names("<html>Ошибка 500</html>") == [], "Некорректный JSON → []"
--- solution
import json

def active_names(text):
    try:
        users = json.loads(text)
    except json.JSONDecodeError:
        return []
    return sorted(u["name"] for u in users if u["active"])
--- hint
Оберни `json.loads` в `try` и лови `json.JSONDecodeError`. Дальше — генератор с условием внутри `sorted`.
```

```exercise
# Расходы по категориям
Банк выгружает траты в CSV с заголовком `category,amount,comment`. Напиши функцию `totals(text)`, которая возвращает словарь «категория → сумма» (числа типа `float`). В комментариях могут быть запятые.
--- starter
import csv, io

def totals(text):
    pass
--- tests
t = 'category,amount,comment\nеда,12.5,обед\nтакси,30,домой\nеда,7.5,"кофе, булка"\n'
assert totals(t) == {"еда": 20.0, "такси": 30.0}, "Суммы по каждой категории"
assert totals("category,amount,comment\n") == {}, "Только заголовок → пустой словарь"
assert totals('category,amount,comment\nдом,100,"свет, вода, газ"\n') == {"дом": 100.0}, "Запятые в комментарии не мешают"
assert totals("category,amount,comment\nа,1,x\nа,2,y\nа,3,z\n") == {"а": 6.0}, "Одна категория складывается"
--- solution
import csv, io

def totals(text):
    result = {}
    for row in csv.DictReader(io.StringIO(text)):
        category = row["category"]
        result[category] = result.get(category, 0) + float(row["amount"])
    return result
--- hint
Читай через `csv.DictReader(io.StringIO(text))`, преобразуй `amount` в `float` и копи сумму в словаре через `get`.
```

```exercise
# Из JSON в отчёт CSV
Напиши функцию `report(text)`. На вход — JSON-строка: список объектов вида `{"name": "Аня", "scores": [5, 4]}`. Верни CSV-текст с заголовком `name,average`, где `average` — средний балл, округлённый до 2 знаков (`0` для пустого списка оценок). Строки отсортируй по убыванию среднего.
--- starter
import csv, io, json

def report(text):
    return ""
--- tests
import csv, io, json
def rows(items):
    return list(csv.reader(io.StringIO(report(json.dumps(items, ensure_ascii=False)))))
r = rows([{"name": "Аня", "scores": [4, 4, 3]}, {"name": "Бек", "scores": [5, 5]}])
assert r[0] == ["name", "average"], "Первая строка — заголовок name,average"
assert [x[0] for x in r[1:]] == ["Бек", "Аня"], "Лучший средний балл идёт первым"
assert float(r[2][1]) == 3.67, "Среднее округлено до 2 знаков"
e = rows([{"name": "Новичок", "scores": []}])
assert e[1][0] == "Новичок" and float(e[1][1]) == 0, "Без оценок средний балл 0"
assert rows([{"name": "Ли, Анна", "scores": [3]}])[1][0] == "Ли, Анна", "Имя с запятой остаётся в одной ячейке"
assert rows([]) == [["name", "average"]], "Пустой список → только заголовок"
--- solution
import csv, io, json

def report(text):
    table = []
    for student in json.loads(text):
        scores = student["scores"]
        average = round(sum(scores) / len(scores), 2) if scores else 0
        table.append({"name": student["name"], "average": average})
    table.sort(key=lambda row: row["average"], reverse=True)

    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=["name", "average"], lineterminator="\n")
    writer.writeheader()
    writer.writerows(table)
    return buffer.getvalue()
--- hint
Сначала собери список словарей и отсортируй его, потом запиши через `csv.DictWriter` в `io.StringIO` и верни `getvalue()`.
```

```order
# Сумма из CSV
Расставь строки: прочитай CSV-текст, сложи цены и напечатай итог.
--- lines
import csv, io
text = "item,price\nчай,12\nкофе,40\n"
total = 0
for row in csv.DictReader(io.StringIO(text)):
    total += int(row["price"])
print(total)
--- explain
Сначала импорт и данные, потом переменная-накопитель, затем цикл по строкам (цену нужно превратить в `int`) и печать после цикла.
```
