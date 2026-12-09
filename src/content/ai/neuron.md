---
title: "Нейрон и функции активации"
xp: 30
minutes: 18
---

Нейросеть выглядит как магия, но строится из очень простого кирпичика — **нейрона**. Он делает три вещи:

1. умножает каждый вход на свой **вес**;
2. складывает всё вместе и прибавляет **смещение** (bias);
3. пропускает результат через **функцию активации**.

Ты уже знаком с первыми двумя шагами: это линейная регрессия `w1*x1 + w2*x2 + b`. Новинка только в третьем шаге.

## Путь сигнала через нейрон

```flow
Входы | числа `x1, x2, ...` приходят снаружи или из прошлого слоя
Веса | каждый вход умножается на свой вес `w`
Сумма | всё складывается и прибавляется смещение: `z = w1*x1 + w2*x2 + b`
Активация | `z` проходит через sigmoid, ReLU или tanh и получает «изгиб»
Выход | число `a = f(z)` уходит в следующий слой
```

## Взвешенная сумма

Вес говорит, насколько важен вход. Смещение сдвигает результат, как свободный член в прямой. Допустим, нейрон решает, идти ли гулять: входы — солнечность и наличие друзей.

```python
def weighted_sum(inputs, weights, bias):
    total = bias
    for x, w in zip(inputs, weights):
        total += x * w
    return total

# [солнечно, друзья свободны, дома много дел]
inputs = [1, 1, 0]
weights = [2.0, 3.0, -4.0]
print(weighted_sum(inputs, weights, bias=-1.5))
print(weighted_sum([1, 0, 1], weights, bias=-1.5))
```

Положительный вес «голосует за», отрицательный — «против». Итог — просто число, и оно может быть любым: `-100` или `37.2`.

## Зачем нужна активация

Если оставить только взвешенные суммы, то сколько слоёв ни складывай, получится одна большая линейная функция: композиция линейных функций линейна. Такая сеть не отличит XOR от шума. **Функция активации** добавляет изгиб, нелинейность, и именно она даёт сети выразительность.

Посмотрим на три главные.

## Sigmoid

Сжимает любое число в диапазон от 0 до 1, поэтому её удобно читать как вероятность: `1 / (1 + e^(-z))`.

```python
import math

def sigmoid(z):
    return 1 / (1 + math.exp(-z))

for z in [-6, -2, 0, 2, 6]:
    print(z, round(sigmoid(z), 4))
```

Ноль превращается в `0.5`, большие положительные числа стремятся к 1, большие отрицательные — к 0. Знакомо? Именно так работает логистическая регрессия: это нейрон с сигмоидой.

## ReLU

Rectified Linear Unit: отрицательное обнуляет, положительное пропускает как есть. Формула — `max(0, z)`. Проще некуда, считается быстро, поэтому ReLU стала стандартом для скрытых слоёв.

```python
def relu(z):
    return max(0, z)

for z in [-3, -0.5, 0, 0.5, 3]:
    print(z, relu(z))
```

```predict
def relu(z):
    return max(0, z)

print(relu(-2.5), relu(0), relu(1.5))
--- explain
`max(0, -2.5)` возвращает `0` — целое число, потому что именно оно оказалось больше. Для `relu(0)` тоже получается `0`, а положительное число проходит как есть: `1.5`.
```

## Tanh

Гиперболический тангенс похож на сигмоиду, но выдаёт значения от -1 до 1 и симметричен относительно нуля.

```python
import math

for z in [-3, -1, 0, 1, 3]:
    print(z, round(math.tanh(z), 4))
```

```info
Сигмоида и tanh «насыщаются»: на больших по модулю z кривая почти плоская, и градиент (о нём в следующем уроке) становится крошечным. ReLU на положительной стороне не насыщается, поэтому глубокие сети с ней учатся лучше.
```

```predict
import math

def sigmoid(z):
    return 1 / (1 + math.exp(-z))

print(round(sigmoid(2) + sigmoid(-2), 4))
print(round(math.tanh(-1) + math.tanh(1), 4))
--- explain
Сигмоида симметрична относительно точки `(0, 0.5)`: `sigmoid(-z) = 1 - sigmoid(z)`, поэтому сумма равна `1.0`. А tanh симметричен относительно нуля (нечётная функция): `tanh(-z) = -tanh(z)`, и сумма равна `0.0`.
```

## Нейрон целиком

Соберём всё вместе: нейрон — это функция, которая принимает входы и возвращает выход.

```python
import math

def neuron(inputs, weights, bias, activation):
    z = bias + sum(x * w for x, w in zip(inputs, weights))
    return activation(z)

sigmoid = lambda z: 1 / (1 + math.exp(-z))
relu = lambda z: max(0, z)

x = [0.5, -1.0, 2.0]
w = [0.8, 0.2, -0.5]
print("sigmoid:", round(neuron(x, w, 0.1, sigmoid), 4))
print("relu:", round(neuron(x, w, 0.1, relu), 4))
print("tanh:", round(neuron(x, w, 0.1, math.tanh), 4))
```

Активацию мы передаём как функцию: в Python функции — обычные значения, и это очень удобно.

## Нейрон как логическая схема

Подбором весов нейрон можно превратить в логический элемент. Вот AND: единица только если оба входа единицы.

```python
def step(z):
    return 1 if z > 0 else 0

def and_gate(a, b):
    return step(a * 1 + b * 1 - 1.5)

for a in (0, 1):
    for b in (0, 1):
        print(a, b, "->", and_gate(a, b))
```

Обучение нейросети — это автоматический подбор таких весов и смещений. Как именно, разберём в следующем уроке.

```tip
Когда выбираешь активацию: ReLU — по умолчанию для скрытых слоёв, sigmoid — на выходе для вероятности «да/нет», tanh — когда нужны значения вокруг нуля.
```

```quiz
? Что произойдёт, если во всех слоях сети убрать функции активации?
- Сеть перестанет вычислять и вернёт ноль
+ Сеть станет эквивалентна одной линейной функции
- Сеть будет обучаться быстрее и точнее
> Композиция линейных преобразований — снова линейное преобразование, поэтому глубина без нелинейности ничего не даёт.
```

```quiz
? Чему равна `sigmoid(0)`?
- `0`
+ `0.5`
- `1`
> `1 / (1 + e^0) = 1 / 2 = 0.5`. Это точка «полной неуверенности».
```

```quiz
? Какую функцию активации разумно поставить на выход, если нужна вероятность от 0 до 1?
- ReLU
- tanh
+ sigmoid
> Сигмоида зажимает выход в диапазон (0, 1). ReLU не ограничена сверху, tanh возвращает значения от -1 до 1.
```

```exercise
# Три активации
Напиши функции `sigmoid(z)`, `relu(z)` и `tanh(z)` без готовых `math.tanh`: `tanh` выражай через экспоненту, `(e^z - e^-z) / (e^z + e^-z)`. Используй модуль `math`.
--- starter
import math

def sigmoid(z):
    pass

def relu(z):
    pass

def tanh(z):
    pass
--- tests
import math
assert abs(sigmoid(0) - 0.5) < 1e-9, "sigmoid(0) = 0.5"
assert abs(sigmoid(2) - 0.8807970779778823) < 1e-9, "sigmoid(2) ≈ 0.8808"
assert abs(sigmoid(-2) - 0.11920292202211755) < 1e-9, "sigmoid(-2) ≈ 0.1192"
assert relu(-5) == 0, "relu(-5) = 0"
assert relu(0) == 0, "relu(0) = 0"
assert relu(3.5) == 3.5, "relu(3.5) = 3.5"
for z in [-2, -0.3, 0, 1, 2.5]:
    assert abs(tanh(z) - math.tanh(z)) < 1e-9, f"tanh({z}) должен совпасть с math.tanh"
assert "math.tanh" not in _code, "math.tanh использовать нельзя, выразись через exp"
--- solution
import math

def sigmoid(z):
    return 1 / (1 + math.exp(-z))

def relu(z):
    return max(0, z)

def tanh(z):
    return (math.exp(z) - math.exp(-z)) / (math.exp(z) + math.exp(-z))
--- hint
sigmoid: `1 / (1 + math.exp(-z))`. relu: `max(0, z)`. tanh: подставь `math.exp(z)` и `math.exp(-z)` в формулу из условия.
```

```exercise
# Один нейрон
Напиши функцию `neuron(inputs, weights, bias, activation)`: она считает `bias + сумма(x * w)` и возвращает `activation(z)`. Если длины `inputs` и `weights` разные, подними `ValueError`.
--- starter
def neuron(inputs, weights, bias, activation):
    pass
--- tests
import math
ident = lambda z: z
assert neuron([1, 2], [3, 4], 0, ident) == 11, "1*3 + 2*4 = 11"
assert neuron([1, 2], [3, 4], -1, ident) == 10, "Смещение прибавляется"
assert neuron([], [], 5, ident) == 5, "Без входов результат равен смещению"
assert neuron([1, 1], [1, 1], -5, lambda z: max(0, z)) == 0, "С ReLU отрицательное обнуляется"
assert abs(neuron([0.5], [2.0], 0, lambda z: 1 / (1 + math.exp(-z))) - 0.7310585786300049) < 1e-9, "Активация применяется к сумме"
try:
    neuron([1, 2, 3], [1, 2], 0, ident)
    assert False, "Разная длина входов и весов должна давать ValueError"
except ValueError:
    pass
--- solution
def neuron(inputs, weights, bias, activation):
    if len(inputs) != len(weights):
        raise ValueError("Длины не совпадают")
    z = bias
    for x, w in zip(inputs, weights):
        z += x * w
    return activation(z)
--- hint
Сначала проверь `len`, потом накопи сумму в цикле по `zip(inputs, weights)`, начиная с `bias`, и верни `activation(z)`.
```

```exercise bug
# Нейрон с лишним смещением
Функция `neuron(inputs, weights, bias)` должна считать `z = bias + сумма(x * w)` и возвращать `max(0, z)` (ReLU). Сейчас результат неверный: например, для входов `[1, 2]`, весов `[3, 4]` и смещения `-5` должно получиться `6`, а программа выдаёт другое число. Найди и исправь ошибку.
--- starter
def neuron(inputs, weights, bias):
    z = 0
    for x, w in zip(inputs, weights):
        z += x * w + bias
    return max(0, z)
--- tests
assert neuron([1, 2], [3, 4], -5) == 6, "1*3 + 2*4 - 5 = 6: смещение прибавляется один раз"
assert neuron([1, 2], [3, 4], 0) == 11, "При нулевом смещении сумма равна 11"
assert neuron([], [], 2) == 2, "Без входов результат равен смещению"
assert neuron([], [], -2) == 0, "Отрицательный результат ReLU обнуляет"
assert neuron([5], [1], -10) == 0, "5 - 10 < 0, ReLU даёт 0"
assert neuron([1, 1, 1], [1, 1, 1], 1) == 4, "Три входа, смещение учтено один раз"
--- solution
def neuron(inputs, weights, bias):
    z = bias
    for x, w in zip(inputs, weights):
        z += x * w
    return max(0, z)
--- hint
Сколько раз выполняется `+ bias` для нейрона с тремя входами? Смещение должно попасть в сумму один раз, до цикла.
```

```exercise
# Логические элементы из нейронов
Используя ступенчатую активацию (1, если сумма больше 0, иначе 0), подбери веса и смещения так, чтобы функции `gate_or(a, b)` и `gate_nand(a, b)` работали как логические OR и NAND на входах 0 и 1. Внутри вызывай готовую `step_neuron`.
--- starter
def step_neuron(inputs, weights, bias):
    z = bias + sum(x * w for x, w in zip(inputs, weights))
    return 1 if z > 0 else 0

def gate_or(a, b):
    return step_neuron([a, b], [0, 0], 0)

def gate_nand(a, b):
    return step_neuron([a, b], [0, 0], 0)
--- tests
for a in (0, 1):
    for b in (0, 1):
        assert gate_or(a, b) == (1 if (a or b) else 0), f"OR({a}, {b}) неверен"
        assert gate_nand(a, b) == (0 if (a and b) else 1), f"NAND({a}, {b}) неверен"
assert "step_neuron" in _code, "Используй step_neuron"
--- solution
def step_neuron(inputs, weights, bias):
    z = bias + sum(x * w for x, w in zip(inputs, weights))
    return 1 if z > 0 else 0

def gate_or(a, b):
    return step_neuron([a, b], [1, 1], -0.5)

def gate_nand(a, b):
    return step_neuron([a, b], [-1, -1], 1.5)
--- hint
OR: достаточно одной единицы, значит веса `[1, 1]` и небольшое отрицательное смещение, например -0.5. NAND — зеркало AND: веса отрицательные, смещение 1.5.
```

```exercise
# Кредитный скоринг одним нейроном
Банк оценивает заявку: `credit_decision(income, debt, age)` считает `z = 0.04*income - 0.08*debt + 0.1*age - 3` (доход и долг в тысячах), пропускает через сигмоиду и возвращает кортеж `(вероятность_округлённая_до_3_знаков, решение)`. Решение — `"одобрить"`, если вероятность не меньше `0.5`, иначе `"отказать"`.
--- starter
import math

def credit_decision(income, debt, age):
    return (0, "отказать")
--- tests
assert credit_decision(100, 10, 30) == (0.961, "одобрить"), "credit_decision(100, 10, 30) → (0.961, 'одобрить')"
assert credit_decision(30, 40, 20) == (0.047, "отказать"), "Большой долг, низкий доход → отказ"
p, d = credit_decision(75, 0, 0)
assert (p, d) == (0.5, "одобрить"), "z = 0 даёт вероятность 0.5, а 0.5 одобряется"
p, d = credit_decision(200, 0, 40)
assert p > 0.99 and d == "одобрить", "Высокий доход → почти точно одобрить"
p, d = credit_decision(0, 100, 50)
assert d == "отказать" and p < 0.05, "Огромный долг → отказ"
--- solution
import math

def credit_decision(income, debt, age):
    z = 0.04 * income - 0.08 * debt + 0.1 * age - 3
    p = round(1 / (1 + math.exp(-z)), 3)
    return p, "одобрить" if p >= 0.5 else "отказать"
--- hint
Посчитай `z`, затем `1 / (1 + math.exp(-z))`, округли `round(..., 3)`. Сравнивай с 0.5 уже по вероятности.
```
