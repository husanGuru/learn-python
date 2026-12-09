---
title: Деревья и BST
xp: 35
minutes: 18
---

Папки на диске, комментарии с ответами, структура HTML-страницы — всё это **деревья**. В связном списке у узла один следующий, а в дереве у узла может быть несколько **потомков**.

Словарик:

- **корень** — самый верхний узел;
- **потомок** и **родитель** — узлы, соединённые ребром;
- **лист** — узел без потомков;
- **поддерево** — узел вместе со всем, что под ним.

## Двоичное дерево

У каждого узла не больше двух потомков: левый и правый.

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

#        1
#       / \
#      2   3
#     / \
#    4   5
root = Node(1, Node(2, Node(4), Node(5)), Node(3))
print(root.left.right.value)
```

Любое поддерево — тоже дерево, поэтому с деревьями так удобна **рекурсия**:

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def count(node):
    if node is None:
        return 0
    return 1 + count(node.left) + count(node.right)

def height(node):
    if node is None:
        return 0
    return 1 + max(height(node.left), height(node.right))

root = Node(1, Node(2, Node(4), Node(5)), Node(3))
print("узлов:", count(root))
print("высота:", height(root))
```

**Высоту** здесь считаем в узлах: у пустого дерева 0, у одного корня 1.

## Обходы

Порядок, в котором мы посещаем узлы, называется обходом. Три «глубинных» отличаются тем, когда берём сам узел:

- **прямой** (preorder): узел, левое, правое;
- **симметричный** (inorder): левое, узел, правое;
- **обратный** (postorder): левое, правое, узел.

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def preorder(n):
    return [] if n is None else [n.value] + preorder(n.left) + preorder(n.right)

def inorder(n):
    return [] if n is None else inorder(n.left) + [n.value] + inorder(n.right)

def postorder(n):
    return [] if n is None else postorder(n.left) + postorder(n.right) + [n.value]

root = Node(1, Node(2, Node(4), Node(5)), Node(3))
print(preorder(root))
print(inorder(root))
print(postorder(root))
```

```predict
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def inorder(n):
    return [] if n is None else inorder(n.left) + [n.value] + inorder(n.right)

root = Node(1, Node(2, None, Node(4)), Node(3))
print(inorder(root))
--- explain
Симметричный обход: левое поддерево, узел, правое. Слева от корня поддерево с двойкой: у неё нет левого потомка, значит сначала идёт `2`, затем её правый потомок `4`. Потом корень `1` и, наконец, `3`.
```

Есть ещё обход **по уровням** — сверху вниз. Для него нужна очередь:

```python
from collections import deque

class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

root = Node(1, Node(2, Node(4), Node(5)), Node(3))
queue = deque([root])
while queue:
    node = queue.popleft()
    print(node.value, end=" ")
    for child in (node.left, node.right):
        if child:
            queue.append(child)
```

```quiz
? Какой обход подойдёт, чтобы посчитать размер папки: сначала узнать размеры всех вложенных, а потом сложить?
- Прямой (preorder)
+ Обратный (postorder)
- По уровням сверху вниз
> В обратном обходе потомки обрабатываются раньше родителя.
```

## BST — дерево поиска

В **двоичном дереве поиска** (Binary Search Tree) для каждого узла всё левое поддерево **меньше** него, а всё правое — **больше**. Это как бинарный поиск в форме дерева: каждое сравнение отсекает целую ветку.

```python
class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None

def insert(root, value):
    if root is None:
        return Node(value)
    if value < root.value:
        root.left = insert(root.left, value)
    elif value > root.value:
        root.right = insert(root.right, value)
    return root

def contains(root, value):
    while root:
        if value == root.value:
            return True
        root = root.left if value < root.value else root.right
    return False

def inorder(n):
    return [] if n is None else inorder(n.left) + [n.value] + inorder(n.right)

root = None
for x in [50, 30, 70, 20, 40, 80]:
    root = insert(root, x)

print(contains(root, 40), contains(root, 45))
print(inorder(root))
```

Обрати внимание: симметричный обход BST выдаёт значения **по возрастанию**.

```predict
class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None

def insert(root, value):
    if root is None:
        return Node(value)
    if value < root.value:
        root.left = insert(root.left, value)
    elif value > root.value:
        root.right = insert(root.right, value)
    return root

root = None
for x in [4, 2, 6, 2, 3, 1]:
    root = insert(root, x)
print(root.left.value, root.left.right.value, root.right.value)
--- explain
Корень — `4` (вставлен первым). Двойка меньше четырёх и уходит влево, шестёрка вправо. Вторая двойка равна уже имеющейся и игнорируется. Тройка: меньше `4`, больше `2` — становится правым потомком двойки. Значит, `root.left` — это `2`, его правый потомок — `3`, а `root.right` — `6`.
```

```warn
Скорость поиска зависит от высоты. В сбалансированном дереве это O(log n), но если вставлять уже отсортированные числа, дерево вытянется в цепочку и поиск станет O(n). Поэтому в библиотеках используют самобалансирующиеся деревья (AVL, красно-чёрные).
```

```quiz
? В пустое BST по очереди вставили `1, 2, 3, 4`. Какова высота дерева?
- 2
- 3
+ 4
> Каждое новое число больше предыдущих и уходит вправо — получается цепочка из четырёх узлов.
```

```exercise bug
# Баг: это точно BST?
Функция `is_bst(node)` должна проверять, что дерево — двоичное дерево поиска: **всё** левое поддерево каждого узла меньше него, а всё правое больше (повторов нет). Сейчас она проверяет только непосредственных потомков и пропускает некоторые неправильные деревья. Исправь её.
--- starter
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def is_bst(node):
    if node is None:
        return True
    if node.left is not None and node.left.value >= node.value:
        return False
    if node.right is not None and node.right.value <= node.value:
        return False
    return is_bst(node.left) and is_bst(node.right)
--- tests
good = Node(50, Node(30, Node(20), Node(40)), Node(70, Node(60), Node(80)))
assert is_bst(good) is True, "Правильное дерево поиска"
assert is_bst(None) is True, "Пустое дерево — BST"
assert is_bst(Node(1)) is True, "Один узел — BST"
assert is_bst(Node(5, Node(5))) is False, "Равное значение слева нарушает правило"
assert is_bst(Node(2, Node(3))) is False, "Левый потомок больше родителя"
bad = Node(50, Node(30, Node(20), Node(60)), Node(70))
assert is_bst(bad) is False, "60 стоит левее 50, но больше 50"
bad2 = Node(10, Node(5), Node(15, Node(6), Node(20)))
assert is_bst(bad2) is False, "6 стоит правее 10, но меньше 10"
--- solution
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def is_bst(node, low=None, high=None):
    if node is None:
        return True
    if low is not None and node.value <= low:
        return False
    if high is not None and node.value >= high:
        return False
    return is_bst(node.left, low, node.value) and is_bst(node.right, node.value, high)
--- hint
Недостаточно сравнить узел с родителем: значение должно лежать в допустимом интервале всех предков. Передавай вниз границы `low` и `high` и сужай их на каждом шаге.
```

```exercise
# Сумма и листья
Напиши две рекурсивные функции: `tree_sum(node)` — сумма всех значений, `count_leaves(node)` — количество листьев. Для пустого дерева обе возвращают 0.
--- starter
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def tree_sum(node):
    pass

def count_leaves(node):
    pass
--- tests
t = Node(1, Node(2, Node(4), Node(5)), Node(3))
assert tree_sum(t) == 15, "Сумма 1+2+3+4+5 = 15"
assert count_leaves(t) == 3, "Листья: 4, 5, 3"
assert tree_sum(None) == 0 and count_leaves(None) == 0, "Пустое дерево → 0"
assert count_leaves(Node(10)) == 1, "Одинокий корень — тоже лист"
chain = Node(1, None, Node(-2, Node(7)))
assert tree_sum(chain) == 6, "Отрицательные значения учитываются"
assert count_leaves(chain) == 1, "В цепочке один лист"
--- solution
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def tree_sum(node):
    if node is None:
        return 0
    return node.value + tree_sum(node.left) + tree_sum(node.right)

def count_leaves(node):
    if node is None:
        return 0
    if node.left is None and node.right is None:
        return 1
    return count_leaves(node.left) + count_leaves(node.right)
--- hint
Базовый случай — `node is None`. Для листьев нужен ещё один: оба потомка пустые.
```

```exercise
# Свой BST
Допиши класс `BST`. `insert(value)` вставляет значение (повторы игнорируются), `contains(value)` возвращает `True`/`False`, `height()` — высоту в узлах (пустое дерево — 0).
--- starter
class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None

class BST:
    def __init__(self):
        self.root = None

    def insert(self, value):
        pass

    def contains(self, value):
        pass

    def height(self):
        pass
--- tests
t = BST()
assert t.height() == 0 and t.contains(1) is False, "Пустое дерево: высота 0, ничего не содержит"
for x in [50, 30, 70, 20, 40, 80]:
    t.insert(x)
assert all(t.contains(x) is True for x in [50, 30, 70, 20, 40, 80]), "Все вставленные значения находятся"
assert t.contains(45) is False and t.contains(100) is False, "Отсутствующих значений нет"
assert t.root.value == 50 and t.root.left.value == 30 and t.root.right.value == 70, "Меньшие уходят влево, большие вправо"
assert t.height() == 3, "Высота этого дерева — 3"
t.insert(30)
assert t.height() == 3 and t.root.left.left.value == 20 and t.root.left.right.value == 40, "Повтор не меняет дерево"
line = BST()
for x in [1, 2, 3, 4, 5]:
    line.insert(x)
assert line.height() == 5, "Отсортированные данные дают цепочку"
--- solution
class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None

class BST:
    def __init__(self):
        self.root = None

    def insert(self, value):
        if self.root is None:
            self.root = Node(value)
            return
        node = self.root
        while value != node.value:
            side = "left" if value < node.value else "right"
            if getattr(node, side) is None:
                setattr(node, side, Node(value))
                return
            node = getattr(node, side)

    def contains(self, value):
        node = self.root
        while node:
            if value == node.value:
                return True
            node = node.left if value < node.value else node.right
        return False

    def height(self):
        def h(node):
            if node is None:
                return 0
            return 1 + max(h(node.left), h(node.right))
        return h(self.root)
--- hint
Спускайся от корня: меньше — влево, больше — вправо, пока не найдёшь пустое место. Высоту удобно считать вспомогательной рекурсивной функцией.
```

```exercise
# Размер папки
Файловая система — тоже дерево, только потомков может быть сколько угодно. Файл — это число (размер), папка — словарь `имя: содержимое`. Напиши `total_size(folder)` — суммарный размер всех файлов, и `find_files(folder, name)` — список путей до всех файлов с именем `name` (путь вида `docs/work/cv.pdf`).
--- starter
def total_size(folder):
    pass

def find_files(folder, name):
    pass
--- tests
fs = {"a.txt": 10, "docs": {"cv.pdf": 200, "work": {"cv.pdf": 50, "plan.md": 5}}, "empty": {}}
assert total_size(fs) == 265, "Сумма всех файлов, включая вложенные"
assert total_size({}) == 0, "Пустая папка весит 0"
assert total_size({"x": {"y": {"z": 7}}}) == 7, "Глубокая вложенность"
assert sorted(find_files(fs, "cv.pdf")) == ["docs/cv.pdf", "docs/work/cv.pdf"], "Находятся оба cv.pdf с полными путями"
assert find_files(fs, "a.txt") == ["a.txt"], "Файл в корне — путь без слеша"
assert find_files(fs, "нет.txt") == [], "Ничего не найдено → []"
assert find_files(fs, "docs") == [], "Папки не считаются файлами"
--- solution
def total_size(folder):
    total = 0
    for item in folder.values():
        total += total_size(item) if isinstance(item, dict) else item
    return total

def find_files(folder, name):
    found = []
    for key, item in folder.items():
        if isinstance(item, dict):
            found += [key + "/" + path for path in find_files(item, name)]
        elif key == name:
            found.append(key)
    return found
--- hint
Проверяй `isinstance(item, dict)`: если это папка — рекурсивный вызов. Пути из вложенной папки дополняй её именем и слешем.
```
