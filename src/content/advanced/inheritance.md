---
title: "Наследование и super()"
xp: 30
minutes: 15
---

Допустим, в программе есть сотрудники: обычные, менеджеры, стажёры. У всех есть имя и зарплата, но кое-что отличается. Копировать код класса три раза — плохая идея. **Наследование** позволяет взять готовый класс и описать только отличия.

```python
class Animal:
    def __init__(self, name):
        self.name = name

    def eat(self):
        return f"{self.name} ест"

class Dog(Animal):
    def bark(self):
        return f"{self.name}: гав!"

rex = Dog("Рекс")
print(rex.eat())
print(rex.bark())
```

`Dog(Animal)` читается так: «собака — это животное». `Animal` — **родительский** (базовый) класс, `Dog` — **дочерний**. Всё, что умеет родитель, умеет и потомок.

## Переопределение методов

Если в потомке объявить метод с тем же именем, он заменит родительский:

```python
class Animal:
    def speak(self):
        return "..."

    def introduce(self):
        return "Я говорю: " + self.speak()

class Cat(Animal):
    def speak(self):
        return "мяу"

class Cow(Animal):
    def speak(self):
        return "муу"

for animal in [Cat(), Cow(), Animal()]:
    print(animal.introduce())
```

Заметь: метод `introduce` написан один раз в родителе, но вызывает «правильный» `speak` каждого объекта. Это называется **полиморфизм**.

## super(): позвать родителя

Часто потомок хочет не заменить поведение, а **дополнить** его. `super()` даёт доступ к методам родителя:

```python
class Employee:
    def __init__(self, name, salary):
        self.name = name
        self.salary = salary

    def info(self):
        return f"{self.name}, {self.salary}"

class Manager(Employee):
    def __init__(self, name, salary, team_size):
        super().__init__(name, salary)
        self.team_size = team_size

    def info(self):
        return super().info() + f", команда: {self.team_size}"

print(Manager("Ольга", 900, 5).info())
```

Если у потомка есть свой `__init__`, родительский сам **не вызовется**. Забудешь `super().__init__` — атрибутов не будет:

```python error
class Base:
    def __init__(self):
        self.value = 1

class Child(Base):
    def __init__(self):
        self.other = 2

print(Child().value)
```

## Проверка типов

`isinstance` учитывает наследование: объект потомка считается и объектом родителя.

```python
class Animal:
    pass

class Dog(Animal):
    pass

d = Dog()
print(isinstance(d, Dog))
print(isinstance(d, Animal))
print(type(d) == Animal)
print(issubclass(Dog, Animal))
```

Все классы в Python неявно наследуются от `object`. Порядок, в котором Python ищет метод, можно посмотреть так:

```python
class A:
    pass

class B(A):
    pass

print([cls.__name__ for cls in B.__mro__])
```

```info
Свои исключения тоже создают через наследование: `class NotEnoughMoney(Exception): pass`. Такое исключение можно бросить через `raise` и поймать в `except`.
```

```tip
Наследуй, только когда верно «X — это Y». Машина **имеет** двигатель, а не является им, поэтому двигатель лучше хранить атрибутом (это называют композицией).
```

```predict
class A:
    def hi(self):
        return "A"

class B(A):
    def hi(self):
        return "B" + super().hi()

class C(A):
    def hi(self):
        return "C" + super().hi()

class D(B, C):
    pass

print(D().hi())
--- explain
Порядок поиска (MRO) для `D`: `D, B, C, A, object`. `super()` в `B` передаёт управление не прямому родителю `A`, а следующему по MRO — классу `C`. Получается `B` + `C` + `A`.
```

```predict
class Base:
    def __init__(self):
        self.setup()

    def setup(self):
        self.mode = "base"

class Child(Base):
    def setup(self):
        self.mode = "child"

print(Child().mode)
--- explain
Метод ищется по классу **объекта**, а не по классу, где написан вызов. Родительский `__init__` вызвал `self.setup()`, и сработала версия из `Child`.
```

```quiz
? У `Child` есть свой `__init__`. Когда выполнится `__init__` родителя?
- Всегда, автоматически перед дочерним
+ Только если вызвать его явно, например через `super().__init__()`
- Никогда
> Дочерний метод полностью заменяет родительский, пока ты сам не позовёшь его.
```

```quiz
? Класс `B` наследует `A`. Что вернёт `isinstance(B(), A)`?
+ `True`
- `False`
- Ошибку
> Объект дочернего класса является и объектом родительского.
```

```exercise
# Звуки животных
Дан класс `Animal`. Напиши потомков `Dog` и `Cat`, переопределив в них только метод `sound()`: собака говорит `гав`, кошка — `мяу`.
--- starter
class Animal:
    def __init__(self, name):
        self.name = name

    def sound(self):
        return "..."

    def speak(self):
        return f"{self.name} говорит {self.sound()}"

class Dog(Animal):
    pass

class Cat(Animal):
    pass
--- tests
assert Dog("Рекс").speak() == "Рекс говорит гав", "Собака говорит гав"
assert Cat("Мурка").speak() == "Мурка говорит мяу", "Кошка говорит мяу"
assert Animal("Кто-то").speak() == "Кто-то говорит ...", "Родительский класс не изменён"
assert issubclass(Dog, Animal) and issubclass(Cat, Animal), "Dog и Cat наследуют Animal"
assert "speak" not in Dog.__dict__ and "speak" not in Cat.__dict__, "speak наследуется, его не нужно переписывать"
--- solution
class Animal:
    def __init__(self, name):
        self.name = name

    def sound(self):
        return "..."

    def speak(self):
        return f"{self.name} говорит {self.sound()}"

class Dog(Animal):
    def sound(self):
        return "гав"

class Cat(Animal):
    def sound(self):
        return "мяу"
--- hint
Внутри каждого потомка объяви `def sound(self):` и верни нужную строку.
```

```exercise
# Менеджер с бонусом
Напиши класс `Manager`, наследующий `Employee`. Он получает `name`, `salary` и `bonus`. Метод `pay()` возвращает зарплату родителя плюс бонус. Используй `super()`.
--- starter
class Employee:
    def __init__(self, name, salary):
        self.name = name
        self.salary = salary

    def pay(self):
        return self.salary

class Manager(Employee):
    pass
--- tests
assert issubclass(Manager, Employee), "Manager наследует Employee"
m = Manager("Ольга", 1000, 250)
assert m.name == "Ольга" and m.salary == 1000, "Имя и зарплата сохранены"
assert m.bonus == 250, "Бонус сохранён в self.bonus"
assert m.pay() == 1250, "pay() = зарплата + бонус"
assert Manager("Ян", 500, 0).pay() == 500, "Бонус 0 — только зарплата"
assert Employee("Лев", 700).pay() == 700, "Обычный сотрудник без изменений"
assert "super()" in _code, "Используй super()"
--- solution
class Employee:
    def __init__(self, name, salary):
        self.name = name
        self.salary = salary

    def pay(self):
        return self.salary

class Manager(Employee):
    def __init__(self, name, salary, bonus):
        super().__init__(name, salary)
        self.bonus = bonus

    def pay(self):
        return super().pay() + self.bonus
--- hint
В `__init__` вызови `super().__init__(name, salary)` и сохрани бонус. В `pay` прибавь `self.bonus` к `super().pay()`.
```

```exercise bug
# Менеджер с бонусом, версия 2
`Manager` должен хранить бонус и платить `salary + bonus`, а `describe()` из `Employee` должен печатать итоговую выплату. Сейчас `Manager(...)` падает при создании или уходит в бесконечную рекурсию. Найди две ошибки.
--- starter
class Employee:
    def __init__(self, name, salary):
        self.name = name
        self.salary = salary

    def pay(self):
        return self.salary

    def describe(self):
        return f"{self.name}: {self.pay()}"

class Manager(Employee):
    def __init__(self, name, salary, bonus):
        self.bonus = bonus

    def pay(self):
        return self.pay() + self.bonus
--- tests
m = Manager("Ольга", 1000, 250)
assert m.name == "Ольга" and m.salary == 1000, "Имя и зарплата сохранены через родителя"
assert m.pay() == 1250, "pay() = 1000 + 250"
assert m.describe() == "Ольга: 1250", "describe использует pay менеджера"
assert Employee("Лев", 700).describe() == "Лев: 700", "Обычный сотрудник не изменился"
--- solution
class Employee:
    def __init__(self, name, salary):
        self.name = name
        self.salary = salary

    def pay(self):
        return self.salary

    def describe(self):
        return f"{self.name}: {self.pay()}"

class Manager(Employee):
    def __init__(self, name, salary, bonus):
        super().__init__(name, salary)
        self.bonus = bonus

    def pay(self):
        return super().pay() + self.bonus
--- hint
В `__init__` нужно позвать родителя. А в `pay` вызов `self.pay()` вызывает сам себя — обратись к родителю через `super()`.
```

```exercise
# Служба доставки
Базовый класс `Delivery` получает вес посылки `weight` (кг). Его метод `cost()` равен `100 + 20 * weight`. Напиши два потомка. `Express` стоит в два раза дороже обычной доставки. `Pickup` (самовывоз) всегда бесплатен. Ещё напиши функцию `total_cost(parcels)`, которая складывает стоимость списка доставок.
--- starter
class Delivery:
    def __init__(self, weight):
        self.weight = weight

    def cost(self):
        pass

class Express(Delivery):
    pass

class Pickup(Delivery):
    pass

def total_cost(parcels):
    pass
--- tests
assert Delivery(3).cost() == 160, "Обычная: 100 + 20 * 3 = 160"
assert Delivery(0).cost() == 100, "При весе 0 остаётся базовая цена 100"
assert Express(3).cost() == 320, "Экспресс вдвое дороже"
assert Express(10).cost() == 600, "Express(10) → 600"
assert Pickup(50).cost() == 0, "Самовывоз бесплатный"
assert issubclass(Express, Delivery) and issubclass(Pickup, Delivery), "Оба класса наследуют Delivery"
assert total_cost([Delivery(1), Express(1), Pickup(1)]) == 360, "120 + 240 + 0 = 360"
assert total_cost([]) == 0, "Пустой список → 0"
--- solution
class Delivery:
    def __init__(self, weight):
        self.weight = weight

    def cost(self):
        return 100 + 20 * self.weight

class Express(Delivery):
    def cost(self):
        return super().cost() * 2

class Pickup(Delivery):
    def cost(self):
        return 0

def total_cost(parcels):
    return sum(p.cost() for p in parcels)
--- hint
В `Express.cost` удвой результат `super().cost()`. Функции `total_cost` не нужно знать, какого класса каждая посылка: у всех есть `cost()`.
```
