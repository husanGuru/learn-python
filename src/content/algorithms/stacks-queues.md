---
title: "Стек и очередь"
xp: 30
minutes: 15
---

Структура данных — это не только «где лежат значения», но и **правило**, в каком порядке их доставать. Стек и очередь — два самых простых и самых полезных правила.

## Стек: последним пришёл — первым ушёл

Стек (stack) похож на стопку тарелок: кладут и берут только сверху. По-английски правило называется LIFO — last in, first out. В Python стеком служит обычный список:

- `append(x)` — положить на вершину;
- `pop()` — снять с вершины;
- `stack[-1]` — посмотреть на вершину, не снимая.

```python
stack = []
stack.append("тарелка 1")
stack.append("тарелка 2")
stack.append("тарелка 3")

print("Сверху:", stack[-1])
print(stack.pop())
print(stack.pop())
print("Осталось:", stack)
```

Все эти операции — O(1). Так устроены кнопка «Отменить», история «Назад» в браузере и вызовы функций: последняя вызванная завершается первой.

Снять элемент с пустого стека нельзя:

```python error
stack = []
stack.pop()
```

Поэтому перед `pop()` проверяют `if stack:`.

```python
history = ["главная"]

def visit(page):
    history.append(page)

def back():
    if len(history) > 1:
        history.pop()
    return history[-1]

visit("каталог")
visit("товар")
print(back())
print(back())
print(back())
```

```predict
stack = [1, 2, 3]
stack.append(stack.pop() + stack.pop())
print(stack)
--- explain
Выражение `stack.pop() + stack.pop()` вычисляется слева направо: сначала снимается `3`, потом `2`. Их сумма `5` кладётся обратно, а `1` лежит под ней нетронутой.
```

## Очередь: первым пришёл — первым ушёл

Очередь (queue) — как в кассу: FIFO, first in, first out. Список тут плох: `pop(0)` сдвигает все оставшиеся элементы, это O(n). Берут `deque` из `collections`: он за O(1) работает с обоими концами.

```python
from collections import deque

queue = deque()
queue.append("Аня")
queue.append("Борис")
queue.append("Вика")

while queue:
    client = queue.popleft()
    print("Обслужили:", client, "| ждут:", list(queue))
```

Если элемент после обработки возвращается в конец, получается «карусель» — так операционная система по очереди даёт время задачам:

```python
from collections import deque

jobs = deque([("видео", 3), ("письмо", 1), ("архив", 2)])
while jobs:
    name, left = jobs.popleft()
    print("Работаем:", name)
    if left > 1:
        jobs.append((name, left - 1))
    else:
        print("  готово:", name)
```

```tip
Параметр `maxlen` делает из `deque` «память о последних N»: при добавлении нового самый старый элемент выпадает сам. Например, `deque(maxlen=3)`.
```

```predict
from collections import deque

q = deque([1, 2, 3])
q.append(q.popleft())
q.appendleft(9)
print(list(q))

last = deque([1, 2, 3], maxlen=3)
last.append(4)
print(list(last))
--- explain
Сначала `1` переезжает из начала в конец: `[2, 3, 1]`, затем `9` встаёт перед всеми: `[9, 2, 3, 1]`. У `deque` с `maxlen=3` при добавлении четвёртого элемента самый старый выпадает слева: `[2, 3, 4]`.
```

## Классика: правильные скобки

В строке `{[()]}` скобки расставлены верно, а в `([)]` — нет: закрываться должна та, что открылась **последней**. «Последней» — значит стек.

```python
def check(text):
    pairs = {")": "(", "]": "["}
    stack = []
    for ch in text:
        if ch in "([":
            stack.append(ch)
        elif ch in pairs:
            expected = stack.pop() if stack else None
            print(f"{ch}: ждали пару {pairs[ch]}, сверху {expected}")

check("([)]")
```

Здесь только наблюдаем за стеком. Полную проверку напишешь сам в задаче ниже.

## Стек вместо рекурсии

Любую рекурсию можно переписать с явным стеком: вместо вызова функции кладём задачу в список. Это спасает от `RecursionError` на глубоких данных.

```python
def total(nested):
    result = 0
    stack = [nested]
    while stack:
        item = stack.pop()
        if isinstance(item, list):
            stack.extend(item)
        else:
            result += item
    return result

print(total([1, [2, [3, [4]]], 5]))
```

```fact
Название ошибки «stack overflow» — это про тот самый стек вызовов: он переполняется, когда функции вызывают друг друга слишком глубоко.
```

```quiz
? В стек положили `1`, `2`, `3`, затем дважды вызвали `pop()`. Что осталось?
+ `[1]`
- `[3]`
- `[2, 3]`
> Снимаются последние добавленные: сначала 3, потом 2.
```

```quiz
? Почему для очереди берут `deque`, а не список?
- Список не умеет удалять первый элемент
+ `list.pop(0)` работает за O(n), а `deque.popleft()` — за O(1)
- `deque` автоматически сортирует элементы
> Из списка первый элемент удалить можно, но все остальные придётся сдвинуть.
```

```quiz
? Какой структуре соответствует печать документов в порядке отправки на принтер?
- Стеку
+ Очереди
- Множеству
> Первым отправленный документ печатается первым: FIFO.
```

```order
# Калькулятор на стеке
Собери вычисление выражения в обратной польской записи `3 4 + 2 *` (то есть `(3 + 4) * 2`). Числа кладём в стек, а операция снимает два верхних числа и кладёт результат.
--- lines
stack = []
for t in "3 4 + 2 *".split():
    if t in "+*":
        b, a = stack.pop(), stack.pop()
        stack.append(a + b if t == "+" else a * b)
    else:
        stack.append(int(t))
print(stack[0])
--- explain
Число кладётся в стек (`else`), операция снимает два верхних (`if`). Печатаем результат после цикла: к этому моменту в стеке остаётся единственное число, `14`.
```

```exercise
# Разворот стеком
Напиши `reverse(text)`, которая возвращает строку задом наперёд, используя стек: сложи символы в список и снимай по одному. Срез `[::-1]` и `reversed` не используй.
--- starter
def reverse(text):
    return text
--- tests
assert "[::-1]" not in _code and "reversed" not in _code, "Разверни строку через стек"
assert "pop(" in _code, "Снимай символы методом pop()"
assert reverse("питон") == "нотип", "reverse('питон') → 'нотип'"
assert reverse("ab c") == "c ba", "Пробелы тоже переносятся"
assert reverse("") == "", "Пустая строка"
assert reverse("я") == "я", "Один символ"
--- solution
def reverse(text):
    stack = list(text)
    result = []
    while stack:
        result.append(stack.pop())
    return "".join(result)
--- hint
`list(text)` — готовый стек из символов. Пока он не пуст, снимай вершину и добавляй в результат.
```

```exercise
# Проверка скобок
Напиши `is_balanced(text)`: `True`, если скобки `()`, `[]`, `{}` расставлены правильно. Все остальные символы пропускай.
--- starter
def is_balanced(text):
    return text.count("(") == text.count(")")
--- tests
assert is_balanced("{[()]}") is True, "Вложенные скобки"
assert is_balanced("()[]{}") is True, "Скобки подряд"
assert is_balanced("([)]") is False, "Перекрещенные скобки — ошибка"
assert is_balanced("((") is False, "Остались незакрытые"
assert is_balanced("))") is False, "Закрывающая без открывающей"
assert is_balanced(")(") is False, "Неверный порядок"
assert is_balanced("") is True, "Пустая строка правильна"
assert is_balanced("print(a[0] + {1: 2}[1])") is True, "Другие символы пропускаются"
assert is_balanced("f(x]") is False, "Открыта круглая, закрыта квадратная"
--- solution
def is_balanced(text):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in text:
        if ch in pairs.values():
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return not stack
--- hint
Открывающие клади в стек. Встретив закрывающую, проверь, что стек не пуст и сверху лежит её пара. В конце стек должен остаться пустым.
```

```exercise
# Редактор с отменой
Напиши `run_editor(commands)`. Команды: `"add ТЕКСТ"` дописывает текст в конец, `"undo"` отменяет последнее ещё не отменённое добавление (если отменять нечего — ничего не происходит). Верни итоговый текст.
--- starter
def run_editor(commands):
    return ""
--- tests
assert run_editor(["add Привет", "add , мир"]) == "Привет, мир", "Тексты склеиваются подряд"
assert run_editor(["add abc", "add def", "undo"]) == "abc", "undo убирает последнее добавление"
assert run_editor(["add a", "add b", "undo", "undo", "add c"]) == "c", "Несколько отмен подряд"
assert run_editor(["undo", "add x"]) == "x", "Отмена пустой истории ничего не делает"
assert run_editor([]) == "", "Нет команд → пустой текст"
assert run_editor(["add раз два", "add  три"]) == "раз два три", "Всё после «add » — это текст, включая пробелы"
--- solution
def run_editor(commands):
    parts = []
    for command in commands:
        if command == "undo":
            if parts:
                parts.pop()
        else:
            parts.append(command[4:])
    return "".join(parts)
--- hint
Храни не одну строку, а стек добавленных кусочков. Текст после `add ` можно взять срезом `command[4:]`. В конце склей стек через `join`.
```

```exercise
# Горячая картошка
Дети стоят в кругу и передают картошку. Она начинает у первого в списке; после `k` передач тот, у кого она оказалась, выбывает, и счёт продолжается со следующего. Напиши `hot_potato(names, k)`: верни список в порядке выбывания (последним в нём будет победитель). Используй `deque`.
--- starter
def hot_potato(names, k):
    return list(names)
--- tests
assert "deque" in _code, "Используй deque из collections"
assert hot_potato(["А", "Б", "В"], 1) == ["Б", "А", "В"], "k = 1: выбывает следующий после первого"
assert hot_potato(["А", "Б", "В", "Г"], 2) == ["В", "Б", "Г", "А"], "k = 2, четыре игрока"
assert hot_potato(["А", "Б", "В"], 0) == ["А", "Б", "В"], "k = 0: выбывает тот, у кого картошка"
assert hot_potato(["А"], 5) == ["А"], "Один игрок"
assert hot_potato([], 3) == [], "Никого нет"
src = ["x", "y"]
assert hot_potato(src, 3) == ["y", "x"] and src == ["x", "y"], "Исходный список не меняется"
--- solution
from collections import deque

def hot_potato(names, k):
    circle = deque(names)
    out = []
    while circle:
        for _ in range(k):
            circle.append(circle.popleft())
        out.append(circle.popleft())
    return out
--- hint
Передать картошку — значит переставить первого в конец: `circle.append(circle.popleft())`. Сделай это `k` раз, затем убери первого и запиши его в результат.
```
