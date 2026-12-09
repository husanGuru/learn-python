---
title: "Классы и объекты"
xp: 30
minutes: 15
---

Представь игру с сотней персонажей. У каждого есть имя, здоровье и умение получать урон. Можно держать всё в словарях и отдельных функциях, но удобнее объединить **данные** и **действия** над ними. Для этого и нужны классы.

**Класс** — это чертёж. **Объект** (экземпляр) — конкретная вещь, построенная по чертежу.

```python
class Cat:
    pass

tom = Cat()
tom.name = "Том"
print(tom.name)
print(type(tom))
```

Атрибуты можно добавлять на ходу, но так легко что-то забыть. Правильнее задавать их сразу при создании.

## __init__ и self

Метод `__init__` вызывается автоматически, когда создаётся объект. Первый параметр `self` — это сам объект, который сейчас настраивается:

```python
class Cat:
    def __init__(self, name, age):
        self.name = name
        self.age = age

tom = Cat("Том", 3)
luna = Cat("Луна", 5)
print(tom.name, tom.age)
print(luna.name, luna.age)
```

У каждого объекта свои значения атрибутов. `self` ты не передаёшь: Python подставляет его сам.

## Методы

Функция внутри класса называется **методом**. Она видит данные объекта через `self`:

```python
class Hero:
    def __init__(self, name):
        self.name = name
        self.health = 100

    def hurt(self, damage):
        self.health = max(0, self.health - damage)

    def is_alive(self):
        return self.health > 0

hero = Hero("Алиса")
hero.hurt(30)
print(hero.health, hero.is_alive())
hero.hurt(500)
print(hero.health, hero.is_alive())
```

Запись `hero.hurt(30)` — это то же самое, что `Hero.hurt(hero, 30)`.

Если забыть `self` в определении метода, Python пожалуется на лишний аргумент:

```python error
class Dog:
    def bark():
        print("Гав!")

Dog().bark()
```

## Атрибуты класса

Атрибут, объявленный прямо в теле класса, **общий** для всех объектов. Атрибут с `self.` — личный.

```python
class Player:
    count = 0

    def __init__(self, name):
        self.name = name
        Player.count += 1

Player("Ася")
Player("Борис")
print(Player.count)
```

```warn
Не делай изменяемые значения (списки, словари) атрибутами класса, если у каждого объекта должен быть свой. Один `append` изменит список сразу у всех. Создавай такие значения в `__init__`.
```

```python
class Bag:
    items = []   # один список на всех!

    def add(self, item):
        self.items.append(item)

a = Bag()
b = Bag()
a.add("яблоко")
print(b.items)
```

## Объекты в коллекциях

Объекты — обычные значения: их можно класть в списки, передавать в функции и возвращать.

```python
class Book:
    def __init__(self, title, pages):
        self.title = title
        self.pages = pages

shelf = [Book("Дюна", 700), Book("Маленький принц", 90)]
longest = max(shelf, key=lambda book: book.pages)
print(longest.title)
```

```predict
class A:
    n = 5

x = A()
x.n += 1
print(x.n, A.n)
--- explain
`x.n += 1` читает `5` у класса, но записывает `6` как **личный** атрибут объекта `x`. Атрибут класса `A.n` остаётся `5`.
```

```predict
class P:
    def __init__(self, x):
        self.x = x

a = P(1)
b = a
b.x = 2
c = P(1)
print(a.x, a == c)
--- explain
`b = a` — не копия, а второе имя того же объекта, поэтому `a.x` стал `2`. А `a == c` по умолчанию сравнивает объекты по тождеству, и это разные объекты: `False`.
```

```quiz
? Что такое `self` в методе?
- Сам класс
+ Объект, у которого вызвали метод
- Ключевое слово, создающее объект
> Когда пишут `tom.meow()`, Python передаёт `tom` первым аргументом.
```

```quiz
? В теле класса `A` объявлено `n = 5`. Выполнили `x = A()`, `y = A()`, `x.n = 10`. Что напечатает `print(y.n)`?
+ `5`
- `10`
- Ошибку
> Присваивание `x.n = 10` создаёт личный атрибут у `x`. Атрибут класса не меняется, и `y` видит его.
```

```exercise
# Прямоугольник
Напиши класс `Rectangle` с атрибутами `width` и `height` и методами `area()` (площадь) и `perimeter()` (периметр).
--- starter
class Rectangle:
    def __init__(self, width, height):
        pass
--- tests
r = Rectangle(3, 4)
assert r.width == 3 and r.height == 4, "Объект хранит width и height"
assert r.area() == 12, "Площадь 3 на 4 равна 12"
assert r.perimeter() == 14, "Периметр 3 на 4 равен 14"
r.width = 10
assert r.area() == 40, "После изменения width площадь пересчитывается"
assert Rectangle(0, 7).area() == 0, "Нулевая ширина — площадь 0"
--- solution
class Rectangle:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def area(self):
        return self.width * self.height

    def perimeter(self):
        return 2 * (self.width + self.height)
--- hint
Сохрани параметры в `self.width` и `self.height`, а в методах считай по этим атрибутам.
```

```exercise
# Банковский счёт
Напиши класс `Account`. При создании получает `owner` и необязательный `balance` (по умолчанию 0). Метод `deposit(amount)` пополняет счёт. Метод `withdraw(amount)` снимает деньги и возвращает `True`; если денег не хватает, баланс не меняется и возвращается `False`.
--- starter
class Account:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance

    def deposit(self, amount):
        pass

    def withdraw(self, amount):
        pass
--- tests
a = Account("Аня")
assert a.owner == "Аня" and a.balance == 0, "Новый счёт пустой"
a.deposit(100)
assert a.balance == 100, "deposit увеличивает баланс"
assert a.withdraw(30) is True and a.balance == 70, "Снятие 30 из 100"
assert a.withdraw(71) is False, "Нельзя снять больше, чем есть"
assert a.balance == 70, "Неудачное снятие не меняет баланс"
assert a.withdraw(70) is True and a.balance == 0, "Можно снять всё"
b = Account("Боб", 500)
assert b.balance == 500 and a.balance == 0, "Счета независимы"
--- solution
class Account:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance

    def deposit(self, amount):
        self.balance += amount

    def withdraw(self, amount):
        if amount > self.balance:
            return False
        self.balance -= amount
        return True
--- hint
В `withdraw` сначала проверь, хватает ли денег, и сделай ранний `return False`.
```

```exercise bug
# Стек
Класс `Stack`: `push(x)` кладёт элемент, `pop()` возвращает и убирает верхний (или `None`, если стек пуст), `is_empty()` говорит, пуст ли стек. Сейчас `pop` ничего не возвращает, а разные стеки почему-то делят данные. Найди две ошибки.
--- starter
class Stack:
    items = []

    def push(self, x):
        self.items.append(x)

    def pop(self):
        if self.items:
            self.items.pop()

    def is_empty(self):
        return not self.items
--- tests
s = Stack()
assert s.is_empty(), "Новый стек пуст"
s.push(1)
s.push(2)
assert s.pop() == 2, "pop возвращает последний положенный элемент"
assert s.pop() == 1, "Затем предыдущий"
assert s.pop() is None, "pop пустого стека → None"
t = Stack()
t.push("x")
assert Stack().is_empty(), "У нового стека свои данные"
assert not t.is_empty(), "В стеке t лежит элемент"
--- solution
class Stack:
    def __init__(self):
        self.items = []

    def push(self, x):
        self.items.append(x)

    def pop(self):
        if self.items:
            return self.items.pop()
        return None

    def is_empty(self):
        return not self.items
--- hint
Список надо создавать в `__init__`, чтобы он был личным у каждого стека. А в `pop` не хватает `return`.
```

```exercise
# Корзина покупок
Напиши класс `Cart`. Метод `add(name, price, qty=1)` добавляет товар; если товар с таким названием уже есть, увеличивается его количество (цена берётся новая). Метод `remove(name)` убирает товар целиком (если его нет, ничего не происходит). Метод `total()` возвращает общую стоимость, а `count()` — общее количество штук. У каждой корзины свои товары.
--- starter
class Cart:
    def __init__(self):
        pass

    def add(self, name, price, qty=1):
        pass

    def remove(self, name):
        pass

    def total(self):
        pass

    def count(self):
        pass
--- tests
c = Cart()
assert c.total() == 0 and c.count() == 0, "Пустая корзина: 0 и 0"
c.add("хлеб", 5)
c.add("молоко", 12, 2)
assert c.total() == 29, "5 + 12 * 2 = 29"
assert c.count() == 3, "Всего 3 штуки"
c.add("хлеб", 5, 3)
assert c.total() == 44 and c.count() == 6, "Повторное добавление увеличивает количество"
c.remove("молоко")
assert c.total() == 20 and c.count() == 4, "remove убирает товар целиком"
c.remove("икра")
assert c.total() == 20, "Удаление отсутствующего товара не ломает корзину"
assert Cart().total() == 0, "У новой корзины свои товары"
--- solution
class Cart:
    def __init__(self):
        self.items = {}

    def add(self, name, price, qty=1):
        old_qty = self.items.get(name, (0, 0))[1]
        self.items[name] = (price, old_qty + qty)

    def remove(self, name):
        self.items.pop(name, None)

    def total(self):
        return sum(price * qty for price, qty in self.items.values())

    def count(self):
        return sum(qty for price, qty in self.items.values())
--- hint
Храни в `self.items` словарь: название → (цена, количество). Создай его в `__init__`. Пригодятся `get` и `pop(name, None)`.
```
