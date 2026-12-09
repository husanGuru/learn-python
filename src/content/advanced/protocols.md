---
title: "ABC и протоколы"
xp: 30
minutes: 18
---

Часто коду неважно, **какого класса** объект. Важно, **что он умеет**. Функции отправки нужен объект с методом `send`, а письмо это, SMS или сообщение в чат — всё равно. Разберём три способа описать такое требование.

## Утиная типизация

«Если что-то ходит как утка и крякает как утка, это утка». Python просто вызывает метод и не спрашивает про родословную:

```python
class Duck:
    def speak(self):
        return "Кря"

class Robot:
    def speak(self):
        return "Бип"

def concert(performers):
    for p in performers:
        print(p.speak())

concert([Duck(), Robot()])
```

У `Duck` и `Robot` нет общего предка, но код работает. Минус: если метода нет, узнаем об этом только в момент вызова.

```python error
class Stone:
    pass

Stone().speak()
```

## Абстрактные классы (ABC)

Модуль `abc` позволяет объявить базовый класс-**контракт**. Методы с `@abstractmethod` наследник обязан реализовать, иначе объект не создастся:

```python
from abc import ABC, abstractmethod

class Shape(ABC):
    @abstractmethod
    def area(self):
        ...

    def describe(self):
        return f"{type(self).__name__} с площадью {self.area()}"

class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side ** 2

print(Square(4).describe())
```

Обрати внимание: в абстрактном классе могут быть и обычные методы с кодом. Наследники получают их бесплатно. А многоточие `...` — это просто «тела пока нет».

```python error
from abc import ABC, abstractmethod

class Shape(ABC):
    @abstractmethod
    def area(self):
        ...

class Circle(Shape):
    pass  # забыли area

Circle()
```

Ошибка возникает сразу при создании объекта, а не через час работы программы.

```predict
from abc import ABC, abstractmethod

class Base(ABC):
    @abstractmethod
    def run(self): ...

class Half(Base):
    pass

try:
    Half()
except TypeError:
    print("нельзя")
print(issubclass(Half, Base))
--- explain
Сам класс `Half` объявляется без проблем и остаётся наследником `Base`, поэтому `issubclass` даёт `True`. А вот создать объект нельзя, пока `run` не реализован.
```

## Протоколы: контракт без наследования

ABC требует писать `class Square(Shape)`. А если класс чужой и менять его нельзя? Тогда поможет `typing.Protocol`: он описывает, **какие методы должны быть**, а наследоваться не нужно.

```python
from typing import Protocol

class Speaker(Protocol):
    def speak(self):
        ...

class Cat:
    def speak(self):
        return "Мяу"

def greet(who: Speaker):
    print(who.speak())

greet(Cat())
```

Запись `who: Speaker` — подсказка для редактора и инструментов проверки: они заранее предупредят, если передать объект без `speak`. Сам Python эту подсказку не проверяет.

## runtime_checkable: проверка во время работы

Чтобы протокол можно было использовать в `isinstance`, добавь декоратор `@runtime_checkable`:

```python
from typing import Protocol, runtime_checkable

@runtime_checkable
class Closable(Protocol):
    def close(self):
        ...

class Door:
    def close(self):
        print("Дверь закрыта")

for thing in [Door(), "строка", 42]:
    if isinstance(thing, Closable):
        thing.close()
    else:
        print(repr(thing), "не умеет закрываться")
```

```warn
`isinstance` с протоколом проверяет только **наличие** методов с нужными именами. Параметры и возвращаемые значения он не сравнивает.
```

```predict
from typing import Protocol, runtime_checkable

@runtime_checkable
class Closable(Protocol):
    def close(self):
        ...

class Odd:
    def close(self, a, b, c):
        return "странный close"

print(isinstance(Odd(), Closable))
--- explain
`isinstance` смотрит только на **имена** методов. Что `close` принимает три лишних аргумента, протокол не проверяет, поэтому `True`.
```

## Готовые ABC в стандартной библиотеке

В модуле `collections.abc` уже есть контракты для привычных вещей: `Iterable`, `Sized`, `Callable` и другие. Они узнают подходящие объекты и без наследования:

```python
from collections.abc import Iterable, Sized

class Team:
    def __len__(self):
        return 5

print(isinstance(Team(), Sized))
print(isinstance([1, 2], Iterable))
print(isinstance(10, Iterable))
```

```info
Что выбрать? Утиная типизация — для небольшого кода. ABC — когда ты сам пишешь семейство классов и хочешь дать им общий код и строгий контракт. Protocol — когда важна только форма объекта, а наследование навязывать не хочется.
```

```quiz
? Что будет, если создать объект наследника ABC, не реализовав абстрактный метод?
- Объект создастся, а метод вернёт `None`
+ `TypeError` в момент создания
- `SyntaxError` при объявлении класса
> Класс объявить можно, но создать объект нельзя, пока не реализованы все абстрактные методы.
```

```quiz
? Нужно ли наследоваться от протокола, чтобы объект ему соответствовал?
+ Нет, достаточно иметь нужные методы
- Да, обязательно
- Да, но только с `@runtime_checkable`
> В этом смысл протоколов: соответствие определяется набором методов, а не родословной.
```

```exercise
# Фигуры по контракту
Создай абстрактный класс `Shape` с абстрактным методом `area()` и обычным методом `is_bigger_than(other)`, который возвращает `True`, если площадь фигуры больше площади `other`. Сделай наследников `Rectangle(width, height)` и `Square(side)`.
--- starter
from abc import ABC, abstractmethod

class Shape:
    pass

class Rectangle(Shape):
    def __init__(self, width, height):
        self.width = width
        self.height = height

class Square(Shape):
    def __init__(self, side):
        self.side = side
--- tests
assert Rectangle(2, 5).area() == 10, "Rectangle(2, 5).area() → 10"
assert Square(4).area() == 16, "Square(4).area() → 16"
assert Square(4).is_bigger_than(Rectangle(3, 5)) is True, "16 больше 15"
assert Rectangle(4, 4).is_bigger_than(Square(4)) is False, "Равные площади — не больше"
def fails(action):
    try:
        action()
    except TypeError:
        return True
    return False
assert fails(lambda: Shape()), "Shape() должен вызывать TypeError"
class Lazy(Shape):
    pass
assert fails(lambda: Lazy()), "Наследник без area() не создаётся"
--- solution
from abc import ABC, abstractmethod

class Shape(ABC):
    @abstractmethod
    def area(self):
        ...

    def is_bigger_than(self, other):
        return self.area() > other.area()

class Rectangle(Shape):
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def area(self):
        return self.width * self.height

class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side ** 2
--- hint
`Shape` должен наследоваться от `ABC`, а над `area` нужен `@abstractmethod`. Метод `is_bigger_than` вызывает `area()` у обоих объектов.
```

```exercise
# Кто умеет говорить
Объяви протокол `Speaker` с методом `speak()` и пометь его `@runtime_checkable`. Напиши функцию `choir(things)`: она возвращает список результатов `speak()` только тех объектов, которые соответствуют протоколу. Остальные пропускает.
--- starter
from typing import Protocol, runtime_checkable

def choir(things):
    pass
--- tests
class Dog:
    def speak(self):
        return "Гав"
class Clock:
    def speak(self):
        return "Тик-так"
class Fish:
    pass
assert choir([Dog(), Fish(), Clock()]) == ["Гав", "Тик-так"], "Fish пропускается, порядок сохраняется"
assert choir([1, "a", None]) == [], "Обычные значения не говорят"
assert choir([]) == [], "Пустой список → []"
assert isinstance(Dog(), Speaker), "Dog соответствует Speaker без наследования"
assert not isinstance(Fish(), Speaker), "Fish не соответствует Speaker"
--- solution
from typing import Protocol, runtime_checkable

@runtime_checkable
class Speaker(Protocol):
    def speak(self):
        ...

def choir(things):
    return [t.speak() for t in things if isinstance(t, Speaker)]
--- hint
Протокол объявляется как `class Speaker(Protocol):` с декоратором сверху. В функции отбирай объекты через `isinstance`.
```

```exercise
# Служба уведомлений
Создай абстрактный класс `Notifier` с абстрактным методом `format(user, text)` и обычным методом `send(user, text)`, который возвращает `format(...)`, но если `text` пустой или состоит из пробелов, выбрасывает `ValueError`. Наследники: `Email` возвращает `Email для <user>: <text>`, `Sms` — `SMS для <user>: <текст, обрезанный до 20 символов>`. Напиши функцию `broadcast(notifiers, user, text)`, возвращающую список результатов `send` для каждого.
--- starter
from abc import ABC, abstractmethod

class Notifier(ABC):
    pass

class Email(Notifier):
    pass

class Sms(Notifier):
    pass

def broadcast(notifiers, user, text):
    pass
--- tests
assert Email().send("Аня", "Привет") == "Email для Аня: Привет", "Формат письма"
assert Sms().send("Бек", "Код 123") == "SMS для Бек: Код 123", "Формат SMS"
long = "а" * 30
assert Sms().send("Бек", long) == "SMS для Бек: " + "а" * 20, "SMS обрезается до 20 символов"
assert Email().send("Бек", long) == "Email для Бек: " + long, "Письмо не обрезается"
assert broadcast([Email(), Sms()], "Вера", "Ок") == ["Email для Вера: Ок", "SMS для Вера: Ок"], "broadcast отправляет всеми способами"
assert broadcast([], "Вера", "Ок") == [], "Без отправителей — пустой список"
def fails(action, error):
    try:
        action()
    except error:
        return True
    return False
assert fails(lambda: Email().send("a", ""), ValueError), "Пустой текст → ValueError"
assert fails(lambda: Sms().send("a", "   "), ValueError), "Одни пробелы → ValueError"
assert fails(lambda: Notifier(), TypeError), "Notifier нельзя создать напрямую"
class Shout(Notifier):
    def format(self, user, text):
        return text.upper()
assert Shout().send("a", "эй") == "ЭЙ", "send работает с любым новым наследником"
--- solution
from abc import ABC, abstractmethod

class Notifier(ABC):
    @abstractmethod
    def format(self, user, text):
        ...

    def send(self, user, text):
        if not text.strip():
            raise ValueError("Пустое сообщение")
        return self.format(user, text)

class Email(Notifier):
    def format(self, user, text):
        return f"Email для {user}: {text}"

class Sms(Notifier):
    def format(self, user, text):
        return f"SMS для {user}: {text[:20]}"

def broadcast(notifiers, user, text):
    return [n.send(user, text) for n in notifiers]
--- hint
Общая проверка живёт в `Notifier.send`, а наследники реализуют только `format`. Обрезать строку можно срезом.
```

```exercise bug
# Найди баг: экспорт в CSV
`Exporter` — абстрактный класс: `render(rows)` каждый наследник пишет сам, а `export(rows)` общий и бросает `ValueError` на пустом списке. `CsvExporter.render` превращает список строк-списков чисел в текст: `[[1, 2], [3, 4]]` → `"1,2\n3,4"`. Сейчас `Exporter()` создаётся без ошибки, а `CsvExporter().export(...)` падает. Найди и исправь обе ошибки.
--- starter
from abc import ABC, abstractmethod

class Exporter(ABC):
    def render(self, rows):
        ...

    def export(self, rows):
        if not rows:
            raise ValueError("нет данных")
        return self.render(rows)

class CsvExporter(Exporter):
    def render(self, rows):
        return "\n".join(",".join(row) for row in rows)
--- tests
assert CsvExporter().export([[1, 2], [3, 4]]) == "1,2\n3,4", "CSV из чисел собирается"
assert CsvExporter().export([[5]]) == "5", "Одна ячейка"
def fails(action, error):
    try:
        action()
    except error:
        return True
    return False
assert fails(lambda: Exporter(), TypeError), "Exporter() должен быть абстрактным"
assert fails(lambda: CsvExporter().export([]), ValueError), "Пустой список → ValueError"
--- solution
from abc import ABC, abstractmethod

class Exporter(ABC):
    @abstractmethod
    def render(self, rows):
        ...

    def export(self, rows):
        if not rows:
            raise ValueError("нет данных")
        return self.render(rows)

class CsvExporter(Exporter):
    def render(self, rows):
        return "\n".join(",".join(str(x) for x in row) for row in rows)
--- hint
Один баг — в базовом классе (чего-то не хватает над `render`), другой — в `join`: он принимает только строки.
```
