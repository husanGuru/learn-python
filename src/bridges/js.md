---
title: Python для JS/TS-разработчика
---
## overview
Если вы пишете на JavaScript или TypeScript, Python покажется знакомым: динамическая типизация, сборщик мусора, функции как значения, замыкания, async/await. Основные отличия лежат в синтаксисе и в строгости.

**Синтаксис.** Блоки задаются отступами и двоеточием, а не `{}`. Точки с запятой не нужны, `else if` пишется `elif`, а `&&`, `||`, `!` заменены словами `and`, `or`, `not`.

**Типы строже.** Нет `===` и приведения «на лету»: `"5" + 1` вызывает `TypeError`, а `==` не приводит типы. Вместо `null` и `undefined` есть один `None`. В условиях ложны `0`, `""`, `None`, пустые `[]`, `{}`, `()`, `set()`, причём пустой список ложен (в JS `[]` истинно).

**Числа.** `int` не переполняется, `/` всегда даёт `float`, целочисленное деление — `//`, степень — `**`. Операторов `++` и `--` нет.

**Данные.** `list` ≈ Array, `dict` ≈ Object/Map (ключи в кавычках, доступ только `d["k"]`), `tuple` — неизменяемый список, `set` — Set. Есть срезы `a[1:3]` и распаковка `a, b = b, a`. Шаблонные строки заменены f-строками: `f"{x}"`. Вместо `map`/`filter` обычно пишут comprehensions: `[x*2 for x in xs if x]`.

**Объекты.** Нет `this`: первый параметр метода явный и называется `self`. Особые методы `__init__`, `__str__`, `__eq__` (dunder) заменяют `constructor`, `toString` и перегрузку операторов.

**Ошибки.** `try/except/finally` вместо `try/catch/finally`, `raise` вместо `throw`. Принят стиль EAFP: «проще попросить прощения»: пробуем и ловим исключение.

**Модули и окружение.** `import` работает как ESM, но ищет файлы по `sys.path`. Вместо `npm` и `node_modules` — `pip`, виртуальное окружение `venv` или `uv`.

**Типы.** Аннотации `def f(x: int) -> str` похожи на TS, но рантайм их не проверяет: нужен отдельный `mypy` или `pyright`.

**Параллелизм.** `async/await` и `asyncio` близки к промисам и event loop Node. Из-за GIL потоки не ускоряют вычисления, для CPU-задач берут процессы.

| JavaScript | Python |
|---|---|
| `console.log(x)` | `print(x)` |
| `null` / `undefined` | `None` |
| `true` / `false` | `True` / `False` |
| `arr.length` | `len(arr)` |
| `arr.push(x)` | `arr.append(x)` |
| `` `a ${b}` `` | `f"a {b}"` |
| `x ** 2`, `Math.floor(a/b)` | `x ** 2`, `a // b` |
| `for (const x of xs)` | `for x in xs:` |
| `arr.map(f)` | `[f(x) for x in arr]` |
| `{a: 1}` | `{"a": 1}` |
| `obj?.a ?? 0` | `d.get("a", 0)` |
| `a === b` | `a == b` |
| `typeof x` | `type(x)` |
| `x instanceof A` | `isinstance(x, A)` |
| `throw new Error()` | `raise ValueError()` |
| `() => x` | `lambda: x` |
| `...rest` | `*rest` |
| `import {a} from "m"` | `from m import a` |

## basics/intro
Python знаком по духу: интерпретируемый, динамический, со сборщиком мусора. Только вместо V8 и Node вы запускаете `python файл.py` (или код прямо в браузере, как здесь). Есть REPL, аналог консоли Node.

Главное отличие: тут нет компиляции в бандл и нет `package.json` на старте. Один файл `.py` уже программа.

Ловушка: Python 2 и Python 3 — разные языки, сейчас нужен только третий. А отступы это синтаксис, а не форматирование: неверный отступ даст `IndentationError`.

## basics/print
`print()` ↔ `console.log()`, но с управлением вывода. Несколько аргументов печатаются через пробел, и объединять их в строку не нужно. Параметры `sep` и `end` задают разделитель и конец строки (в JS перевода строки не избежать).

```js
console.log("a", "b");
process.stdout.write("без переноса");
```
```python
print("a", "b", sep="-")
print("без переноса", end="")
print()
```

Ловушка: `print` ничего не возвращает (`None`), а вывод объектов делается через `str()`, а не JSON.

## basics/comments
Однострочные комментарии начинаются с `#`, а не `//`. Блочных `/* */` нет: используют несколько строк с `#`. Тройные кавычки `"""..."""` часто принимают за комментарий, но это строка. Если она стоит первой в функции, то становится докстрингом, аналогом JSDoc, который доступен через `help()`.

Стиль: PEP 8 играет роль ESLint/Prettier: 4 пробела, `snake_case` для функций и переменных (не `camelCase`), `PascalCase` для классов, `UPPER_CASE` для констант.

Ловушка: констант в языке нет, `UPPER_CASE` лишь договорённость.

## basics/variables
Нет `let`, `const` и `var`: переменная создаётся присваиванием. `const` отсутствует, имена можно перепривязывать. Тип у значения, а не у имени, так что `x = 1; x = "a"` допустимо.

Области видимости блочной нет: у `if`, `for`, `while` собственной области нет, а область есть только у функции и модуля. Переменная цикла живёт и после него.

```python
for i in range(3):
    pass
print(i)  # 2, а не ошибка
```

Есть множественное присваивание `a, b = 1, 2` и обмен `a, b = b, a`. Ловушка: использовать имя до присваивания — `NameError`, а не `undefined`.

## basics/numbers
В JS все числа `double`, в Python два типа: `int` и `float`. `int` имеет произвольную точность, поэтому нет `Number.MAX_SAFE_INTEGER` и не нужен `BigInt`.

```python
print(7 / 2)    # 3.5, / всегда float
print(7 // 2)   # 3, целочисленное деление
print(-7 // 2)  # -4, округление вниз
print(2 ** 100) # степень без переполнения
print(7 % 3)
```

Нет `++` и `--`: пишите `x += 1`. Математика в модуле `math`, а не в глобальном `Math`. Ловушка: `0.1 + 0.2 != 0.3`, как и в JS, а `//` округляет к минус бесконечности, не к нулю.

## basics/strings
Строки неизменяемы, как в JS, и в одинарных или двойных кавычках; обратные кавычки не работают. Тройные кавычки дают многострочный текст. Длина через `len(s)`, а не `.length`. Индексы бывают отрицательными: `s[-1]` — последний символ (в JS `s.at(-1)`).

```python
s = "привет"
print(len(s), s[0], s[-1], s * 2)
# s[0] = "П"  # TypeError: строки неизменяемы
```

Склеивать можно только строки: `"a" + 1` ведёт к `TypeError`. Зато работают `*` для повтора и `in` для проверки подстроки. Ловушка: символа как отдельного типа нет, это строка длиной 1.

## basics/string-methods
Методы почти те же, но с другими именами: `trim` → `strip`, `toUpperCase` → `upper`, `includes` → `in`, `startsWith` → `startswith`, `indexOf` → `find` (даёт `-1`) или `index` (бросает ошибку), `split` и `replace` как в JS.

```python
s = "  a,b,c  "
print(s.strip().split(","))
print(", ".join(["x", "y"]))  # join вызывают у разделителя
```

Главная ловушка: `join` вызывается у строки-разделителя, а не у списка. Другая: строки неизменяемы, поэтому `s.upper()` возвращает новую строку и ничего не меняет, а `s.replace()` заменяет все вхождения по умолчанию.

## basics/fstrings
f-строки `f"..."` ↔ шаблонные строки `` `...${}` ``. Вместо `${x}` пишут `{x}`, внутри допустимо любое выражение. Есть спецификаторы формата, которых в JS нет: `{x:.2f}`, `{n:05d}`, `{n:,}`, `{x:>10}`.

```js
`Цена: ${price.toFixed(2)}`
```
```python
price = 3.14159
print(f"Цена: {price:.2f}")
print(f"{price = }")  # выведет price = 3.14159
```

Ловушка: префикс `f` обязателен, иначе фигурные скобки останутся текстом. Чтобы вывести саму скобку, удвойте её: `{{`.

## basics/type-conversion
Python не приводит типы неявно: `"5" + 1` — `TypeError`, а не `"51"`. Преобразование всегда явное: `int()`, `float()`, `str()`, `bool()`. Это замена `Number()`, `parseInt` и `String()`.

```python
print(int("5") + 1)
print(float("2.5"))
print(int(3.9))  # 3, отбрасывает дробную часть
# int("abc")  # ValueError, а не NaN
```

`NaN` вместо ошибки не возвращается, поэтому неверный ввод нужно ловить через `try/except`. Ловушка: `int("3.5")` тоже ошибка, сначала нужно `float`. Зато `bool("False")` равно `True`, потому что строка непустая.

## basics/input
`input()` ↔ `readline`/`prompt`: читает строку из stdin и **блокирует** программу, без колбэков и промисов. Прочитанное всегда строка, так что число нужно превратить сами.

```js
const rl = require("readline").createInterface({ input: process.stdin });
rl.question("Имя? ", (name) => console.log(name));
```
```python static
name = input("Имя? ")
age = int(input("Возраст? "))
```

Ловушка: `input("1") + input("2")` даст `"12"`, а не 3. Забывать `int()` — самая частая ошибка новичков.

## basics/booleans
`true`/`false` пишутся `True`/`False` с большой буквы. Операторы `and`, `or`, `not`, а не `&&`, `||`, `!`. Сравнение `==` **не приводит типы** (`1 == "1"` ложно), поэтому `===` не нужен. `is` проверяет тождество объектов, его используют только для `None`: `x is None`.

Истинность: ложны `0`, `""`, `None`, `[]`, `{}`, `()`, `set()`. В отличие от JS, пустой список ложен, а `"0"` истинна.

```python
print(1 < 2 < 3)  # цепочка сравнений
print([] or "по умолчанию")
```

`and`/`or` возвращают операнд, как `&&`/`||`. Ловушка: `is` вместо `==` для чисел и строк работает случайно.

## basics/if-else
`if (x) {} else if (y) {} else {}` превращается в `if x:` / `elif y:` / `else:`. Скобки вокруг условия не нужны, фигурные скобки заменены двоеточием и отступом. Тернарный оператор выглядит иначе: `a if cond else b`, вместо `cond ? a : b`.

```python
age = 20
status = "взрослый" if age >= 18 else "ребёнок"
if 18 <= age < 65:
    print(status)
```

Ловушка: смешивать табы и пробелы, а также писать `=` вместо `==` в условии: присваивание в `if` — синтаксическая ошибка (для этого есть `:=`). Пустое тело блока записывают как `pass`.

## basics/match
`match` похож на `switch`, но мощнее: это сопоставление с образцом. Нет `break` и нет проваливания (fall-through), выполняется только первая подошедшая ветка. Вместо `default` — `case _`.

```python
cmd = ("go", "north")
match cmd:
    case ("go", direction):
        print("идём", direction)
    case ("quit",):
        print("выход")
    case _:
        print("?")
```

Образец может разбирать структуру: кортежи, списки, словари, классы, а также условие `if` (guard). Ловушка: имя в `case` не сравнивается, а **связывается**, поэтому `case x` совпадёт с чем угодно. Для сравнения с константой используют литерал или имя с точкой.

## basics/while
`while (cond) {}` превращается в `while cond:`. Нет `do...while`: используют `while True:` с `break`. Нет `++`, поэтому счётчик увеличивают как `i += 1`.

```python
n = 0
while n < 3:
    n += 1
print(n)
```

Особенность: у `while` есть ветка `else`, которая выполнится, если цикл закончился без `break`. Ловушка: забыть изменить условие и получить бесконечный цикл. Остановить его в браузере можно кнопкой остановки, в терминале — Ctrl+C.

## basics/for-range
`for (const x of xs)` ↔ `for x in xs:`. Классического `for (i=0; i<n; i++)` нет: используют `range(n)`, `range(a, b)`, `range(a, b, step)`. Конец не включается. `for...in` в Python перебирает **значения**, а не ключи, в отличие от JS.

```python
for i in range(3):
    print(i)
for i, x in enumerate(["a", "b"]):
    print(i, x)
for k, v in {"a": 1}.items():
    print(k, v)
```

`enumerate` заменяет индекс из `forEach((x, i) => ...)`, `zip` объединяет несколько последовательностей. Ловушка: `range` ленив, это не список, и при выводе показывается как `range(0, 3)`.

## basics/break-continue
`break` и `continue` работают как в JS, но меток (`label:`) нет. Зато у `for` и `while` есть уникальная ветка `else`: она выполняется, если цикл завершился **без** `break`. Это удобно для поиска.

```python
for n in [1, 3, 5]:
    if n % 2 == 0:
        print("чётное", n)
        break
else:
    print("чётных нет")
```

Ловушка: `else` здесь не про «иначе, если условие ложно», а про «не было break». Если читать как «иначе», код сбивает с толку, так что используйте его редко и с комментарием.

## basics/nested-loops
Вложенные циклы работают как в JS, но выйти из внутреннего и внешнего одновременно `break` не может, а меток нет. Решения: вынести циклы в функцию и сделать `return`, использовать флаг или `for/else`.

```python
for i in range(1, 4):
    print(*[i * j for j in range(1, 4)])
```

Здесь сразу видны две идиомы: comprehension вместо внутреннего цикла и `*` для распаковки в аргументы. Ловушка: переменные циклов не изолированы блоком, поэтому одинаковые имена `i` во внешнем и внутреннем циклах затирают друг друга.

## basics/lists
`list` ↔ `Array`: изменяемый, может хранить разные типы, растёт сам. Длина через `len(xs)`, а не `.length`. Отрицательные индексы работают: `xs[-1]`. Выход за границы даёт `IndexError`, а не `undefined`.

```python
xs = [1, 2, 3]
xs.append(4)
print(len(xs), xs[-1], 2 in xs)
ys = xs        # та же ссылка, не копия!
ys.append(5)
print(xs)
```

Ловушка: присваивание копирует **ссылку**, как с объектами в JS. Копия делается через `xs.copy()` или `xs[:]` (в JS это `[...xs]`). Сравнение `==` сравнивает содержимое, в JS сравнивались бы ссылки.

## basics/list-methods
Соответствия: `push` → `append`, `pop` → `pop`, `shift` → `pop(0)`, `unshift` → `insert(0, x)`, `concat`/spread → `+` или `extend`, `indexOf` → `index`, `reverse` → `reverse`, `includes` → `in`.

```python
xs = [3, 1, 2]
print(xs.sort())     # None!
print(xs)            # [1, 2, 3]
print(sorted([3, 1, 2], reverse=True))
```

Главная ловушка: `sort()` и `reverse()` меняют список **на месте** и возвращают `None`, поэтому `xs = xs.sort()` затирает список. Для новой копии есть `sorted()`. У `sort` нет сравнивающей функции, как у JS, вместо неё параметр `key=`. Строки по умолчанию в JS сортируются как текст, числа тут как числа.

## basics/slicing
Срезы `xs[start:stop:step]` заменяют `slice`, `substring` и часть `splice`. Конец не включается, границы можно опускать, индексы могут быть отрицательными, выход за границы не ошибка. Работают у списков, строк и кортежей.

```python
xs = [0, 1, 2, 3, 4, 5]
print(xs[1:4], xs[:2], xs[-2:], xs[::2], xs[::-1])
print("python"[1:3])
```

`xs[::-1]` разворачивает последовательность. Срез всегда создаёт **новый** объект (поверхностную копию). Ловушка: `xs[5]` за границей ошибка `IndexError`, а `xs[5:10]` просто даст пустой список.

## basics/tuples
`tuple` — неизменяемый список, чего нет в JS (ближайшее — `Object.freeze([...])`). Пишется в круглых скобках; кортеж из одного элемента требует запятой: `(1,)`. Его удобно возвращать из функции и распаковывать, как деструктуризацию массива.

```js
const [a, b] = [1, 2];
```
```python
a, b = 1, 2
point = (3, 4)
x, y = point
first, *rest = [1, 2, 3]
print(x, y, rest)
```

Кортеж можно использовать ключом словаря, список нельзя. Ловушка: `(1)` это просто число в скобках, а не кортеж. Изменить элемент нельзя: `TypeError`.

## basics/dicts
`dict` ↔ `Object`/`Map`, но ключи в кавычках, доступ только через `d["k"]`, а не `d.k`. Обращение к несуществующему ключу бросает `KeyError`, а не возвращает `undefined`. Порядок вставки сохраняется.

```python
user = {"name": "Аня", "age": 30}
print(user.get("email", "нет"))   # как user.email ?? "нет"
user["city"] = "Минск"
for k, v in user.items():
    print(k, v)
print("name" in user)
```

Вместо spread `{...a, ...b}` используют `{**a, **b}` или `a | b`. Ключами могут быть числа и кортежи, а не только строки. Ловушка: удаление через `del d[k]` или `d.pop(k)`, а не `delete`.

## basics/sets
`set` ↔ `Set`, но с операциями над множествами из коробки: `|` объединение, `&` пересечение, `-` разность, `^` симметричная разность. Пустое множество создают через `set()`, так как `{}` это пустой **dict**.

```python
a = {1, 2, 3}
b = {3, 4}
print(a | b, a & b, a - b)
print(list(set([1, 1, 2])))  # убрать дубли
```

Элементы должны быть хешируемыми: список в множество положить нельзя, а кортеж можно. Порядок не гарантирован, индексов нет. Добавление через `add`, удаление через `discard` (без ошибки) или `remove`.

## basics/functions
`function f(a) {}` и стрелки превращаются в `def f(a):`. Фигурных скобок нет, есть двоеточие и отступ. Функции — обычные значения, их можно передавать и возвращать. Замыкания работают. Докстринг идёт первой строкой тела.

```python
def greet(name="мир"):
    return f"Привет, {name}!"
print(greet(), greet("Аня"))
```

Главная ловушка: значения по умолчанию вычисляются **один раз** при объявлении, поэтому изменяемое значение разделяется между вызовами.

```python
def add(x, acc=[]):
    acc.append(x)
    return acc
print(add(1), add(2))  # [1, 2] [1, 2]
```

Решение: `acc=None` и создание списка внутри.

## basics/args
`...rest` ↔ `*args` (кортеж), параметры-объект ↔ `**kwargs` (словарь). Spread при вызове тоже со звёздочками: `f(*xs, **opts)`. Главное преимущество: **именованные аргументы** есть в языке, и не нужно передавать объект с опциями.

```python
def show(a, b=2, *args, sep="-", **kw):
    print(a, b, args, sep, kw)
show(1, 5, 6, 7, sep="+", x=1)
show(b=3, a=1)
```

Параметры после `*args` можно передать только по имени, `/` и `*` в сигнатуре задают границы. Ловушка: позиционные аргументы нельзя ставить после именованных при вызове (`SyntaxError`), а лишние или недостающие аргументы ведут к `TypeError`, а не молча игнорируются, как в JS.

## basics/return
Без `return` функция возвращает `None`, а не `undefined`. Вернуть несколько значений можно кортежем и сразу распаковать, вместо объекта или массива.

```python
def min_max(xs):
    return min(xs), max(xs)
lo, hi = min_max([3, 1, 2])
print(lo, hi)
```

`return` без значения тоже `None`. Ловушка: функции-мутаторы (`list.sort`, `append`) возвращают `None`, поэтому `x = xs.append(1)` даст `None`. Python не требует единого типа результата, но смешивать `None` и значение лучше осознанно. Аннотация `-> int` ничего не проверяет в рантайме.

## basics/scope
Нет `let`/`const`, поэтому действует правило LEGB: Local, Enclosing, Global, Built-in. Блочной области нет. Чтение глобальной переменной в функции работает, а вот присваивание создаёт **новую локальную**. Для изменения нужно объявить `global x` или, для замыканий, `nonlocal x`.

```python
count = 0
def inc():
    global count
    count += 1
inc()
print(count)
```

Без `global` строка `count += 1` даст `UnboundLocalError`: Python видит присваивание и считает имя локальным во всей функции. Ловушка: лучше избегать `global`, а состояние передавать аргументами и возвращать результатом.

## basics/lambda
`lambda x: x * 2` ↔ `x => x * 2`. Но **только одно выражение**: никаких блоков, `return` и присваиваний. Более сложное оформляют через `def`. Часто нужна как `key=` для `sorted`, `min`, `max`.

```python
people = [("Аня", 30), ("Боб", 25)]
print(sorted(people, key=lambda p: p[1]))
print(list(map(lambda x: x * 2, [1, 2, 3])))
print([x * 2 for x in [1, 2, 3]])  # чаще так
```

Вместо `map`/`filter` в Python предпочитают comprehensions. Ловушка: `lambda` в цикле захватывает **переменную**, а не её значение (как `var` в JS), поэтому все лямбды увидят последнее значение. Решение: `lambda x=x: ...`.

## basics/recursion
Рекурсия такая же, как в JS, с одним важным отличием: **оптимизации хвостовых вызовов нет**, а глубина ограничена (около 1000 кадров). Глубже будет `RecursionError`, не переполнение стека как в Node.

```python
def fact(n):
    return 1 if n <= 1 else n * fact(n - 1)
print(fact(20))
print(fact(30))  # int не переполняется
```

Большие числа не страшны: `int` произвольной точности. Для глубоких обходов переписывают рекурсию в цикл со своим стеком. Для мемоизации есть декоратор `functools.cache`. Лимит можно поднять через `sys.setrecursionlimit`, но это маскирует проблему.

## basics/exceptions
Исключения — объекты классов, как `Error` в JS, но их иерархия богаче: `ValueError`, `TypeError`, `KeyError`, `IndexError`, `ZeroDivisionError`, все наследуют `Exception`. Python **часто бросает** ошибки там, где JS молчит: `1/0`, `int("abc")`, `d["нет"]`, `[][0]` вместо `Infinity`, `NaN`, `undefined`.

```python static
print([1, 2][5])
```

Этот код упадёт с `IndexError` и покажет traceback: стек вызовов от старого к новому, снизу строка с причиной. Читайте traceback снизу вверх. Ловушка: ошибки не молчат, и это хорошо, потому что баги находятся раньше.

## basics/try-except
`try/catch/finally` ↔ `try/except/else/finally`. Можно несколько `except` для разных типов, а не одну ветку с проверкой `instanceof`. Ветка `else` выполняется, если ошибки не было.

```python
try:
    n = int("x")
except ValueError as e:
    print("плохое число:", e)
else:
    print(n)
finally:
    print("всегда")
```

Идиома **EAFP**: «лучше попросить прощения, чем разрешения»: пробуем действие и ловим исключение, а не проверяем условия заранее (LBYL). Ловушка: голый `except:` ловит всё, включая Ctrl+C. Ловите конкретные типы, а `except Exception` оставляйте для верхнего уровня.

## basics/raise
`throw new Error("...")` ↔ `raise ValueError("...")`. Бросать можно только исключения, а не любое значение. Свой тип создаётся наследованием от `Exception`. Внутри `except` голый `raise` пробрасывает ошибку дальше, а `raise X from e` сохраняет причину (`cause`).

```python
class NegativeError(Exception):
    pass

def sqrt(x):
    if x < 0:
        raise NegativeError(f"{x} < 0")
    return x ** 0.5

try:
    sqrt(-1)
except NegativeError as e:
    print(e)
```

Ловушка: `raise` выбирает подходящий встроенный тип (`ValueError` для плохого значения, `TypeError` для плохого типа), а не всегда общий `Exception`.

## basics/imports
`import` ↔ ESM, но разрешение работает иначе: Python ищет модуль по `sys.path`, а имя файла `foo.py` и есть модуль `foo`. Нет `export`: доступно всё, что определено на верхнем уровне. Формы: `import math`, `from math import sqrt`, `import numpy as np`.

```js
import { sqrt } from "./m.js";
```
```python
from math import sqrt
print(sqrt(16))
if __name__ == "__main__":
    print("запущен как скрипт")
```

`if __name__ == "__main__":` защищает код от запуска при импорте: аналог проверки «это точка входа». Ловушка: файл с именем как у стандартной библиотеки (`random.py`) затеняет её. Избегайте `from m import *`.

## basics/stdlib-tour
В Python «батарейки включены»: многое, ради чего в Node ставят пакеты, уже есть в стандартной библиотеке без `npm install`: `math`, `random`, `datetime` (вместо `Date` и dayjs), `json` (`json.loads`/`dumps` вместо `JSON.parse`/`stringify`), `collections`, `re`, `pathlib`, `os`.

```python
import json
from collections import Counter

data = json.loads('{"a": [1, 2]}')
print(data["a"], Counter("hello").most_common(1))
print(json.dumps({"x": 1}, indent=2))
```

`Counter` и `defaultdict` избавляют от ручной инициализации ключей. Ловушка: `json.loads` возвращает `dict`, поэтому доступ идёт `data["a"]`, а не `data.a`, а `None` превращается в `null` и обратно.

## basics/files
`fs.readFileSync`/`writeFileSync` ↔ `open()`. Идиома `with open(...) as f:` закрывает файл сама, даже при ошибке (в JS для этого нужен `try/finally`). Режимы: `"r"`, `"w"` (стирает файл!), `"a"`. Укажите `encoding="utf-8"`.

```python
with open("a.txt", "w", encoding="utf-8") as f:
    f.write("строка 1\n")
with open("a.txt", encoding="utf-8") as f:
    for line in f:
        print(line.strip())
```

Файл итерируется по строкам напрямую, без `split("\n")`. Ловушка: `write` не добавляет `\n` сам, а строки из файла приходят **с** `\n` на конце. Нет файла в режиме `"r"` — `FileNotFoundError`.

## basics/project-guess
Игра «угадай число» собирает пройденное: `random.randint(a, b)` вместо `Math.floor(Math.random()*...)`, цикл `while` и `input()`. Ввод блокирует выполнение, как синхронный `prompt`, без `readline` и колбэков.

```python
import random
secret = random.randint(1, 10)
guess = 7
print("угадал" if guess == secret else "мимо")
```

Ловушка: `input()` возвращает строку, и `"5" == 5` ложно без ошибки (`==` не приводит типы). Это частая причина, почему «игра не угадывает». Приведите ввод к `int` и обработайте `ValueError` через `try/except`.

## basics/project-todo
Список дел: `list` словарей (как массив объектов) и сохранение в файл. Привычный JS-подход работает: хранить `[{"title": "...", "done": False}]` и записывать через `json`.

```python
import json
todos = [{"title": "хлеб", "done": False}]
todos.append({"title": "молоко", "done": True})
print([t["title"] for t in todos if not t["done"]])
print(json.dumps(todos, ensure_ascii=False))
```

Отличия: ключи только через `t["title"]`, булевы значения `True`/`False`, фильтр через comprehension вместо `.filter`. Ловушка: `json.dumps` по умолчанию экранирует кириллицу, поэтому нужен `ensure_ascii=False`. Обновляйте элементы на месте: словари изменяемы.

## advanced/comprehensions
Comprehension объединяет `map` и `filter` в одно выражение, причём без цепочки колбэков. Работает и для `dict`, и для `set`, а не только для списков.

```js
const r = xs.filter(x => x % 2 === 0).map(x => x * x);
```
```python
xs = [1, 2, 3, 4]
print([x * x for x in xs if x % 2 == 0])
print({x: x * x for x in xs})
```

Ловушка: круглые скобки дают не кортеж, а генератор (ленивый, одноразовый). Вложенные циклы читаются слева направо, как обычные `for`, и длинные цепочки лучше разбить на несколько строк.

## advanced/unpacking
Распаковка похожа на деструктуризацию, но идёт по позиции, а не по имени: `a, b = pair`. Остаток собирает `*rest`, как `...rest` в JS. Словари распаковываются через `**`, как spread объекта.

```js
const [a, ...rest] = [1, 2, 3];
const merged = { ...x, ...y };
```
```python
a, *rest = [1, 2, 3]
x, y = {"a": 1}, {"b": 2}
print(a, rest, {**x, **y})
```

Отличия: `d = {"a": 1}; a = d["a"]`: деструктуризации словаря по ключам нет. Ловушка: число имён слева должно совпасть с числом элементов, иначе `ValueError` (JS молча даёт `undefined`).

## advanced/iterators
Протокол итератора знаком: вместо `Symbol.iterator` и `next()` с `{value, done}` здесь `__iter__` и `__next__`, а конец сигнализирует исключение `StopIteration`. `for` разворачивает это сам.

```python
it = iter([10, 20])
print(next(it), next(it))
print(next(it, "конец"))
```

Ловушка: итератор одноразовый, как поток. Второй проход по `map` или `zip` даст пустоту, а не ошибку. Список же можно обходить сколько угодно, потому что он итерируемый (iterable), но не итератор.

## advanced/generators
`yield` в функции делает её генератором, как `function*` в JS, только без звёздочки. Значения вычисляются лениво, по запросу. `yield from` делегирует вложенному итератору, как `yield*`.

```js
function* count() { yield 1; yield 2; }
```
```python
def count():
    yield 1
    yield 2

print(list(count()))
```

Отличия: в Python генераторы используют куда чаще, например для чтения больших файлов построчно. Ловушка: вызов `count()` ничего не выполняет, а только создаёт объект. Исчерпанный генератор нельзя перезапустить, нужно вызвать функцию заново.

## advanced/itertools
Нативного аналога в JS нет, обычно берут lodash или пишут руками. `itertools` даёт ленивые комбинаторы: `chain` (как `flat`), `islice` (срез итератора), `product`, `groupby`, `count`.

```python
from itertools import chain, islice, count
print(list(chain([1, 2], [3])))
print(list(islice(count(10), 3)))
```

Ловушка: `groupby` группирует только **соседние** равные ключи, в отличие от `Object.groupBy`. Сначала отсортируйте по тому же ключу. Результаты тоже итераторы: оберните в `list`, чтобы увидеть содержимое.

## advanced/first-class
Функции здесь такие же значения, как в JS: их передают, возвращают, кладут в словарь. Вместо `arr.sort((a, b) => ...)` используют `key=`, а не компаратор.

```python
words = ["ccc", "a", "bb"]
print(sorted(words, key=len))
ops = {"up": str.upper, "low": str.lower}
print(ops["up"]("abc"))
```

Отличия: `lambda` ограничена одним выражением, без блока, поэтому для сложного кода пишут `def`. Ловушка: `f` и `f()` различаются так же, как в JS, но забытые скобки не вызывают ошибку: вы просто получите объект функции.

## advanced/closures
Замыкания работают как в JS, но присваивание внутри вложенной функции создаёт **новую** локальную переменную. Чтобы изменить внешнюю, нужен `nonlocal` (у JS такой нужды нет).

```python
def counter():
    n = 0
    def inc():
        nonlocal n
        n += 1
        return n
    return inc

c = counter()
print(c(), c())
```

Главная ловушка: позднее связывание в цикле. `[lambda: i for i in range(3)]` все вернут `2`, как с `var` в JS. Лекарство: `lambda i=i: i`, аналог `let`.

## advanced/decorators
`@decorator` это сахар для `f = decorator(f)`: функция высшего порядка, обёртывающая другую. Похожа на HOF в JS, но с синтаксисом, близким к TS-декораторам.

```python
def loud(fn):
    def wrapper(*args, **kwargs):
        print("вызов", fn.__name__)
        return fn(*args, **kwargs)
    return wrapper

@loud
def hi():
    return "привет"

print(hi())
```

Отличия: в Python декораторы работают с обычными функциями, не только с классами. Ловушка: без `functools.wraps` теряются имя и докстринг оригинала. Декоратор с параметрами требует ещё один уровень вложенности.

## advanced/functools
Набор утилит для функций: `partial` ↔ `bind` (фиксация аргументов), `lru_cache` ↔ мемоизация из lodash, `reduce` ↔ `Array.reduce` (но он вынесен в модуль и не метод), `wraps` для декораторов.

```python
from functools import partial, lru_cache

pow2 = partial(pow, 2)
print(pow2(10))

@lru_cache(maxsize=None)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(50))
```

Ловушка: `lru_cache` работает только с хешируемыми аргументами, поэтому список или словарь передать нельзя (`TypeError`). Кэш живёт, пока жива функция.

## advanced/classes
Знакомое `class` с другими правилами: конструктор называется `__init__`, `this` заменён явным первым параметром `self`, а `new` не нужен.

```js
class User { constructor(n) { this.name = n; } }
```
```python
class User:
    def __init__(self, name):
        self.name = name

print(User("Аня").name)
```

Отличия: приватных `#поле` нет, есть соглашение `_поле`. Атрибуты можно добавлять на лету. Ловушка: список или словарь, объявленные в теле класса, общие для всех экземпляров (как `static`). Изменяемое состояние создавайте в `__init__`.

## advanced/inheritance
Наследование пишется `class B(A)`, а родителя вызывают через `super()`, как в JS, но без обязательного вызова в конструкторе (забыв его, вы просто пропустите инициализацию родителя).

```python
class A:
    def hi(self): return "A"
class B(A):
    def hi(self): return "B>" + super().hi()

print(B().hi())
```

Отличие: допустимо **множественное** наследование, а порядок поиска методов задаёт MRO (`B.__mro__`, C3-линеаризация). Ловушка: ромбовидная иерархия, и там `super()` идёт по MRO, а не обязательно к прямому родителю. Для простоты предпочитайте композицию.

## advanced/dunder
Dunder-методы (`__str__`, `__repr__`, `__eq__`, `__len__`, `__iter__`) заменяют `toString`, `valueOf`, `Symbol.iterator` и перегрузку операторов, которой в JS нет вовсе.

```python
class V:
    def __init__(self, x): self.x = x
    def __add__(self, o): return V(self.x + o.x)
    def __repr__(self): return f"V({self.x})"

print(V(1) + V(2))
```

Ловушка: `__repr__` для отладки, `__str__` для пользователя. Если задан только `__repr__`, `print` использует его. Определив `__eq__`, вы теряете `__hash__`, и объект нельзя класть в `set`.

## advanced/properties
`@property` ↔ `get`, а `@имя.setter` ↔ `set` в классах JS. Снаружи это обычный атрибут: `u.age`, без скобок.

```python
class User:
    def __init__(self, age):
        self._age = age
    @property
    def age(self):
        return self._age
    @age.setter
    def age(self, v):
        if v < 0:
            raise ValueError("age")
        self._age = v

u = User(3)
u.age = 5
print(u.age)
```

Отличие: начинают с простого публичного атрибута и добавляют `property` позже, не ломая API, поэтому геттеры «на всякий случай» не нужны. Ловушка: без setter запись даст `AttributeError`.

## advanced/dataclasses
`@dataclass` генерирует `__init__`, `__repr__` и `__eq__` по аннотациям полей. Это как TS `interface` и класс вместе, но проверки типов в рантайме нет.

```python
from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int = 0

print(Point(1), Point(1) == Point(1))
```

Отличия: сравнение идёт по значению (в JS `===` сравнивает ссылки). `frozen=True` даёт неизменяемость и хешируемость. Ловушка: изменяемый дефолт (`tags: list = []`) запрещён, используйте `field(default_factory=list)`.

## advanced/protocols
`Protocol` ↔ структурная типизация TS: объект подходит, если у него есть нужные методы, наследоваться не обязательно. Это формализованная утиная типизация.

```ts
interface Closer { close(): void }
```
```python static
from typing import Protocol

class Closer(Protocol):
    def close(self) -> None: ...
```

Ловушка: проверяет только статический анализатор (`mypy`, `pyright`), рантайм не отвергнет «не тот» объект. `isinstance` с протоколом работает лишь с `@runtime_checkable` и смотрит только на наличие методов, не на их сигнатуры.

## advanced/mutability
Модель близка к JS: переменные это ссылки, `list` и `dict` изменяемы, а `str`, `int`, `tuple` нет. Присваивание `b = a` копирует ссылку.

```js
const b = [...a];            // поверхностная
const c = structuredClone(a); // глубокая
```
```python
import copy
a = [[1], [2]]
b = a.copy()
c = copy.deepcopy(a)
a[0].append(9)
print(b, c)
```

`copy()` и `a[:]` ↔ spread (поверхностно), `deepcopy` ↔ `structuredClone`. Ловушка: изменяемый аргумент по умолчанию `def f(x=[])` создаётся один раз и копит значения между вызовами.

## advanced/context-managers
`with` ↔ `try/finally` и `using` из TS 5.2: ресурс гарантированно освобождается при выходе из блока, даже при исключении. Протокол: `__enter__` и `__exit__`.

```python
from contextlib import contextmanager

@contextmanager
def tag(name):
    print("<" + name + ">")
    try:
        yield
    finally:
        print("</" + name + ">")

with tag("b"):
    print("текст")
```

Отличие: `with` применяют постоянно (файлы, блокировки, соединения, транзакции), а не только в новом синтаксисе. Ловушка: `yield` в `@contextmanager` нужно оборачивать в `try/finally`, иначе очистка не сработает при ошибке.

## advanced/typing
Аннотации внешне как в TS (`list[int]`, `int | None`, `Optional`, `TypedDict`, `Callable`), но рантайм их **игнорирует**. Проверка идёт отдельным инструментом: `mypy` или `pyright` (аналог `tsc`).

```python
def double(x: int) -> int:
    return x * 2

print(double("ab"))
```

Этот код запустится и выведет `abab`, потому что ошибку увидел бы только анализатор. Ловушка: типы не защищают данные на входе (для этого есть pydantic). Постепенная типизация допустима: аннотируйте то, что нужно.

## advanced/collections-module
`Map` и `Set` у Python встроены (`dict`, `set`), а `collections` добавляет специализированное: `Counter` (подсчёт), `defaultdict` (значение по умолчанию), `deque` (быстрая очередь с двух концов), `namedtuple`.

```python
from collections import Counter, defaultdict

print(Counter("banana").most_common(1))
d = defaultdict(list)
d["a"].append(1)
print(dict(d))
```

В JS подсчёт делают через `reduce`, а `shift()` на массиве медленный, чего у `deque.popleft()` нет. Ловушка: `defaultdict` создаёт ключ даже при простом чтении `d["x"]`.

## advanced/regex
Литералов `/.../` нет: паттерн это строка, а модуль `re` даёт функции. Пишите в **сырых строках** `r"\d+"`, иначе обратные слэши придётся удваивать.

```js
"a1b22".match(/\d+/g);
```
```python
import re
print(re.findall(r"\d+", "a1b22"))
m = re.search(r"(?P<n>\d+)", "id=42")
print(m["n"])
```

Отличия: именованные группы `(?P<имя>...)`, флаги `re.I` вместо `/i`. Ловушка: `re.match` проверяет только **начало** строки, для поиска где угодно нужен `re.search`. Результат может быть `None`, проверяйте перед использованием.

## advanced/datetime
`datetime` ↔ `Date`, но разделены дата, время и интервал (`timedelta`). Есть «наивные» значения (без часового пояса) и aware (с `tzinfo`).

```python
from datetime import datetime, timedelta, timezone

t = datetime(2025, 1, 31, tzinfo=timezone.utc)
print(t + timedelta(days=1))
print(t.isoformat())
```

Отличия: месяцы нумеруются с 1 (в JS с 0), а `strftime`/`strptime` задают формат кодами `%Y-%m-%d`. Ловушка: наивное и aware время нельзя сравнивать (`TypeError`). Для серверов храните UTC и используйте `datetime.now(timezone.utc)`.

## advanced/json-csv
`json.loads`/`json.dumps` ↔ `JSON.parse`/`JSON.stringify`, а `load`/`dump` работают с файлом. JSON превращается в `dict`/`list` без кавычек вокруг ключей в коде.

```python
import json
s = json.dumps({"имя": "Аня", "ok": True}, ensure_ascii=False, indent=2)
print(s)
print(json.loads(s)["ok"])
```

Для CSV есть встроенный `csv` (`DictReader` отдаёт строки словарями), а не `papaparse`. Ловушка: `dumps` не умеет `datetime`, `set` и свои классы (`TypeError`), нужен параметр `default=`. Все значения CSV это строки.

## advanced/threads-processes
`threading` ↔ асинхронность поверх одного процесса, а `multiprocessing` ↔ `worker_threads`/`cluster`. Из-за GIL два потока Python не исполняют байт-код одновременно: для сети и файлов (I/O) потоки помогают, для вычислений нет.

```python static
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor

with ThreadPoolExecutor() as pool:
    print(list(pool.map(len, ["a", "bb"])))
```

Для CPU берут `ProcessPoolExecutor`: у процессов своя память, данные пересылаются через pickle. Ловушка: на Windows и macOS код запуска процессов нужен под `if __name__ == "__main__":`, иначе он бесконечно порождает копии.

## advanced/asyncio
`async`/`await` ↔ промисы и event loop Node, но корутина **не запускается сама**: `fetch()` в JS стартует сразу, а вызов `async def` возвращает объект. Нужен `await` или `asyncio.run`. `gather` ↔ `Promise.all`.

```js
const [a, b] = await Promise.all([f(), g()]);
```
```python static
import asyncio

async def main():
    a, b = await asyncio.gather(f(), g())

asyncio.run(main())
```

Ловушка: блокирующий вызов (`time.sleep`, `requests`) внутри корутины замораживает весь цикл. Используйте `asyncio.sleep` и async-библиотеки (`httpx`, `aiohttp`).

## advanced/testing
`pytest` ↔ Jest/Vitest: файлы `test_*.py`, функции `test_*`, обычный `assert` вместо `expect(...).toBe(...)`. Фикстуры (`@pytest.fixture`) заменяют `beforeEach`, а `parametrize` заменяет `test.each`.

```python static
import pytest

@pytest.mark.parametrize("a,b", [(1, 2), (2, 4)])
def test_double(a, b):
    assert a * 2 == b

def test_error():
    with pytest.raises(ZeroDivisionError):
        1 / 0
```

Отличие: pytest перехватывает `assert` и показывает значения. Ловушка: фикстуры подставляются по **имени** аргумента, и опечатка в имени даёт ошибку «fixture not found».

## advanced/logging
`logging` ↔ `console.*` и pino/winston: уровни `DEBUG`...`CRITICAL`, форматтеры, обработчики (handlers). Логгер берут по имени модуля.

```python
import logging
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger(__name__)
log.info("старт %s", 42)
log.debug("не видно")
```

Ловушка: по умолчанию показывается только `WARNING` и выше, поэтому `info` молчит без `basicConfig`. Передавайте аргументы через `%s`, а не f-строку: форматирование произойдёт, только если запись нужна. `log.exception` добавляет traceback.

## advanced/debugging
`breakpoint()` ↔ `debugger;`: останавливает код в консольном отладчике `pdb` (`n` следующая строка, `s` войти, `c` продолжить, `p x` вывод). В IDE работают обычные точки останова, как в VS Code для Node.

```python
x = {"a": 1}
print(type(x), dir(x)[:3])
print(repr("a\nb"))
```

`type`, `dir`, `vars` и `help` ↔ `typeof`, `Object.keys` и интроспекция в консоли. Читайте traceback **снизу вверх**: последняя строка это тип ошибки, а над ней место, где упало. Ловушка: `print` в продакшене лучше заменить на `logging`, а забытый `breakpoint()` повесит сервер.

## advanced/packaging
`pyproject.toml` ↔ `package.json`: метаданные, зависимости, скрипты (`[project.scripts]` ↔ `bin`). Сборка даёт wheel (`.whl`) и sdist, как `npm pack`, а публикация идёт на PyPI через `twine` или `uv publish`.

```toml
[project]
name = "mylib"
version = "0.1.0"
dependencies = ["httpx>=0.27"]
```

Отличия: пакет это папка с `__init__.py` (в современном Python иногда не обязателен), а «установка в режиме разработки» `pip install -e .` аналог `npm link`. Ловушка: имя для `pip install` и имя для `import` могут различаться (`pip install pillow`, `import PIL`).

## web/http
Протокол тот же, что вы знаете по Express: методы, статус-коды, заголовки, тело. Отличается лишь код на Python: `http.client` встроен, а чаще используют `requests`/`httpx`. Всё, что вы привыкли смотреть во вкладке Network, работает так же.

Ключевые идеи: `GET` идемпотентен, `POST` создаёт, `200/201/204` успех, `4xx` ошибка клиента, `5xx` сервера. Ловушка: статус `404` или `500` не бросает исключение в клиентских библиотеках. Как и `fetch`, они возвращают ответ, и проверка статуса за вами (`raise_for_status()`).

## web/rest
REST тот же, что вы проектируете в Express/Nest: ресурсы в URL (`/users/42`), методы как глаголы, JSON в теле, коды статусов. В Python его реализуют Django REST Framework или FastAPI.

```python
user = {"id": 42, "name": "Аня"}
print(f"GET /users/{user['id']} -> 200", user)
```

Отличие: имена JSON-полей на Python принято писать в `snake_case`, тогда как в JS привычен `camelCase`, поэтому на границе фронтенда и бэкенда нужно договориться (alias в pydantic). Ловушка: `PUT` заменяет ресурс целиком, а `PATCH` обновляет частично.

## web/requests
`requests` ↔ `axios`, а `httpx` ближе к `fetch` и умеет async. Ответ `.json()` синхронный, без `await` (в `requests`), а `fetch` возвращает промис дважды.

```js
const r = await fetch(url, { method: "POST", body: JSON.stringify(d) });
const data = await r.json();
```
```python static
import requests

r = requests.post(url, json=d, timeout=5)
r.raise_for_status()
data = r.json()
```

Ловушка: у `requests` **нет таймаута по умолчанию**, и запрос может висеть вечно, всегда указывайте `timeout`. Параметр `json=` сам сериализует тело и ставит заголовок.

## web/sql-basics
SQL тот же, что вы писали для Postgres/MySQL из Node, а в курсе используется SQLite. Разница только в драйвере: вместо `pg` или `mysql2` стандартный `sqlite3`.

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("create table t (n integer)")
db.execute("insert into t values (?)", (5,))
print(db.execute("select n from t").fetchall())
```

Подстановка параметров идёт через `?` (SQLite), а не `$1`. Ловушка: не собирайте запрос f-строкой, это SQL-инъекция. Без `commit()` изменения при записи в файл не сохранятся.

## web/orm
ORM ↔ Prisma/TypeORM/Sequelize: таблицы описаны классами, запросы строятся через методы, а не SQL. В Python это SQLAlchemy (шаблон «unit of work» с сессией) и Django ORM.

```python static
users = session.query(User).filter(User.age > 18).all()
```

```ts
const users = await prisma.user.findMany({ where: { age: { gt: 18 } } });
```

Отличия: в Python классы моделей сами хранят схему, а миграции делают Alembic или Django. Ловушка: проблема N+1 та же, что и в JS: связанные объекты подгружаются лениво, пока не попросите жадную загрузку (`joinedload`, `select_related`).

## django/intro
Django ↔ Express + Nest «батарейки в комплекте»: ORM, миграции, админка, формы, шаблоны, аутентификация и роутинг идут из коробки, а в Node вы собираете всё из пакетов.

```bash
django-admin startproject site
python manage.py runserver
```

Структура похожа на Nest: проект состоит из приложений (аналог модулей). Паттерн называют MTV (Model, Template, View): «View» это контроллер, а шаблон это представление. Ловушка: Django самоуверен, и работа «против шерсти» в нём труднее, чем в Express.

## django/views-urls
`urls.py` ↔ роутер Express (`app.get("/path", handler)`), а view ↔ обработчик. Функция получает `request` и возвращает `HttpResponse`, поэтому `res.send` не нужен.

```js
app.get("/users/:id", (req, res) => res.json({ id: req.params.id }));
```
```python static
path("users/<int:id>/", views.user_detail)

def user_detail(request, id):
    return JsonResponse({"id": id})
```

Отличия: конвертеры типов в маршруте (`<int:id>`), а маршруты подключают через `include()`, как `Router`. Ловушка: URL-маршруты проверяются по порядку, и первое совпадение выигрывает. Слэш в конце важен.

## django/templates
Шаблоны Django ↔ EJS/Handlebars, а не JSX: это HTML с вставками `{{ var }}` и тегами `{% if %}`, `{% for %}`. Логика намеренно ограничена, вызывать функции с аргументами нельзя.

```html
<ul>{% for u in users %}<li>{{ u.name }}</li>{% endfor %}</ul>
```

Отличия: наследование через `{% extends %}` и `{% block %}` вместо компонентов, а фильтры (`{{ x|upper }}`) вместо методов. Автоэкранирование включено, поэтому XSS закрыт по умолчанию. Ловушка: недостающая переменная молча даёт пустую строку, а не ошибку.

## django/auth
В Django аутентификация уже есть: модель `User`, хеширование паролей, сессии, `login_required`, права и группы. В Express вы подключали бы Passport и `express-session`.

Вход по сессионной cookie по умолчанию, а не JWT (токены нужны в DRF или в SPA). Похожие понятия: middleware ↔ middleware Express, `@login_required` ↔ guard в Nest.

```python static
@login_required
def profile(request):
    return HttpResponse(request.user.username)
```

Ловушка: для форм со сменой состояния Django требует CSRF-токен (`{% csrf_token %}`), и без него вы получите `403`. Пароли храните только через `set_password`, а не строкой.

## django/drf
Django REST Framework ↔ контроллеры Nest: `Serializer` ↔ DTO и валидация (class-validator), `ViewSet` ↔ контроллер с CRUD, `Router` ↔ автоматические маршруты. Всё это на базе Django ORM.

```python static
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "name"]

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
```

Отличие: пара строк даёт целый CRUD. Ловушка: `queryset` на уровне класса вычисляется лениво, а права доступа (`permission_classes`) по умолчанию открыты, если их не настроить.

## fastapi/intro
FastAPI ↔ Express/Nest, но с типами в центре: маршрут объявляется декоратором, а параметры берутся из аннотаций функции. Документация OpenAPI (Swagger) генерируется автоматически на `/docs`.

```js
app.get("/items/:id", (req, res) => res.json({ id: Number(req.params.id) }));
```
```python static
@app.get("/items/{item_id}")
async def get_item(item_id: int):
    return {"id": item_id}
```

Отличие: `item_id` приводится к `int` и проверяется сам, при ошибке клиент получит `422`. Запускают через `uvicorn` (аналог `node server.js`). Ловушка: `async def` с блокирующим кодом внутри тормозит весь сервер, для такого кода пишите обычный `def`.

## fastapi/pydantic
pydantic ↔ zod: схема описывает данные, а валидация идёт при создании объекта. Отличие: схема это класс, а тип выводится из неё же, отдельного `z.infer` не нужно.

```python
from pydantic import BaseModel, ValidationError

class User(BaseModel):
    name: str
    age: int

print(User(name="Аня", age="30"))
try:
    User(name="Аня", age="x")
except ValidationError as e:
    print(e.error_count())
```

Ловушка: по умолчанию pydantic приводит типы (`"30"` станет `30`), в отличие от строгого zod. Строгий режим включается явно (`strict=True`).

## fastapi/dependencies
`Depends` ↔ внедрение зависимостей в Nest и отчасти middleware Express: функция-зависимость выполняется перед обработчиком, а результат попадает в аргумент.

```python static
def get_db():
    db = Session()
    try:
        yield db
    finally:
        db.close()

@app.get("/users")
def users(db = Depends(get_db)):
    return db.query(User).all()
```

Отличие: зависимости объявляются в сигнатуре, а не в контейнере и без декораторов `@Injectable`. Через `yield` задают очистку (как `finally`). Ловушка: зависимости можно вкладывать друг в друга, но кэшируются они только на время одного запроса.

## fastapi/auth
JWT тот же, что вы делали в Node: подписанный токен в заголовке `Authorization: Bearer ...`. Библиотеки `pyjwt` (или `python-jose`) вместо `jsonwebtoken`, а хеширование паролей через `passlib`/`bcrypt`.

```python static
def current_user(token: str = Depends(oauth2_scheme)):
    payload = jwt.decode(token, SECRET, algorithms=["HS256"])
    return payload["sub"]
```

Защищённый маршрут это обычная `Depends`-зависимость, аналог guard в Nest. Ловушка: всегда задавайте `algorithms=[...]` при `decode` и не храните секрет в коде, берите его из переменных окружения.

## fastapi/testing
`TestClient` ↔ `supertest`: он вызывает приложение напрямую, без поднятия порта. Запускают тесты через `pytest`, а не Jest.

```js
const res = await request(app).get("/items/1");
expect(res.status).toBe(200);
```
```python static
from fastapi.testclient import TestClient

client = TestClient(app)

def test_item():
    res = client.get("/items/1")
    assert res.status_code == 200
```

Зависимости подменяют через `app.dependency_overrides[get_db] = fake_db`, как моки провайдеров в Nest. Ловушка: переопределения глобальны, поэтому очищайте их после теста (`.clear()`).

## tools/venv-uv
`venv` ↔ `node_modules`, но с важным отличием: окружение это отдельная папка `.venv` с копией интерпретатора, а зависимости не лежат в проекте «по умолчанию». `uv` ↔ `npm`/`pnpm`: быстрый менеджер на Rust, ведёт `pyproject.toml` и `uv.lock` (как `package-lock.json`).

```bash
uv init && uv add httpx
uv run python main.py
```

Ловушка: `pip install` вне активированного окружения ставит пакеты в систему. Активируйте `.venv` или запускайте через `uv run`. Папку `.venv` не коммитьте, как и `node_modules`.

## tools/linters
`ruff` ↔ ESLint + Prettier в одном (форматирование `ruff format` и проверки `ruff check`), а `mypy`/`pyright` ↔ `tsc --noEmit`. Настройки лежат в `pyproject.toml`, как конфиг в `package.json`.

```toml
[tool.ruff]
line-length = 100
[tool.ruff.lint]
select = ["E", "F", "I"]
```

Отличие: `ruff` быстрый и заменяет `flake8`, `isort`, `black`. Ловушка: типы проверяет не ruff, а отдельный анализатор. Без него аннотации остаются просто комментариями.

## tools/docker
Тот же подход, что у Node-образов: `FROM python:3.12-slim` вместо `node:20`, `pip install` или `uv sync` вместо `npm ci`, а запуск `CMD ["python", "main.py"]` или `uvicorn`.

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0"]
```

Копируйте файл зависимостей отдельным слоем перед кодом, чтобы кэш не сбрасывался. Ловушка: без `--host 0.0.0.0` сервер слушает только `localhost` внутри контейнера, и снаружи он недоступен.

## tools/ci
GitHub Actions тот же, а меняется настройка окружения: `actions/setup-python` или `astral-sh/setup-uv` вместо `actions/setup-node`. Кэш зависимостей включается параметром, как `cache: npm`.

```yaml
- uses: actions/setup-python@v5
  with: { python-version: "3.12", cache: pip }
- run: pip install -r requirements.txt
- run: ruff check . && pytest
```

Шаги те же, что в Node-проекте: установка, линтер, тесты. Ловушка: версия Python в CI должна совпадать с локальной (и с Docker), иначе тесты расходятся с окружением, особенно на синтаксисе новых версий.
