---
title: "Графы: BFS и DFS"
xp: 35
minutes: 20
---

Кто с кем дружит в соцсети, какие города соединены дорогами, какие пакеты зависят друг от друга, куда можно пройти по лабиринту — всё это **графы**. Граф состоит из **вершин** (люди, города, клетки) и **рёбер** (связи между ними).

Дерево, которое ты уже знаешь, — частный случай графа. В графе общего вида нет корня, к вершине может вести несколько путей, а ещё бывают **циклы**: можно выйти из вершины и вернуться в неё.

Рёбра бывают:

- **неориентированные** — дружба: если Аня друг Бори, то и Боря друг Ани;
- **ориентированные** — подписка: Аня читает Борю, а Боря Аню — не обязательно.

## Список смежности

Самый удобный способ хранить граф в Python — словарь «вершина → список соседей»:

```python
graph = {
    "Аня": ["Боря", "Вика"],
    "Боря": ["Аня", "Гена"],
    "Вика": ["Аня", "Гена"],
    "Гена": ["Боря", "Вика", "Даша"],
    "Даша": ["Гена"],
}

print("Друзья Гены:", graph["Гена"])
print("Связаны ли Аня и Даша напрямую?", "Даша" in graph["Аня"])
```

Часто на вход дают просто список рёбер. Собрать из него граф помогает `defaultdict`:

```python
from collections import defaultdict

edges = [(1, 2), (1, 3), (2, 4), (3, 4), (4, 5)]
graph = defaultdict(list)
for a, b in edges:
    graph[a].append(b)
    graph[b].append(a)  # граф неориентированный — добавляем в обе стороны

print(dict(graph))
```

## BFS: обход в ширину

**BFS** (breadth-first search) расходится от старта волнами: сначала все соседи, потом соседи соседей и так далее. Для этого нужна **очередь** (`deque`) и множество уже увиденных вершин.

```python
from collections import deque

def bfs(graph, start):
    seen = {start}
    queue = deque([start])
    order = []
    while queue:
        node = queue.popleft()
        order.append(node)
        for neighbor in graph[node]:
            if neighbor not in seen:
                seen.add(neighbor)
                queue.append(neighbor)
    return order

graph = {1: [2, 3], 2: [1, 4], 3: [1, 4], 4: [2, 3, 5], 5: [4]}
print(bfs(graph, 1))
```

```warn
Вершину помечают увиденной **в момент добавления в очередь**, а не когда достают из неё. Иначе одна и та же вершина попадёт в очередь несколько раз. А без множества `seen` цикл в графе заставит программу ходить по кругу вечно.
```

## Кратчайший путь

Раз BFS идёт волнами, то первый раз он добирается до вершины **по самому короткому пути** (по числу рёбер). Достаточно запоминать расстояние:

```python
from collections import deque

def distances(graph, start):
    dist = {start: 0}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        for neighbor in graph[node]:
            if neighbor not in dist:
                dist[neighbor] = dist[node] + 1
                queue.append(neighbor)
    return dist

graph = {1: [2, 3], 2: [1, 4], 3: [1, 4], 4: [2, 3, 5], 5: [4]}
print(distances(graph, 1))
```

Словарь `dist` заодно заменяет множество `seen`.

## DFS: обход в глубину

**DFS** (depth-first search) идёт по одной ветке до упора и только потом возвращается. Его удобно писать рекурсией:

```python
def dfs(graph, node, seen=None):
    if seen is None:
        seen = []
    seen.append(node)
    for neighbor in graph[node]:
        if neighbor not in seen:
            dfs(graph, neighbor, seen)
    return seen

graph = {1: [2, 3], 2: [1, 4], 3: [1, 4], 4: [2, 3, 5], 5: [4]}
print(dfs(graph, 1))
```

Для больших графов рекурсия упрётся в лимит глубины. Тогда берут явный **стек** — обычный список:

```python
def dfs_stack(graph, start):
    seen = set()
    stack = [start]
    order = []
    while stack:
        node = stack.pop()
        if node in seen:
            continue
        seen.add(node)
        order.append(node)
        for neighbor in reversed(graph[node]):
            stack.append(neighbor)
    return order

chain = {i: [i + 1] for i in range(10000)}
chain[10000] = []
print(len(dfs_stack(chain, 0)))
```

Оба обхода работают за `O(V + E)`: каждая вершина и каждое ребро обрабатываются ограниченное число раз. Это верно, когда `seen` — множество или словарь. В рекурсивном `dfs` выше для наглядности взят список: проверка `in` по нему стоит O(V), поэтому на больших графах замени его на множество.

```predict
def dfs(g, node, seen):
    seen.append(node)
    for nb in g[node]:
        if nb not in seen:
            dfs(g, nb, seen)
    return seen

g = {1: [3, 2], 2: [4], 3: [4], 4: []}
print(dfs(g, 1, []))
--- explain
DFS идёт по соседям в том порядке, в котором они записаны: от `1` сначала к `3`, оттуда к `4`. Только после возврата доходит до `2`. Четвёрка к тому моменту уже посещена. Итог: `[1, 3, 4, 2]`; BFS на этом графе дал бы `[1, 3, 2, 4]`.
```

```predict
from collections import deque

g = {1: [2, 3], 2: [4], 3: [4, 5], 4: [6], 5: [6], 6: []}
dist = {1: 0}
queue = deque([1])
while queue:
    node = queue.popleft()
    for nb in g[node]:
        if nb not in dist:
            dist[nb] = dist[node] + 1
            queue.append(nb)
print(dist[6], len(dist))
--- explain
До шестой вершины можно дойти по путям `1-2-4-6` и `1-3-5-6` и других, но все они из трёх рёбер, поэтому `dist[6]` равен `3`. В словаре в итоге все шесть вершин.
```

## Граф, которого не видно

Граф не обязательно хранить явно. В лабиринте вершины — это клетки, а соседи — клетки сверху, снизу, слева и справа:

```python
maze = [
    "..#.",
    ".##.",
    "....",
]

def neighbors(r, c):
    for dr, dc in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
        nr, nc = r + dr, c + dc
        if 0 <= nr < len(maze) and 0 <= nc < len(maze[0]) and maze[nr][nc] == ".":
            yield nr, nc

print(list(neighbors(0, 0)))
print(list(neighbors(2, 3)))
```

```quiz
? Какая структура данных лежит в основе BFS?
+ Очередь
- Стек
- Куча
> Очередь отдаёт вершины в порядке поступления, поэтому сначала обрабатываются все ближние, потом дальние.
```

```quiz
? Нужно найти минимальное число пересадок в метро между двумя станциями. Что выбрать?
- DFS
+ BFS
- Сортировку станций по алфавиту
> BFS первым находит путь с наименьшим числом рёбер. DFS найдёт какой-то путь, но не обязательно кратчайший.
```

```quiz
? Зачем при обходе графа нужно множество посещённых вершин?
- Чтобы вершины выводились по возрастанию
- Только чтобы экономить память
+ Чтобы не зациклиться и не обрабатывать вершину повторно
> В графе есть циклы и несколько путей к одной вершине.
```

```order
# Расстояние в графе
Собери программу, которая считает BFS-расстояния от вершины `1` и печатает расстояние до вершины `4`.
--- lines
from collections import deque
graph = {1: [2, 3], 2: [4], 3: [4], 4: []}
dist = {1: 0}
queue = deque([1])
while queue:
    node = queue.popleft()
    for nb in graph[node]:
        if nb not in dist:
            dist[nb] = dist[node] + 1
            queue.append(nb)
print(dist[4])
--- explain
Сначала импорт и данные, затем начальное состояние: у старта расстояние 0, он в очереди. В цикле достаём вершину, перебираем соседей и для новых записываем расстояние на 1 больше. Печатаем после цикла.
```

```exercise
# Построй граф
Напиши функцию `build_graph(edges)`. Она получает список пар `(a, b)` — рёбер неориентированного графа — и возвращает обычный словарь «вершина → отсортированный список соседей».
--- starter
def build_graph(edges):
    pass
--- tests
assert build_graph([(1, 2), (1, 3)]) == {1: [2, 3], 2: [1], 3: [1]}, "Рёбра 1-2 и 1-3 добавлены в обе стороны"
assert build_graph([(3, 1), (2, 1)]) == {1: [2, 3], 2: [1], 3: [1]}, "Списки соседей отсортированы"
assert build_graph([]) == {}, "Нет рёбер — пустой словарь"
assert build_graph([("b", "a")]) == {"a": ["b"], "b": ["a"]}, "Работает со строками"
assert type(build_graph([(1, 2)])) is dict, "Возвращается обычный dict"
--- solution
def build_graph(edges):
    graph = {}
    for a, b in edges:
        graph.setdefault(a, []).append(b)
        graph.setdefault(b, []).append(a)
    for node in graph:
        graph[node].sort()
    return graph
--- hint
Для каждого ребра добавь `b` в соседи `a` и `a` в соседи `b`. Поможет `setdefault`. В конце отсортируй каждый список.
```

```exercise
# Рукопожатия
Напиши функцию `distance(graph, start, goal)`: она возвращает минимальное число рёбер на пути от `start` до `goal`. Если пути нет, верни `-1`. Граф — список смежности, обе вершины в нём есть.
--- starter
def distance(graph, start, goal):
    pass
--- tests
g = {1: [2, 3], 2: [1, 4], 3: [1, 4], 4: [2, 3, 5], 5: [4], 6: []}
assert distance(g, 1, 5) == 3, "От 1 до 5 — три ребра"
assert distance(g, 1, 1) == 0, "До самого себя — 0"
assert distance(g, 2, 3) == 2, "От 2 до 3 — два ребра"
assert distance(g, 1, 6) == -1, "Вершина 6 недостижима"
short = {"a": ["b", "e"], "b": ["c"], "c": ["d"], "d": ["z"], "e": ["z"], "z": []}
assert distance(short, "a", "z") == 2, "Нужен именно кратчайший путь"
assert distance(short, "z", "a") == -1, "Рёбра ориентированные: назад пути нет"
--- solution
from collections import deque

def distance(graph, start, goal):
    dist = {start: 0}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        if node == goal:
            return dist[node]
        for neighbor in graph[node]:
            if neighbor not in dist:
                dist[neighbor] = dist[node] + 1
                queue.append(neighbor)
    return -1
--- hint
Это BFS со словарём расстояний. Когда достал из очереди `goal`, верни расстояние. Если очередь опустела — `-1`.
```

```exercise
# Компании друзей
Напиши функцию `count_groups(graph)`: сколько в неориентированном графе компонент связности, то есть отдельных компаний, внутри которых все знакомы напрямую или через друзей. Одинокий человек — тоже компания.
--- starter
def count_groups(graph):
    pass
--- tests
assert count_groups({}) == 0, "Пустой граф — 0 компаний"
assert count_groups({1: []}) == 1, "Одиночка — одна компания"
assert count_groups({1: [2], 2: [1], 3: []}) == 2, "Пара и одиночка"
assert count_groups({1: [2, 3], 2: [1, 3], 3: [1, 2]}) == 1, "Треугольник — одна компания"
assert count_groups({"a": ["b"], "b": ["a"], "c": ["d"], "d": ["c"], "e": []}) == 3, "Три компании"
big = {i: [j for j in (i - 1, i + 1) if 0 <= j < 5000] for i in range(5000)}
assert count_groups(big) == 1, "Длинная цепочка из 5000 человек — одна компания"
--- solution
def count_groups(graph):
    seen = set()
    count = 0
    for start in graph:
        if start in seen:
            continue
        count += 1
        seen.add(start)
        stack = [start]
        while stack:
            node = stack.pop()
            for neighbor in graph[node]:
                if neighbor not in seen:
                    seen.add(neighbor)
                    stack.append(neighbor)
    return count
--- hint
Перебирай все вершины. Нашёл непосещённую — увеличь счётчик и обойди из неё всё достижимое. Для длинных цепочек используй стек или очередь вместо рекурсии.
```

```exercise
# Выход из лабиринта
Робот-пылесос ищет дорогу на базу. Напиши функцию `shortest_path(maze)`: `maze` — список строк одинаковой длины, `.` — свободно, `#` — стена. Старт в левом верхнем углу, цель в правом нижнем, ходить можно вверх, вниз, влево и вправо. Верни минимальное число шагов или `-1`, если пройти нельзя (в том числе если старт или цель заняты стеной).
--- starter
def shortest_path(maze):
    pass
--- tests
assert shortest_path(["..", ".."]) == 2, "Пустое поле 2x2 — два шага"
assert shortest_path(["."]) == 0, "Старт и есть цель"
assert shortest_path(["..#.", ".##.", "...."]) == 5, "Обход стен: 5 шагов"
assert shortest_path([".#", "#."]) == -1, "Стены перекрыли путь"
assert shortest_path(["#.", ".."]) == -1, "Старт в стене"
assert shortest_path(["..", ".#"]) == -1, "Цель в стене"
assert shortest_path(["...", "##.", "...", ".##", "..."]) == 10, "Змейка: приходится возвращаться влево"
--- solution
from collections import deque

def shortest_path(maze):
    rows, cols = len(maze), len(maze[0])
    goal = (rows - 1, cols - 1)
    if maze[0][0] == "#" or maze[goal[0]][goal[1]] == "#":
        return -1
    dist = {(0, 0): 0}
    queue = deque([(0, 0)])
    while queue:
        r, c = queue.popleft()
        if (r, c) == goal:
            return dist[(r, c)]
        for nr, nc in [(r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)]:
            if 0 <= nr < rows and 0 <= nc < cols and maze[nr][nc] == "." and (nr, nc) not in dist:
                dist[(nr, nc)] = dist[(r, c)] + 1
                queue.append((nr, nc))
    return -1
--- hint
Клетка `(r, c)` — это вершина. Запусти BFS из `(0, 0)`, перебирая четырёх соседей и проверяя границы и стены.
```
