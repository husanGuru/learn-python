---
title: "Pydantic-модели"
xp: 35
minutes: 18
---

Данные из интернета приходят «сырыми»: JSON-строка, в которой возраст может оказаться строкой `"abc"`, а обязательное поле — вообще отсутствовать. Проверять каждое поле руками через `if` утомительно. **Pydantic** делает это за тебя: ты описываешь, как должны выглядеть данные, а библиотека проверяет и преобразует. Именно на ней стоит FastAPI.

Здесь используется **Pydantic v2** (методы `model_dump`, `model_validate`).

## Первая модель

Модель — это класс на основе `BaseModel` с аннотированными полями. Выглядит почти как `dataclass`, но с проверкой:

```python
from pydantic import BaseModel

class User(BaseModel):
    id: int
    name: str
    is_active: bool = True

user = User(id=1, name="Аня")
print(user)
print(user.name, user.is_active)
print(user.model_dump())
```

Поля без значения обязательны, поля со значением по умолчанию (`is_active`) можно не указывать. Метод `model_dump()` превращает модель обратно в обычный словарь.

## Приведение типов

Pydantic по умолчанию мягкий: если значение можно разумно преобразовать, он это сделает. Это удобно, ведь из query-строки и JSON часто приходят строки:

```python
from pydantic import BaseModel

class Item(BaseModel):
    title: str
    price: float
    count: int

item = Item(title="Чай", price="99.5", count="3")
print(item)
print(type(item.price), type(item.count))
```

Строки `"99.5"` и `"3"` превратились в `float` и `int`. А вот `"abc"` как число уже не пройдёт.

## Ошибки валидации

Если данные не подходят, возникает `ValidationError`. Он собирает **все** найденные проблемы сразу, а не только первую:

```python
from pydantic import BaseModel, ValidationError

class Item(BaseModel):
    title: str
    price: float
    count: int

try:
    Item(price="дорого", count=2)
except ValidationError as e:
    for err in e.errors():
        print(err["loc"], "-", err["msg"])
```

У каждой ошибки есть `loc` (где: путь к полю) и `msg` (что не так). Когда такое случается внутри FastAPI, он сам отвечает клиенту кодом `422` и списком таких ошибок.

## Field: ограничения и описания

Одних типов мало: цена не может быть отрицательной, а имя — пустым. Для этого есть `Field`:

```python
from pydantic import BaseModel, Field, ValidationError

class Product(BaseModel):
    name: str = Field(min_length=2, max_length=30, description="Название")
    price: float = Field(gt=0, description="Цена в рублях")
    stock: int = Field(default=0, ge=0)

print(Product(name="Чай", price=99))

for bad in [{"name": "Я", "price": 10}, {"name": "Чай", "price": 0}, {"name": "Чай", "price": 5, "stock": -1}]:
    try:
        Product(**bad)
    except ValidationError as e:
        print([err["loc"][0] for err in e.errors()])
```

Основные ограничения: `gt`, `ge`, `lt`, `le` для чисел, `min_length`, `max_length` и `pattern` для строк. Параметры `description` и `examples` попадут в автодокументацию `/docs`.

## Вложенные модели и списки

Модель может содержать другие модели и коллекции. Pydantic проверит всё дерево:

```python
from pydantic import BaseModel

class Address(BaseModel):
    city: str
    street: str

class Customer(BaseModel):
    name: str
    address: Address
    tags: list[str] = []

data = {"name": "Аня", "address": {"city": "Казань", "street": "Ленина"}, "tags": ["vip"]}
customer = Customer.model_validate(data)
print(customer.address.city)
print(customer.model_dump())
```

`model_validate(словарь)` — главный способ создать модель из готовых данных. Для JSON-строки есть `model_validate_json(...)`, а для обратного пути — `model_dump_json()`.

## Свои проверки

Бывает, что правило не выразить ограничениями. Тогда пишут метод с декоратором `field_validator`:

```python
from pydantic import BaseModel, field_validator, ValidationError

class Signup(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def check_email(cls, value):
        if "@" not in value:
            raise ValueError("в адресе нет @")
        return value.lower()

print(Signup(email="ANYA@Mail.ru", password="x").email)
try:
    Signup(email="nope", password="x")
except ValidationError as e:
    print(e.errors()[0]["msg"])
```

Валидатор получает значение, может его исправить (мы привели адрес к нижнему регистру) и вернуть, а может выбросить `ValueError`.

```warn
В Pydantic v1 было `.dict()`, `parse_obj` и `@validator`. В v2 они называются `model_dump()`, `model_validate()` и `@field_validator`. В старых статьях встретишь старые имена, не путай.
```

## Как это работает: делаем мини-Pydantic

Секрет простой: Pydantic читает аннотации класса и сверяет данные с ними. Повторим идею на `dataclass` и обычном Python. Это можно запускать прямо здесь:

```python
from dataclasses import dataclass, fields, MISSING

@dataclass
class Item:
    title: str
    price: float
    count: int = 1

def validate(cls, data):
    result, errors = {}, []
    for f in fields(cls):
        if f.name not in data:
            if f.default is MISSING:
                errors.append((f.name, "поле обязательно"))
            continue
        try:
            result[f.name] = f.type(data[f.name])
        except (TypeError, ValueError):
            errors.append((f.name, f"нужен {f.type.__name__}"))
    return (cls(**result), []) if not errors else (None, errors)

print(validate(Item, {"title": "Чай", "price": "99.5"}))
print(validate(Item, {"price": "дорого", "count": "2"}))
```

В реальной библиотеке всё сложнее: вложенные типы, `list[int]`, `Optional`, но основа та же — цикл по аннотациям и сбор ошибок. Каждая ошибка — пара «поле + причина».

Теперь вложенность: если тип поля сам является классом с полями, проверяем рекурсивно, а путь к ошибке строим из имён.

```python
from dataclasses import dataclass, fields, is_dataclass

@dataclass
class Address:
    city: str

@dataclass
class Customer:
    name: str
    address: Address

def check(cls, data, path=()):
    errors = []
    for f in fields(cls):
        here = path + (f.name,)
        if f.name not in data:
            errors.append((here, "поле обязательно"))
        elif is_dataclass(f.type):
            if not isinstance(data[f.name], dict):
                errors.append((here, "нужен объект"))
            else:
                errors += check(f.type, data[f.name], here)
        elif not isinstance(data[f.name], f.type):
            errors.append((here, f"нужен {f.type.__name__}"))
    return errors

print(check(Customer, {"name": "Аня", "address": {"city": "Казань"}}))
print(check(Customer, {"name": 5, "address": {}}))
```

Результат похож на `loc` из настоящих ошибок Pydantic: `("address", "city")`.

```predict
def validate(data, schema):
    out, errors = {}, []
    for name, tp in schema.items():
        try:
            out[name] = tp(data[name])
        except (KeyError, ValueError):
            errors.append(name)
    return out, errors

print(validate({"price": "9.5", "count": "три"}, {"price": float, "count": int, "title": str}))
--- explain
Проверка не останавливается на первой ошибке, а собирает все: `count` не превращается в `int`, а `title` отсутствует. В результат попало только то, что прошло: `price` стал числом `9.5`. Так же ведёт себя `ValidationError`: он показывает все проблемы сразу.
```

```tip
Описывай модели один раз и используй везде: для входящих данных, для ответа, для документации. Это и есть главная идея FastAPI.
```

```quiz
? Что произойдёт при `Item(title="Чай", price="99.5", count="3")`, если `price: float`, `count: int`?
- Ошибка: строки нельзя передавать вместо чисел
+ Pydantic приведёт строки к `float` и `int`
- Поля останутся строками, но ошибки не будет
> В обычном (lax) режиме Pydantic разумно преобразует значения, поэтому данные из JSON и query-строки удобно принимать.
```

```quiz
? Как получить из модели `user` обычный словарь в Pydantic v2?
- `user.dict()`
+ `user.model_dump()`
- `dict.model(user)`
> `.dict()` из v1 устарел. В v2 используется `model_dump()`.
```

```quiz
? Что делает `Field(gt=0)` для числового поля?
- Задаёт значение по умолчанию, равное 0
+ Разрешает только значения строго больше нуля
- Разрешает ноль и больше
> `gt` — «greater than», строго больше. Вариант «ноль и больше» — это `ge`.
```

```exercise
# Проверка по аннотациям
Напиши функцию `validate(data, schema)`. `schema` — словарь `{имя_поля: тип}`. Функция возвращает список имён полей с проблемой, в порядке схемы. Проблема — это поле, которого нет в `data`, или значение другого типа. Лишние ключи в `data` игнорируются. Используй `isinstance`; для простоты считай, что `bool` — это не `int`.
--- starter
def validate(data, schema):
    return []
--- tests
schema = {"name": str, "age": int, "active": bool}
assert validate({"name": "Аня", "age": 30, "active": True}, schema) == [], "Верные данные → пустой список"
assert validate({"name": "Аня", "age": "30", "active": True}, schema) == ["age"], "Строка вместо int → ['age']"
assert validate({"name": "Аня"}, schema) == ["age", "active"], "Нет полей → они в списке в порядке схемы"
assert validate({"name": "Аня", "age": True, "active": True}, schema) == ["age"], "True не считается числом"
assert validate({"name": 1, "age": 1, "active": 1, "extra": 5}, schema) == ["name", "active"], "Лишнее поле игнорируется, 1 — не bool"
assert validate({}, {}) == [], "Пустая схема — нет ошибок"
--- solution
def validate(data, schema):
    bad = []
    for name, tp in schema.items():
        if name not in data:
            bad.append(name)
            continue
        value = data[name]
        if tp is int and isinstance(value, bool):
            bad.append(name)
        elif not isinstance(value, tp):
            bad.append(name)
    return bad
--- hint
Иди по `schema.items()`. Если ключа нет в `data` или `isinstance` не сошёлся, добавляй имя в список. Отдельно обработай случай, когда нужен `int`, а пришёл `bool`.
```

```exercise
# Приведение типов
Напиши функцию `coerce(data, schema)`, которая возвращает новый словарь, где значения приведены к типам из `schema` (`{имя: тип}`) вызовом `тип(значение)`, например `int("3")`. Если поля нет или приведение невозможно (`ValueError`, `TypeError`), функция бросает `ValueError` с текстом `"поле <имя>"`. Исходный словарь менять нельзя.
--- starter
def coerce(data, schema):
    return data
--- tests
schema = {"price": float, "count": int}
src = {"price": "99.5", "count": "3", "note": "x"}
out = coerce(src, schema)
assert out == {"price": 99.5, "count": 3}, "Значения приведены, лишние ключи не попадают в результат"
assert src == {"price": "99.5", "count": "3", "note": "x"}, "Исходный словарь не меняется"
try:
    coerce({"price": "дорого", "count": 1}, schema)
    assert False, "Для 'дорого' должна быть ошибка"
except ValueError as e:
    assert str(e) == "поле price", "Текст ошибки: 'поле price'"
try:
    coerce({"price": 1}, schema)
    assert False, "Для отсутствующего поля должна быть ошибка"
except ValueError as e:
    assert str(e) == "поле count", "Текст ошибки: 'поле count'"
try:
    coerce({"price": None, "count": 1}, schema)
    assert False, "float(None) — тоже ошибка"
except ValueError as e:
    assert str(e) == "поле price", "None → 'поле price'"
--- solution
def coerce(data, schema):
    result = {}
    for name, tp in schema.items():
        if name not in data:
            raise ValueError(f"поле {name}")
        try:
            result[name] = tp(data[name])
        except (ValueError, TypeError):
            raise ValueError(f"поле {name}")
    return result
--- hint
Собирай новый словарь `result`. Оберни `tp(data[name])` в `try/except (ValueError, TypeError)` и в обоих случаях поднимай `ValueError(f"поле {name}")`.
```

```order
# Приведение типов по схеме
Собери функцию, которая приводит значения к нужным типам, и напечатай результат.
--- lines
def coerce(data, schema):
    result = {}
    for name, tp in schema.items():
        result[name] = tp(data[name])
    return result
print(coerce({"price": "99.5", "count": "3"}, {"price": float, "count": int}))
--- explain
Сначала создаём пустой результат, потом цикл по схеме, внутри — приведение типа, и только после цикла `return`. `print` вызываем после определения функции.
```

```exercise
# Ограничения как в Field
Напиши функцию `check_field(value, gt=None, ge=None, lt=None, le=None, min_length=None, max_length=None)`. Она возвращает список текстовых ошибок (пустой, если всё хорошо). Числовые границы проверяй только для чисел, длину — только для строк. Тексты ошибок: `"gt"`, `"ge"`, `"lt"`, `"le"`, `"min_length"`, `"max_length"` — по имени нарушенного ограничения, в таком порядке. Ограничение со значением `None` пропускай.
--- starter
def check_field(value, gt=None, ge=None, lt=None, le=None, min_length=None, max_length=None):
    return []
--- tests
assert check_field(5, gt=0) == [], "5 > 0 — ошибок нет"
assert check_field(0, gt=0) == ["gt"], "0 не строго больше 0"
assert check_field(0, ge=0) == [], "0 >= 0 — ошибок нет"
assert check_field(-1, ge=0, le=10) == ["ge"], "-1 нарушает ge"
assert check_field(11, ge=0, le=10) == ["le"], "11 нарушает le"
assert check_field(10, lt=10) == ["lt"], "10 не меньше 10"
assert check_field(15, gt=20, lt=10) == ["gt", "lt"], "Две ошибки в порядке gt, ge, lt, le"
assert check_field("a", min_length=2) == ["min_length"], "Слишком короткая строка"
assert check_field("abcdef", min_length=2, max_length=5) == ["max_length"], "Слишком длинная строка"
assert check_field("abc", min_length=2, max_length=5) == [], "Строка нормальной длины"
assert check_field("abc") == [], "Без ограничений ошибок нет"
--- solution
def check_field(value, gt=None, ge=None, lt=None, le=None, min_length=None, max_length=None):
    errors = []
    if isinstance(value, (int, float)):
        if gt is not None and not value > gt:
            errors.append("gt")
        if ge is not None and not value >= ge:
            errors.append("ge")
        if lt is not None and not value < lt:
            errors.append("lt")
        if le is not None and not value <= le:
            errors.append("le")
    if isinstance(value, str):
        if min_length is not None and len(value) < min_length:
            errors.append("min_length")
        if max_length is not None and len(value) > max_length:
            errors.append("max_length")
    return errors
--- hint
Не пиши `if gt:` — ноль тоже валидная граница; сравнивай `gt is not None`. Для чисел проверяй `isinstance(value, (int, float))`, для строк — `isinstance(value, str)`.
```

```exercise
# Валидация вложенных данных
Напиши функцию `validate_order(data)`. Заказ должен выглядеть так: `{"customer": {"name": str, "email": str}, "items": [{"title": str, "qty": int}, ...]}`. Функция возвращает список путей с ошибками в виде строк, в порядке проверки: сначала `customer`, потом `items`. Путь — имена через точку, а для элементов списка — индекс в квадратных скобках: `"customer.email"`, `"items[1].qty"`. Если поля нет или тип неверный (`qty` должен быть `int`, не `bool`, и положительным), это ошибка по этому пути. Если `customer` не словарь, ошибка `"customer"`; если `items` не список, ошибка `"items"`.
--- starter
def validate_order(data):
    return []
--- tests
ok = {"customer": {"name": "Аня", "email": "a@x.ru"}, "items": [{"title": "Чай", "qty": 2}]}
assert validate_order(ok) == [], "Корректный заказ → []"
bad = {"customer": {"name": "Аня"}, "items": [{"title": "Чай", "qty": 2}, {"title": "Кофе", "qty": "1"}]}
assert validate_order(bad) == ["customer.email", "items[1].qty"], "Пути ошибок: customer.email и items[1].qty"
assert validate_order({}) == ["customer", "items"], "Пустой словарь: нет customer и items"
assert validate_order({"customer": 5, "items": "x"}) == ["customer", "items"], "Неверные типы контейнеров"
assert validate_order({"customer": {"name": "А", "email": "b"}, "items": [{"qty": 0}]}) == ["items[0].title", "items[0].qty"], "Нет title и qty не положительный"
assert validate_order({"customer": {"name": "А", "email": "b"}, "items": [{"title": "t", "qty": True}]}) == ["items[0].qty"], "True — не количество"
assert validate_order({"customer": {"name": "А", "email": "b"}, "items": []}) == [], "Пустой список позиций допустим"
--- solution
def validate_order(data):
    errors = []
    customer = data.get("customer")
    if not isinstance(customer, dict):
        errors.append("customer")
    else:
        for key in ("name", "email"):
            if not isinstance(customer.get(key), str):
                errors.append(f"customer.{key}")
    items = data.get("items")
    if not isinstance(items, list):
        errors.append("items")
    else:
        for i, item in enumerate(items):
            if not isinstance(item.get("title"), str):
                errors.append(f"items[{i}].title")
            qty = item.get("qty")
            if not isinstance(qty, int) or isinstance(qty, bool) or qty <= 0:
                errors.append(f"items[{i}].qty")
    return errors
--- hint
Проверяй по очереди: сначала `customer` (если не `dict` — один путь, иначе поля `name` и `email`), потом `items` с `enumerate`. Для `qty` отдельно отсеки `bool` и значения меньше 1.
```
