---
title: Итераторы и протокол итерации
xp: 30
minutes: 12
---

Цикл `for` работает со списками, строками, словарями, файлами и `range`. Как он умеет обходить такие разные вещи? У всех них есть общий «разъём» — **протокол итерации**.

## Две роли

- **Итерируемый объект** (iterable) — то, что можно обойти: список, строка, словарь.
- **Итератор** (iterator) — «закладка», которая помнит, где мы остановились, и выдаёт следующий элемент.

Функция `iter()` делает из итерируемого объекта итератор, а `next()` берёт из него следующий элемент:

```python
colors = ["красный", "жёлтый", "зелёный"]
it = iter(colors)

print(next(it))
print(next(it))
print(next(it))
```

Когда элементы кончились, `next()` сообщает об этом исключением `StopIteration`:

```python error
it = iter([1])
print(next(it))
print(next(it))
```

Можно передать второй аргумент — значение «на случай конца», тогда ошибки не будет:

```python
it = iter("hi")
print(next(it, "конец"))
print(next(it, "конец"))
print(next(it, "конец"))
```

## Что на самом деле делает for

Цикл `for x in data` — это сокращённая запись вот такой конструкции:

```python
data = [10, 20, 30]

it = iter(data)
while True:
    try:
        x = next(it)
    except StopIteration:
        break
    print(x)
```

## Итератор одноразовый

Список можно обходить сколько угодно: каждый раз `for` берёт новый итератор. А сам итератор идёт только вперёд и **заканчивается**:

```python
numbers = [1, 2, 3]
it = iter(numbers)

print(list(it))
print(list(it))
print(list(numbers))
```

```warn
`zip`, `map`, `filter`, `enumerate`, `reversed` и открытый файл возвращают итераторы. Если пройти по такому результату дважды, второй раз он окажется пустым. Нужно несколько проходов — сохрани в `list()`.
```

## Продолжить с того же места

Раз итератор помнит позицию, можно взять часть вручную, а остальное отдать циклу:

```python
lines = iter(["имя,возраст", "Али,20", "Мия,31"])
header = next(lines)
print("Заголовок:", header)

for line in lines:
    print("Данные:", line)
```

Ещё один приём: `zip(it, it)` по очереди берёт из **одного и того же** итератора два элемента — получаются пары.

```python
it = iter(["a", 1, "b", 2])
print(dict(zip(it, it)))
```

## Ленивость

Итератор не хранит все значения заранее, а выдаёт их по одному по запросу. Это называют ленивыми вычислениями:

```python
def double(x):
    print("считаю", x)
    return x * 2

result = map(double, [1, 2, 3])
print("map создан, но ещё ничего не посчитано")
print(next(result))
print("взяли только одно значение")
```

```tip
Чтобы найти первый подходящий элемент и не перебирать всё остальное, удобно писать `next((x for x in data if условие), None)`.
```

```quiz
? Что делает `iter([1, 2, 3])`?
- Копирует список
+ Создаёт итератор, который будет выдавать элементы по одному
- Сразу печатает все элементы
> Итератор — это объект, помнящий позицию. Элементы из него берут через `next()`.
```

```quiz
? Что выведет код `z = zip([1, 2], [3, 4]); print(len(list(z)), len(list(z)))`?
- `2 2`
+ `2 0`
- Ошибку
> `zip` возвращает одноразовый итератор: первый `list` забрал всё.
```

```exercise
# Первые два
Напиши функцию `first_two(data)`: через `iter()` и `next()` верни кортеж из первых двух элементов. Если элементов не хватает, на их месте должно быть `None`. Функция должна работать с любым итерируемым объектом, поэтому без индексов и срезов.
--- starter
def first_two(data):
    return None
--- tests
assert first_two([1, 2, 3]) == (1, 2), "first_two([1, 2, 3]) → (1, 2)"
assert first_two("я") == ("я", None), "Один элемент — второй None"
assert first_two([]) == (None, None), "Пусто → (None, None)"
assert first_two({5}) == (5, None), "Работает и с множеством"
assert first_two(map(str, [7, 8, 9])) == ("7", "8"), "Работает с итератором map"
--- solution
def first_two(data):
    it = iter(data)
    return next(it, None), next(it, None)
--- hint
Получи один итератор и дважды вызови `next(it, None)`.
```

```exercise
# Свой for
Напиши функцию `total(data)`, которая считает сумму элементов **без** цикла `for` и без `sum`: только `iter`, `next`, `while` и `try`/`except StopIteration`.
--- starter
def total(data):
    return 0
--- tests
assert total([1, 2, 3]) == 6, "total([1, 2, 3]) → 6"
assert total([]) == 0, "Пустой список → 0"
assert total(range(101)) == 5050, "Работает с range"
assert total(iter([2.5, 2.5])) == 5.0, "Работает и с готовым итератором"
assert "for " not in _code and "sum(" not in _code, "Без for и без sum"
assert "next(" in _code, "Бери элементы через next()"
--- solution
def total(data):
    it = iter(data)
    result = 0
    while True:
        try:
            result += next(it)
        except StopIteration:
            return result
--- hint
Возьми за основу разбор цикла `for` из урока. Когда ловишь `StopIteration`, пора возвращать сумму.
```

```exercise
# Разбор отчёта
Отчёт приходит как последовательность строк. Первая строка — название, остальные — суммы продаж в виде строк. Напиши функцию `parse_report(lines)`, которая возвращает кортеж `(название, сумма_продаж)`. `lines` может быть итератором, пройти по которому можно только раз. Для пустых данных верни `(None, 0)`.
--- starter
def parse_report(lines):
    return None, 0
--- tests
assert parse_report(["Март", "100", "250"]) == ("Март", 350), "Название и сумма"
assert parse_report(iter(["Май", "5", "5", "5"])) == ("Май", 15), "Работает с одноразовым итератором"
assert parse_report(["Июнь"]) == ("Июнь", 0), "Только название — сумма 0"
assert parse_report([]) == (None, 0), "Пустые данные → (None, 0)"
assert parse_report(iter([])) == (None, 0), "Пустой итератор → (None, 0)"
--- solution
def parse_report(lines):
    it = iter(lines)
    title = next(it, None)
    return title, sum(int(x) for x in it)
--- hint
Сначала забери заголовок через `next(it, None)`, а остаток того же итератора просуммируй, превращая строки в `int`.
```

```exercise
# Пары из плоского списка
Настройки пришли плоской последовательностью: `ключ, значение, ключ, значение, ...`. Напиши функцию `to_dict(flat)`, которая собирает из неё словарь. Если у последнего ключа нет значения, пропусти его. `flat` может быть любым итерируемым объектом.
--- starter
def to_dict(flat):
    return {}
--- tests
assert to_dict(["a", 1, "b", 2]) == {"a": 1, "b": 2}, "Две пары"
assert to_dict(["x", 10, "лишний"]) == {"x": 10}, "Ключ без значения пропускается"
assert to_dict([]) == {}, "Пусто → пустой словарь"
assert to_dict(iter(["k", "v"])) == {"k": "v"}, "Работает с итератором"
assert to_dict("абвг") == {"а": "б", "в": "г"}, "Работает со строкой"
--- solution
def to_dict(flat):
    it = iter(flat)
    return dict(zip(it, it))
--- hint
Вспомни приём `zip(it, it)`: оба аргумента — один и тот же итератор.
```
