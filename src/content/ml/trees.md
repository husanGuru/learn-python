---
title: "Деревья решений и случайный лес"
xp: 35
minutes: 22
---

Дерево решений — это цепочка вопросов «да/нет», как в игре «Угадай, кто». «Возраст больше 30?» → «Доход выше 100 тысяч?» → «Одобрить кредит». Каждый вопрос делит данные на две части, и в конце ветки стоит ответ. Главное достоинство деревьев: их легко читать и объяснять.

## Дерево в sklearn

```python
from sklearn.tree import DecisionTreeClassifier, export_text

# часы учёбы, часы сна
X = [[1, 4], [2, 5], [1, 8], [2, 3], [6, 7], [7, 8], [8, 6], [6, 8]]
y = [0, 0, 0, 0, 1, 1, 1, 1]

tree = DecisionTreeClassifier(random_state=0).fit(X, y)
print(export_text(tree, feature_names=["учёба", "сон"]))
print(tree.predict([[7, 5], [1, 7]]))
```

`export_text` печатает вопросы дерева. Здесь одного вопроса про учёбу хватило, чтобы идеально разделить классы.

## Как дерево выбирает вопрос

Из всех возможных вопросов (признак + порог) выбирается тот, после которого группы получаются как можно «чище». Чистота измеряется **неопределённостью**. Две популярные меры:

- **Индекс Джини**: `1 - сумма(p²)`, где `p` — доли классов в группе;
- **Энтропия**: `-сумма(p · log2(p))`.

Для чистой группы (один класс) обе равны 0, а максимум — при равных долях классов.

```python
from math import log2

def gini(labels):
    n = len(labels)
    return 1 - sum((labels.count(c) / n) ** 2 for c in set(labels))

def entropy(labels):
    n = len(labels)
    probs = [labels.count(c) / n for c in set(labels)]
    return sum(-p * log2(p) for p in probs)

for group in [[1, 1, 1, 1], [1, 1, 1, 0], [1, 1, 0, 0]]:
    print(group, "Джини:", round(gini(group), 3), "энтропия:", round(entropy(group), 3))
```

```predict
def gini(labels):
    n = len(labels)
    return 1 - sum((labels.count(c) / n) ** 2 for c in [0, 1])

left = [0, 0, 0, 1]
right = [1, 1]
score = (len(left) * gini(left) + len(right) * gini(right)) / 6
print(gini(left), gini(right), round(score, 3))
--- explain
В левой группе три нуля и одна единица: `1 - 0.75² - 0.25² = 0.375`. Правая группа чистая, её Джини равен `0.0`. Взвешенная оценка делит по размерам групп: `(4 · 0.375 + 2 · 0.0) / 6 = 0.25`. Чем меньше это число, тем лучше вопрос.
```

## Один шаг построения: поиск лучшего порога

Попробуем вручную найти лучший вопрос вида «признак `<=` порог» для одного признака. Для каждого порога считаем взвешенную неопределённость двух групп, где вес — доля объектов в группе:

```python
def gini(labels):
    n = len(labels)
    return 1 - sum((labels.count(c) / n) ** 2 for c in set(labels))

x = [1, 2, 3, 10, 11, 12]
y = [0, 0, 0, 1, 1, 1]

for threshold in [1.5, 2.5, 6.5, 10.5]:
    left = [yi for xi, yi in zip(x, y) if xi <= threshold]
    right = [yi for xi, yi in zip(x, y) if xi > threshold]
    score = (len(left) * gini(left) + len(right) * gini(right)) / len(y)
    print(threshold, round(score, 3))
```

Порог 6.5 даёт 0: обе группы чистые. Дерево делает ровно это для каждого признака, выбирает лучший вопрос, а затем повторяет процесс внутри каждой группы.

## Глубина дерева и переобучение

Если не ограничивать дерево, оно будет делить данные, пока в каждом листе не останется один объект, то есть запомнит обучение вместе с шумом. Дерево легко переобучается. Ограничивают его параметрами `max_depth` (глубина), `min_samples_leaf` (минимум объектов в листе).

```python
from sklearn.datasets import make_moons
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

X, y = make_moons(n_samples=300, noise=0.35, random_state=0)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=0)

for depth in [1, 3, 5, None]:
    t = DecisionTreeClassifier(max_depth=depth, random_state=0).fit(X_train, y_train)
    print(depth, round(t.score(X_train, y_train), 2), round(t.score(X_test, y_test), 2))
```

`None` — без ограничения: на train точность 1.0, а на test она ниже, чем у дерева глубины 5: лишняя глубина уже подгоняется под шум.

```tip
`max_depth` — первый параметр, который стоит подбирать. Начни с 3–6 и смотри на качество на тестовой выборке или кросс-валидации.
```

## Ансамбль: лес вместо одного дерева

Одно дерево нестабильно: небольшое изменение данных может сильно поменять его вид. Решение — собрать **ансамбль**: много разных деревьев голосуют, побеждает большинство. Это принцип «мудрости толпы»: ошибки отдельных деревьев случайны и друг друга гасят.

Чтобы деревья получились разными, в **случайном лесу** (random forest):

1. Каждое дерево учится на своей случайной выборке с повторениями (**бутстрэп**) из обучающих данных.
2. В каждом разбиении рассматривается лишь случайное подмножество признаков.

```flow
Обучающие данные | вся `X_train`, `y_train`
Бутстрэп | каждое дерево берёт свою выборку с повторениями
Деревья | обучаются независимо, в каждом разбиении видят часть признаков
Голосование | каждое дерево отвечает для нового объекта
Ответ леса | побеждает самый частый класс
```

Бутстрэп можно показать на пальцах:

```python
import random

random.seed(3)
data = list(range(8))
sample = [random.choice(data) for _ in range(len(data))]
print("исходные:", data)
print("бутстрэп:", sorted(sample))
print("не попали:", sorted(set(data) - set(sample)))
```

Некоторые объекты берутся по несколько раз, а некоторые не попадают вовсе, и каждое дерево видит «свою версию» данных. Голосование выглядит так:

```python
from collections import Counter

votes = ["кот", "собака", "кот", "кот", "собака"]
winner, count = Counter(votes).most_common(1)[0]
print(winner, count, "из", len(votes))
```

## Случайный лес в sklearn

```python
from sklearn.datasets import make_moons
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

X, y = make_moons(n_samples=300, noise=0.35, random_state=0)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=0)

tree = DecisionTreeClassifier(random_state=0).fit(X_train, y_train)
forest = RandomForestClassifier(n_estimators=100, random_state=0).fit(X_train, y_train)

print("дерево:", round(tree.score(X_test, y_test), 2))
print("лес:   ", round(forest.score(X_test, y_test), 2))
```

Лес обычно сильно стабильнее и точнее одного дерева. Он ещё и показывает, какие признаки важны:

```python
from sklearn.ensemble import RandomForestClassifier

# часы учёбы, часы сна, случайный шум
X = [[1, 4, 7], [2, 5, 1], [1, 8, 3], [2, 3, 9], [6, 7, 2], [7, 8, 8], [8, 6, 4], [6, 8, 6]]
y = [0, 0, 0, 0, 1, 1, 1, 1]

forest = RandomForestClassifier(n_estimators=50, random_state=0).fit(X, y)
for name, imp in zip(["учёба", "сон", "шум"], forest.feature_importances_):
    print(name, round(float(imp), 2))
```

Важности складываются в 1. На такой крошечной выборке даже шум получает свою долю, на больших данных различие обычно заметнее.

```predict
from collections import Counter

tree_votes = [[1, 0, 1], [1, 1, 0], [0, 1, 0]]
print([Counter(votes).most_common(1)[0][0] for votes in zip(*tree_votes)])
--- explain
Строки — это три дерева, столбцы — три объекта. `zip(*tree_votes)` собирает голоса по каждому объекту: `(1, 1, 0)`, `(0, 1, 1)`, `(1, 0, 0)`. Побеждает большинство: `1`, `1` и `0`.
```

```info
Деревьям не нужно масштабировать признаки: они сравнивают значения с порогом, и масштаб на это не влияет. Это отличие от kNN и линейных моделей.
```

```quiz
? Чему равен индекс Джини группы, где все объекты одного класса?
+ 0
- 0.5
- 1
> Для чистой группы `p = 1`, и `1 - 1² = 0`. Чем меньше Джини, тем «чище» группа.
```

```quiz
? Что произойдёт, если не ограничивать глубину дерева решений?
- Дерево станет слишком простым
+ Оно запомнит обучающие данные и, скорее всего, переобучится
- Оно перестанет работать
> Без ограничений дерево делит данные до тех пор, пока листья не станут чистыми, подгоняясь и под шум.
```

```quiz
? Почему деревья в случайном лесу получаются разными?
- Потому что у них разные алгоритмы
+ Каждое учится на своей бутстрэп-выборке и при разбиении видит случайное подмножество признаков
- Потому что их порядок перемешивается
> Случайность в данных и признаках делает деревья непохожими, а голосование усредняет их ошибки.
```

```exercise bug
# Взвешенный Джини: найди баг
Функция `weighted_gini(left, right)` оценивает разбиение: Джини каждой группы умножается на долю объектов в ней (`len(группы) / общее число`), и результаты складываются. Если обе группы пусты, ответ `0.0`. Сейчас оценка считается как простое среднее двух групп, без учёта их размеров. Исправь функцию.
--- starter
def gini(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    return 1 - sum((labels.count(c) / n) ** 2 for c in set(labels))

def weighted_gini(left, right):
    return (gini(left) + gini(right)) / 2
--- tests
assert round(weighted_gini([0, 0, 0, 1], [1, 1]), 3) == 0.25, "(4 · 0.375 + 2 · 0) / 6 = 0.25"
assert weighted_gini([0, 0], [1, 1]) == 0, "Обе группы чистые — 0"
assert round(weighted_gini([0, 1], []), 3) == 0.5, "Пустая правая группа не вносит вклада"
assert round(weighted_gini([0, 1, 0, 1], [0]), 3) == 0.4, "Большая смешанная группа важнее маленькой чистой: 4 · 0.5 / 5"
assert weighted_gini([], []) == 0.0, "Обе группы пусты — 0.0"
--- solution
def gini(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    return 1 - sum((labels.count(c) / n) ** 2 for c in set(labels))

def weighted_gini(left, right):
    total = len(left) + len(right)
    if total == 0:
        return 0.0
    return (len(left) * gini(left) + len(right) * gini(right)) / total
--- hint
Каждый Джини нужно умножить на размер своей группы, сложить и поделить на общее число объектов. Отдельно обработай `total == 0`.
```

```exercise
# Джини и энтропия
Напиши функции `gini(labels)` и `entropy(labels)` для списка меток. Для пустого списка обе возвращают `0.0`. Энтропия считается по основанию 2 (`math.log2`).
--- starter
from math import log2

def gini(labels):
    pass

def entropy(labels):
    pass
--- tests
assert gini([1, 1, 1, 1]) == 0, "Чистая группа: Джини 0"
assert gini([0, 1]) == 0.5, "Поровну двух классов: 0.5"
assert round(gini([1, 1, 1, 0]), 3) == 0.375, "Три к одному: 1 - 0.75² - 0.25² = 0.375"
assert round(gini(["a", "b", "c"]), 3) == 0.667, "Три разных класса: 1 - 3·(1/3)² = 0.667"
assert gini([]) == 0.0 and entropy([]) == 0.0, "Пустой список → 0.0"
assert entropy(["x", "x"]) == 0, "Чистая группа: энтропия 0"
assert entropy([0, 1]) == 1.0, "Поровну двух классов: энтропия 1 бит"
assert round(entropy([1, 1, 1, 0]), 3) == 0.811, "Три к одному: энтропия 0.811"
assert entropy([0, 0, 1, 1, 2, 2, 3, 3]) == 2.0, "Четыре равных класса: 2 бита"
--- solution
from math import log2

def gini(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    return 1 - sum((labels.count(c) / n) ** 2 for c in set(labels))

def entropy(labels):
    n = len(labels)
    if n == 0:
        return 0.0
    total = 0.0
    for c in set(labels):
        p = labels.count(c) / n
        total -= p * log2(p)
    return total
--- hint
Для каждого уникального класса посчитай долю `p = labels.count(c) / n`. Джини: `1 - сумма(p**2)`. Энтропия: `-сумма(p * log2(p))`. Не забудь ранний `return 0.0` для пустого списка.
```

```exercise
# Лучший порог для одного признака
Напиши функцию `best_split(x, y)`, которая перебирает пороги `t` из уникальных значений `x` и делит данные на `x <= t` и `x > t`. Для каждого порога считается взвешенный Джини: `(len(left) * gini(left) + len(right) * gini(right)) / len(y)`, а пустая группа не рассматривается (порог, после которого правая часть пуста, пропускай). Верни кортеж `(лучший_порог, его_значение)`, где значение округлено до 3 знаков; при равенстве выбирай меньший порог. Если подходящих порогов нет, верни `(None, None)`.
--- starter
def gini(labels):
    n = len(labels)
    return 1 - sum((labels.count(c) / n) ** 2 for c in set(labels))

def best_split(x, y):
    return None, None
--- tests
assert best_split([1, 2, 3, 10, 11, 12], [0, 0, 0, 1, 1, 1]) == (3, 0.0), "Идеальное разделение между 3 и 10"
assert best_split([5, 1, 4, 2], [1, 0, 1, 0]) == (2, 0.0), "x не отсортирован: порог 2 разделяет классы идеально"
assert best_split([1, 2, 3, 4], [0, 0, 1, 0]) == (2, 0.25), "Лучше всего порог 2: слева [0,0], справа [1,0] → 0.25"
assert best_split([1, 2, 3, 4, 5, 6], [0, 1, 0, 1, 0, 1]) == (1, 0.4), "Классы чередуются: лучший порог 1, значение 0.4"
assert best_split([7, 7, 7], [0, 1, 0]) == (None, None), "Все x одинаковые: делить нечем"
assert best_split([3], [1]) == (None, None), "Один объект: делить нечем"
--- solution
def gini(labels):
    n = len(labels)
    return 1 - sum((labels.count(c) / n) ** 2 for c in set(labels))

def best_split(x, y):
    best_t, best_score = None, None
    for t in sorted(set(x)):
        left = [yi for xi, yi in zip(x, y) if xi <= t]
        right = [yi for xi, yi in zip(x, y) if xi > t]
        if not left or not right:
            continue
        score = (len(left) * gini(left) + len(right) * gini(right)) / len(y)
        if best_score is None or score < best_score - 1e-12:
            best_t, best_score = t, score
    if best_t is None:
        return None, None
    return best_t, round(best_score, 3)
--- hint
Перебирай `sorted(set(x))`. Для каждого порога собери `left` и `right`, пропусти пустые группы и обновляй лучший результат только при строго меньшем значении.
```

```exercise
# Голосование леса
Напиши функцию `forest_predict(tree_votes)`, где `tree_votes` — список списков: `tree_votes[i][j]` — ответ дерева `i` для объекта `j`. Верни список ответов леса для каждого объекта: побеждает самая частая метка, а при ничьей берётся та, что меньше (метки сравнимы между собой). Пустой лес → пустой список.
--- starter
def forest_predict(tree_votes):
    return []
--- tests
votes = [[1, 0, 1], [1, 1, 0], [0, 1, 0]]
assert forest_predict(votes) == [1, 1, 0], "Большинство по каждому столбцу: [1, 1, 0]"
assert forest_predict([["кот", "пёс"], ["кот", "кот"], ["пёс", "пёс"]]) == ["кот", "пёс"], "Работает и со строками"
assert forest_predict([[0, 1], [1, 0]]) == [0, 0], "Ничья — берём меньшую метку"
assert forest_predict([[2, 2, 2]]) == [2, 2, 2], "Один «лес» из одного дерева"
assert forest_predict([]) == [], "Пустой лес → пустой список"
assert forest_predict([[3], [1], [3], [1], [2]]) == [1], "Метки 3 и 1 набрали по два голоса: побеждает меньшая, 1"
--- solution
def forest_predict(tree_votes):
    if not tree_votes:
        return []
    result = []
    for j in range(len(tree_votes[0])):
        column = [row[j] for row in tree_votes]
        counts = {}
        for v in column:
            counts[v] = counts.get(v, 0) + 1
        result.append(min(counts, key=lambda v: (-counts[v], v)))
    return result
--- hint
Для каждого объекта `j` собери столбец голосов `[row[j] for row in tree_votes]`, посчитай частоты и выбери метку через `min(counts, key=lambda v: (-counts[v], v))`.
```

```exercise
# Бутстрэп-выборка и «вне пакета»
Напиши функцию `bootstrap(data, seed)`: создай `rng = random.Random(seed)`, получи выборку `sample = [rng.choice(data) for _ in range(len(data))]` и верни кортеж `(sample, oob)`, где `oob` — отсортированный список уникальных элементов `data`, которые в выборку не попали (out-of-bag). Для пустого списка верни `([], [])`.
--- starter
import random

def bootstrap(data, seed):
    return [], []
--- tests
data = list(range(20))
sample, oob = bootstrap(data, 5)
assert len(sample) == 20, "Выборка той же длины, что и исходные данные"
assert all(s in data for s in sample), "В выборке только элементы исходных данных"
assert bootstrap(data, 5) == (sample, oob), "С тем же seed результат повторяется"
assert oob == sorted(set(data) - set(sample)), "oob — элементы, которых нет в выборке, по возрастанию"
assert len(set(sample)) < 20, "При выборке с повторениями почти наверняка есть дубликаты"
assert len(oob) > 0, "Часть объектов должна остаться вне выборки"
assert bootstrap(data, 6)[0] != sample, "С другим seed выборка другая"
assert bootstrap([], 1) == ([], []), "Пустые данные"
s, o = bootstrap(["a"], 0)
assert s == ["a"] and o == [], "Из одного элемента выборка — он же"
--- solution
import random

def bootstrap(data, seed):
    if not data:
        return [], []
    rng = random.Random(seed)
    sample = [rng.choice(data) for _ in range(len(data))]
    oob = sorted(set(data) - set(sample))
    return sample, oob
--- hint
Создай `rng = random.Random(seed)`, набери `len(data)` раз `rng.choice(data)`, а `oob` получи вычитанием множеств и `sorted(...)`.
```
