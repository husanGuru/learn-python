---
title: Связные списки
xp: 35
minutes: 16
---

Обычный `list` в Python хранит ссылки подряд, как места в кинотеатре. Доступ по индексу мгновенный, но вставка в начало сдвигает все элементы — это **O(n)**. **Связный список** устроен иначе: каждый элемент сам знает, кто следующий, как участники квеста с запиской «ищи дальше вон там».

## Узел

Элемент списка называют **узлом**. В нём две вещи: значение и ссылка на следующий узел (у последнего — `None`).

```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

third = Node(3)
second = Node(2, third)
head = Node(1, second)

print(head.value, head.next.value, head.next.next.value)
print(head.next.next.next)
```

Весь список мы держим за первый узел — **голову** (`head`). Пустой список — это просто `head = None`.

## Обход

Чтобы пройти список, переходим по ссылкам, пока не упрёмся в `None`:

```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

head = Node("a", Node("b", Node("c")))

current = head
while current is not None:
    print(current.value)
    current = current.next
```

```warn
Не забудь `current = current.next` — без этой строки цикл станет бесконечным. И двигай отдельную переменную, а не `head`, иначе потеряешь начало списка.
```

## Вставка

Вставка в начало стоит **O(1)**: новый узел указывает на старую голову и сам становится головой. Вставка в середину — это переподключение двух ссылок.

```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def show(head):
    parts = []
    while head:
        parts.append(str(head.value))
        head = head.next
    print(" -> ".join(parts))

head = Node(2, Node(4))
head = Node(1, head)                      # в начало
show(head)

two = head.next
two.next = Node(3, two.next)              # после узла со значением 2
show(head)
```

Порядок важен: сначала новый узел запоминает хвост (`two.next`), и только потом мы перенаправляем ссылку на него.

## Удаление

Удалить узел — значит «перешагнуть» через него: `prev.next = prev.next.next`. Отдельный случай — удаление головы.

```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def remove(head, value):
    if head is None:
        return None
    if head.value == value:
        return head.next
    prev = head
    while prev.next:
        if prev.next.value == value:
            prev.next = prev.next.next
            break
        prev = prev.next
    return head

head = Node(1, Node(2, Node(3)))
head = remove(head, 2)
print(head.value, head.next.value)
head = remove(head, 1)
print(head.value, head.next)
```

Функция **возвращает голову**, потому что она могла измениться.

```predict
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

head = Node(1, Node(2, Node(3)))
second = head.next
head.next = second.next
print(head.value, head.next.value, second.next.value)
--- explain
Мы «перешагнули» через второй узел: теперь `head.next` — это узел `3`. Но сам удалённый узел `second` ничего не знает об удалении и по-прежнему указывает на `3`, поэтому третье число тоже `3`. Из списка он выпал только потому, что на него больше никто не ссылается.
```

```quiz
? Сколько стоит получить 500-й элемент связного списка?
- O(1), как в обычном списке
+ O(n): нужно пройти по ссылкам от головы
- O(log n)
> Индексов нет — есть только ссылки на следующий узел.
```

## Разворот

Классика собеседований: развернуть список, не создавая новых узлов. Идём по списку и каждую ссылку направляем назад. Нужны две переменные: `prev` (уже развёрнутая часть) и `current`.

```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

head = Node(1, Node(2, Node(3)))

prev = None
current = head
while current:
    nxt = current.next      # запоминаем, куда идти дальше
    current.next = prev     # разворачиваем ссылку
    prev = current
    current = nxt

while prev:
    print(prev.value)
    prev = prev.next
```

Это **O(n)** по времени и **O(1)** по памяти.

```predict
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

head = Node(1, Node(2, Node(3)))
current = head
current = current.next
current.next = None
print(head.value, head.next.value, head.next.next)
--- explain
`current = current.next` лишь переставляет переменную, `head` остаётся на первом узле. А вот `current.next = None` меняет сам узел `2`: он становится хвостом, и список укорачивается до `1 -> 2`. Поэтому `head.next.next` равно `None`.
```

```tip
В реальном коде для быстрой работы с обоими концами бери `collections.deque` — внутри у него связанные блоки. Свой связный список пишут, чтобы понять идею ссылок: на ней держатся деревья и графы.
```

```quiz
? Что произойдёт, если при развороте сначала выполнить `current.next = prev`, не сохранив старое значение?
- Ничего, всё сработает
+ Мы потеряем ссылку на остаток списка
- Python выбросит исключение сразу же
> Единственный путь к следующим узлам лежал через `current.next`. Поэтому его сохраняют первым.
```

```order
# Середина списка
Собери программу, которая находит середину связного списка за один проход: быстрый указатель шагает вдвое быстрее медленного.
--- lines
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next
head = Node(1, Node(2, Node(3, Node(4, Node(5)))))
slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
print(slow.value)
--- explain
Класс и список объявляем первыми, затем оба указателя ставим на голову. Пока быстрый может сделать два шага, медленный делает один. Когда быстрый дошёл до конца, медленный стоит посередине: здесь это `3`.
```

```exercise
# Длина и сумма
Напиши функцию `length_and_sum(head)`, которая возвращает кортеж `(количество_узлов, сумма_значений)`. Для пустого списка (`None`) — `(0, 0)`.
--- starter
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def length_and_sum(head):
    pass
--- tests
assert length_and_sum(Node(5, Node(7, Node(1)))) == (3, 13), "5 → 7 → 1: три узла, сумма 13"
assert length_and_sum(None) == (0, 0), "Пустой список → (0, 0)"
assert length_and_sum(Node(-4)) == (1, -4), "Один узел"
big = None
for i in range(5000):
    big = Node(1, big)
assert length_and_sum(big) == (5000, 5000), "Длинный список обходи циклом, а не рекурсией"
--- solution
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def length_and_sum(head):
    count = total = 0
    while head:
        count += 1
        total += head.value
        head = head.next
    return count, total
--- hint
Заведи два счётчика и иди по списку циклом `while`, обновляя оба.
```

```exercise
# Добавить в конец и удалить все
Напиши две функции. `append(head, value)` добавляет узел в конец и возвращает голову. `remove_all(head, value)` удаляет **все** узлы с этим значением и возвращает новую голову.
--- starter
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def append(head, value):
    pass

def remove_all(head, value):
    pass
--- tests
def to_list(head):
    out = []
    while head:
        out.append(head.value)
        head = head.next
    return out

def build(items):
    head = None
    for x in reversed(items):
        head = Node(x, head)
    return head

h = append(None, 1)
assert to_list(h) == [1], "Добавление в пустой список создаёт голову"
h = append(append(h, 2), 3)
assert to_list(h) == [1, 2, 3], "append добавляет в конец"
assert to_list(remove_all(build([1, 2, 3, 2]), 2)) == [1, 3], "Удаляются все двойки"
assert to_list(remove_all(build([7, 7, 1, 7]), 7)) == [1], "В том числе несколько подряд в начале"
assert remove_all(build([5, 5]), 5) is None, "Удалили всё → None"
assert remove_all(None, 1) is None, "Пустой список остаётся пустым"
assert to_list(remove_all(build([1, 2]), 9)) == [1, 2], "Нет такого значения — список не меняется"
--- solution
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def append(head, value):
    if head is None:
        return Node(value)
    current = head
    while current.next:
        current = current.next
    current.next = Node(value)
    return head

def remove_all(head, value):
    while head and head.value == value:
        head = head.next
    current = head
    while current and current.next:
        if current.next.value == value:
            current.next = current.next.next
        else:
            current = current.next
    return head
--- hint
В `remove_all` сначала сдвинь голову, пока она подходит под удаление. Дальше смотри на `current.next` и не шагай вперёд, если только что удалил узел.
```

```exercise
# Плейлист задом наперёд
Плеер хранит треки связным списком. Напиши `reverse(head)`, которая разворачивает список **переподключением ссылок** (без создания новых узлов) и возвращает новую голову.
--- starter
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def reverse(head):
    return head
--- tests
a = Node("intro")
b = Node("hit")
c = Node("outro")
a.next = b
b.next = c
new_head = reverse(a)
assert new_head is c, "Новая голова — бывший последний узел (тот же объект)"
assert c.next is b and b.next is a, "Ссылки направлены назад"
assert a.next is None, "Бывшая голова стала хвостом"
assert reverse(None) is None, "Пустой список → None"
one = Node(1)
assert reverse(one) is one and one.next is None, "Один узел остаётся собой"
--- solution
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def reverse(head):
    prev = None
    while head:
        nxt = head.next
        head.next = prev
        prev = head
        head = nxt
    return prev
--- hint
Три шага в цикле: сохранить следующий узел, развернуть ссылку на `prev`, сдвинуть обе переменные. В конце вернуть `prev`.
```
