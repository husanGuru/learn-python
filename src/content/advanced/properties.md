---
title: "Свойства и инкапсуляция"
xp: 25
minutes: 15
---

Объект хранит данные и отвечает за то, чтобы они оставались разумными. Если любой код может записать в `account.balance` минус миллион или строку `"много"`, ошибка всплывёт где-нибудь далеко от места, где её сделали. **Инкапсуляция** — это идея спрятать внутреннее устройство объекта и дать наружу аккуратный интерфейс.

## Одно подчёркивание: «не трогай»

В Python нет настоящих приватных полей. Есть договорённость: имя с одним подчёркиванием `_balance` — внутренняя деталь класса. Обращаться к нему снаружи можно, но не нужно.

```python
class Account:
    def __init__(self, owner):
        self.owner = owner
        self._balance = 0

    def deposit(self, amount):
        if amount > 0:
            self._balance += amount

    def balance(self):
        return self._balance

acc = Account("Аня")
acc.deposit(500)
acc.deposit(-100)
print(acc.balance())
print(acc._balance)  # сработает, но это нарушение договорённости
```

## Два подчёркивания: переименование

Имя вида `__pin` Python переделывает в `_ИмяКласса__pin`. Это называется **name mangling**. Снаружи по имени `__pin` поле не найти:

```python error
class Card:
    def __init__(self):
        self.__pin = "1234"

card = Card()
print(card.__pin)
```

Но это не защита от взлома:

```python
class Card:
    def __init__(self):
        self.__pin = "1234"

card = Card()
print(card.__dict__)
print(card._Card__pin)
```

Главная задача двойного подчёркивания — чтобы наследник случайно не перезаписал поле родителя с тем же именем. В обычном коде достаточно одного подчёркивания.

## @property: метод, который выглядит как поле

Писать `acc.balance()` и `acc.set_balance(10)` не очень удобно. Декоратор `@property` превращает метод в атрибут: его читают **без скобок**.

```python
class Account:
    def __init__(self, balance):
        self._balance = balance

    @property
    def balance(self):
        return self._balance

acc = Account(100)
print(acc.balance)
```

Присвоить такому свойству значение нельзя, пока мы это не разрешили. Получается поле только для чтения:

```python error
class Account:
    @property
    def balance(self):
        return 100

acc = Account()
acc.balance = 1_000_000
```

## Сеттер: проверка при записи

Сеттер объявляется декоратором `@имя.setter`. Он срабатывает при каждом присваивании — даже внутри `__init__`.

```python
class Product:
    def __init__(self, price):
        self.price = price  # здесь уже работает сеттер

    @property
    def price(self):
        return self._price

    @price.setter
    def price(self, value):
        if value < 0:
            raise ValueError("Цена не может быть отрицательной")
        self._price = value

p = Product(100)
p.price = 150
print(p.price)

try:
    p.price = -5
except ValueError as e:
    print("Ошибка:", e)
print(p.price)
```

```warn
Внутри сеттера записывай значение в **другое** имя: `self._price`, а не `self.price`. Иначе сеттер будет вызывать сам себя, пока не случится `RecursionError`.
```

## Вычисляемые свойства

Свойство не обязано что-то хранить. Оно может считаться на лету из других полей и поэтому никогда не «устаревает»:

```python
class Rectangle:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    @property
    def area(self):
        return self.width * self.height

r = Rectangle(3, 4)
print(r.area)
r.width = 10
print(r.area)
```

```tip
Не пиши геттеры и сеттеры «на всякий случай». Начни с обычного атрибута. Когда понадобится проверка, замени его на `@property` — код снаружи (`obj.price`) не изменится.
```

```predict
class T:
    def __init__(self):
        self._v = 1

    @property
    def v(self):
        return self._v * 2

t = T()
t._v = 5
print(t.v)
--- explain
Свойство не хранит значение, а считает его при каждом обращении. Мы поменяли `_v`, и `t.v` сразу показал `10`.
```

```predict
class P:
    def __init__(self, x):
        self.x = x

    @property
    def x(self):
        return self._x

    @x.setter
    def x(self, value):
        self._x = max(0, value)

p = P(-5)
print(p.x)
--- explain
Присваивание `self.x = x` в `__init__` тоже проходит через сеттер, поэтому отрицательное значение сразу обрезано до `0`.
```

```quiz
? Что произойдёт при обращении `obj.__secret` снаружи класса, если в `__init__` написано `self.__secret = 1`?
- Вернётся `1`
+ `AttributeError`
- Вернётся `None`
> Имя переделано в `_ИмяКласса__secret`, поэтому атрибута `__secret` у объекта нет.
```

```quiz
? Как правильно прочитать свойство `area`, объявленное через `@property`?
+ `rect.area`
- `rect.area()`
- `rect.get_area()`
> Свойство читается как обычный атрибут. `rect.area()` попытался бы вызвать полученное число.
```

```exercise
# Площадь и периметр
Напиши класс `Square`, который принимает сторону `side`. Добавь свойства `area` (площадь) и `perimeter` (периметр). Они должны читаться без скобок и меняться вместе со стороной.
--- starter
class Square:
    def __init__(self, side):
        self.side = side

--- tests
s = Square(3)
assert s.area == 9, "Square(3).area → 9"
assert s.perimeter == 12, "Square(3).perimeter → 12"
s.side = 10
assert s.area == 100, "После изменения стороны площадь пересчитывается"
assert s.perimeter == 40, "После изменения стороны периметр пересчитывается"
assert Square(0).area == 0, "Square(0).area → 0"
--- solution
class Square:
    def __init__(self, side):
        self.side = side

    @property
    def area(self):
        return self.side ** 2

    @property
    def perimeter(self):
        return self.side * 4
--- hint
Над каждым из двух методов поставь `@property`, а внутри посчитай результат из `self.side`.
```

```exercise
# Термометр
Напиши класс `Thermometer(celsius)`. Свойство `celsius` можно читать и менять, но значение ниже `-273.15` вызывает `ValueError` (и при создании объекта тоже). Свойство `fahrenheit` тоже читается и записывается: `F = C * 9 / 5 + 32`. Запись в `fahrenheit` меняет `celsius`.
--- starter
class Thermometer:
    def __init__(self, celsius):
        self.celsius = celsius

--- tests
t = Thermometer(100)
assert t.celsius == 100, "celsius хранит переданное значение"
assert t.fahrenheit == 212, "100 °C → 212 °F"
t.fahrenheit = 32
assert t.celsius == 0, "Запись fahrenheit = 32 даёт celsius = 0"
t.celsius = -40
assert t.fahrenheit == -40, "-40 °C → -40 °F"
t.celsius = -273.15
assert t.celsius == -273.15, "Абсолютный ноль разрешён"
def fails(action):
    try:
        action()
    except ValueError:
        return True
    return False
assert fails(lambda: Thermometer(-300)), "Thermometer(-300) → ValueError"
assert fails(lambda: setattr(t, "celsius", -274)), "celsius = -274 → ValueError"
assert fails(lambda: setattr(t, "fahrenheit", -500)), "fahrenheit = -500 → тоже ValueError"
assert t.celsius == -273.15, "Неудачная запись не меняет значение"
--- solution
class Thermometer:
    def __init__(self, celsius):
        self.celsius = celsius

    @property
    def celsius(self):
        return self._celsius

    @celsius.setter
    def celsius(self, value):
        if value < -273.15:
            raise ValueError("Ниже абсолютного нуля")
        self._celsius = value

    @property
    def fahrenheit(self):
        return self.celsius * 9 / 5 + 32

    @fahrenheit.setter
    def fahrenheit(self, value):
        self.celsius = (value - 32) * 5 / 9
--- hint
Храни температуру только в `self._celsius`. Сеттер `fahrenheit` пусть переводит значение и записывает в `self.celsius` — тогда проверка сработает сама.
```

```exercise bug
# Цена с проверкой
У `Product` цена не должна быть отрицательной. Но `Product(-5)` создаётся без ошибки, а цена `0` (бесплатный товар) почему-то не принимается. Найди две ошибки.
--- starter
class Product:
    def __init__(self, price):
        self._price = price

    @property
    def price(self):
        return self._price

    @price.setter
    def price(self, value):
        if value <= 0:
            raise ValueError("Цена не может быть отрицательной")
        self._price = value
--- tests
def fails(action):
    try:
        action()
    except ValueError:
        return True
    return False
assert fails(lambda: Product(-5)), "Product(-5) → ValueError: проверка работает и в __init__"
p = Product(100)
p.price = 10
assert p.price == 10, "Присваивание 10 сохраняется"
assert fails(lambda: setattr(p, "price", -1)), "price = -1 → ValueError"
assert p.price == 10, "Неудачная запись не меняет цену"
p.price = 0
assert p.price == 0, "Ноль допустим"
--- solution
class Product:
    def __init__(self, price):
        self.price = price

    @property
    def price(self):
        return self._price

    @price.setter
    def price(self, value):
        if value < 0:
            raise ValueError("Цена не может быть отрицательной")
        self._price = value
--- hint
В `__init__` присваивай через `self.price`, чтобы сработал сеттер. А в самом сеттере проверь границу: ноль — не отрицательное число.
```

```exercise
# Банковский счёт
Напиши класс `Account(owner)`. Баланс сначала `0` и доступен только для чтения через свойство `balance`. Метод `deposit(amount)` пополняет счёт, `withdraw(amount)` снимает деньги. Если сумма не положительная или денег не хватает, выбрасывай `ValueError`, а баланс не меняй. Свойство `history` возвращает **копию** списка операций: числа со знаком, например `[500, -200]`.
--- starter
class Account:
    def __init__(self, owner):
        self.owner = owner
        self.balance = 0
        self.history = []

--- tests
a = Account("Аня")
assert a.owner == "Аня", "Имя владельца сохраняется"
assert a.balance == 0, "Новый счёт пуст"
a.deposit(500)
a.withdraw(200)
assert a.balance == 300, "500 - 200 = 300"
assert a.history == [500, -200], "history → [500, -200]"
def fails(action, error):
    try:
        action()
    except error:
        return True
    return False
assert fails(lambda: setattr(a, "balance", 10**6), AttributeError), "balance нельзя присвоить напрямую"
assert fails(lambda: a.withdraw(301), ValueError), "Нельзя снять больше, чем есть"
assert fails(lambda: a.deposit(0), ValueError), "deposit(0) → ValueError"
assert fails(lambda: a.withdraw(-50), ValueError), "withdraw(-50) → ValueError"
assert a.balance == 300 and a.history == [500, -200], "Ошибочные операции ничего не меняют"
a.history.append(999)
assert a.history == [500, -200], "history возвращает копию, снаружи её не испортить"
a.withdraw(300)
assert a.balance == 0, "Можно снять всё до нуля"
b = Account("Бек")
assert b.balance == 0 and b.history == [], "У каждого счёта своя история"
--- solution
class Account:
    def __init__(self, owner):
        self.owner = owner
        self._balance = 0
        self._history = []

    @property
    def balance(self):
        return self._balance

    @property
    def history(self):
        return list(self._history)

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("Сумма должна быть положительной")
        self._balance += amount
        self._history.append(amount)

    def withdraw(self, amount):
        if amount <= 0 or amount > self._balance:
            raise ValueError("Нельзя снять такую сумму")
        self._balance -= amount
        self._history.append(-amount)
--- hint
Спрячь данные в `_balance` и `_history`, а наружу отдай свойства без сеттеров. Копию списка даёт `list(...)`. Сначала проверяй сумму, потом меняй баланс.
```
