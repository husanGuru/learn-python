---
title: "Нейросеть с нуля на NumPy"
xp: 40
minutes: 25
---

Один нейрон умеет мало: он проводит одну прямую границу. Сложить много нейронов в **слои** и обучить их градиентным спуском — вот и вся нейросеть. В этом уроке мы построим её сами, без фреймворков, чтобы увидеть, что внутри нет магии.

## Слой — это матрица

Слой из нескольких нейронов получает одни и те же входы, но у каждого нейрона свои веса. Если сложить веса в матрицу, то весь слой считается одним умножением: `выходы = активация(входы @ W + b)`.

```python
import numpy as np

x = np.array([[1.0, 2.0]])            # один пример, два признака
W = np.array([[0.5, -1.0, 0.0],
              [0.25, 0.5, 1.0]])      # 2 входа → 3 нейрона
b = np.array([[0.0, 0.5, -1.0]])

z = x @ W + b
print(z)
print(np.maximum(0, z))               # ReLU
```

Форма матрицы весов — `(входов, нейронов)`. Здесь на выходе три числа, потому что в слое три нейрона. Строки `x` — это примеры, поэтому за один раз можно прогнать хоть тысячу объектов.

```predict
x = [1, 2]
W = [[1, 0, 2],
     [0, 1, -1]]   # строки: входы, столбцы: нейроны

z = [sum(x[i] * W[i][j] for i in range(2)) for j in range(3)]
print(z, len(z))
--- explain
Форма `W` — `(входов, нейронов)`, то есть `(2, 3)`. Нейрон номер `j` берёт `j`-й столбец: `1*1 + 2*0 = 1`, `1*0 + 2*1 = 2`, `1*2 + 2*(-1) = 0`. Выходов столько же, сколько нейронов: три.
```

## Прямой проход

Сеть — это цепочка слоёв: выход одного слоя становится входом следующего. Движение от входов к предсказанию называют **прямым проходом** (forward pass).

```python
import numpy as np

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

rng = np.random.default_rng(0)
W1 = rng.normal(size=(2, 4))
b1 = np.zeros((1, 4))
W2 = rng.normal(size=(4, 1))
b2 = np.zeros((1, 1))

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
hidden = sigmoid(X @ W1 + b1)
out = sigmoid(hidden @ W2 + b2)
print(hidden.shape, out.shape)
print(out.round(3).ravel())
```

Пока веса случайные, предсказания тоже случайные. Скрытый слой (hidden) — это то, чего нет ни во входах, ни в ответе: сеть сама придумывает промежуточные признаки.

## Почему XOR — классический тест

XOR даёт 1, когда входы **разные**. Нарисуй точки на плоскости: `(0,0)` и `(1,1)` — один класс, `(0,1)` и `(1,0)` — другой. Одной прямой их не разделить, поэтому одиночный нейрон с XOR не справится. А два слоя справятся: скрытые нейроны вычисляют «OR» и «NAND», а выходной берёт их AND.

```python
def step(z):
    return 1 if z > 0 else 0

def xor(a, b):
    h_or = step(a + b - 0.5)
    h_nand = step(-a - b + 1.5)
    return step(h_or + h_nand - 1.5)

for a in (0, 1):
    for b in (0, 1):
        print(a, b, "→", xor(a, b))
```

Здесь веса подобраны вручную. Теперь заставим сеть найти их самостоятельно.

## Обратное распространение

Чтобы обучить сеть, нужен градиент loss по каждому весу. Его считают по **цепному правилу**: если `loss` зависит от `out`, `out` от `z`, а `z` от `w`, то

`dloss/dw = dloss/dout * dout/dz * dz/dw`.

Алгоритм **обратного распространения ошибки** (backpropagation) делает это слой за слоем, начиная с конца: сначала градиент на выходе, потом его «возвращают» назад через каждый слой. На примере одного нейрона с ReLU:

```python
# Нейрон: z = w*x + b, out = relu(z), loss = (out - target)**2
w, b, x, target = 0.5, 0.1, 2.0, 3.0

z = w * x + b
out = max(0, z)
loss = (out - target) ** 2

d_out = 2 * (out - target)        # dloss/dout
d_z = d_out * (1 if z > 0 else 0)  # dout/dz — производная ReLU
d_w = d_z * x                      # dz/dw
d_b = d_z * 1                      # dz/db
print(round(loss, 4), round(d_w, 4), round(d_b, 4))
```

Каждый шаг назад — умножение на локальную производную. Именно на этом принципе работают все современные фреймворки.

```predict
w, b, x, target = -1, 0, 2, 3

z = w * x + b
out = max(0, z)
loss = (out - target) ** 2

d_out = 2 * (out - target)
d_z = d_out * (1 if z > 0 else 0)
print(loss, d_z * x)
--- explain
`z = -2`, ReLU даёт `0`, поэтому `loss = (0 - 3)**2 = 9`. Но производная ReLU при отрицательном `z` равна нулю: она обнуляет весь градиент, и `d_w = 0`. Такой «мёртвый» нейрон не обучается, пока не изменятся входы или смещение.
```

```info
Для сигмоиды удобно, что её производная выражается через неё саму: `s'(z) = s(z) * (1 - s(z))`. Поэтому при обратном проходе достаточно помнить результаты прямого.
```

## Один шаг обучения

```flow
Прямой проход | входы идут через слои к предсказанию, промежуточные `h` запоминаем
Потеря | сравниваем предсказание с правильным ответом, получаем число loss
Обратный проход | цепное правило от выхода к входу даёт `dW` и `db` каждого слоя
Шаг | `W -= lr * dW`, `b -= lr * db`
Повтор | так много эпох, пока loss не перестанет падать
```

## Обучаем сеть на XOR

Соберём всё вместе. Прямой проход, потом обратный, потом шаг спуска. Формулы в матричном виде повторяют то, что мы делали для одного нейрона.

```python
import numpy as np

np.random.seed(1)
X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
y = np.array([[0], [1], [1], [0]])

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

W1 = np.random.randn(2, 4)
b1 = np.zeros((1, 4))
W2 = np.random.randn(4, 1)
b2 = np.zeros((1, 1))
lr = 1.0

for epoch in range(5000):
    # прямой проход
    h = sigmoid(X @ W1 + b1)
    out = sigmoid(h @ W2 + b2)

    # обратный проход
    d_out = (out - y) * out * (1 - out)
    dW2 = h.T @ d_out
    db2 = d_out.sum(axis=0, keepdims=True)
    d_h = (d_out @ W2.T) * h * (1 - h)
    dW1 = X.T @ d_h
    db1 = d_h.sum(axis=0, keepdims=True)

    # шаг градиентного спуска
    W2 -= lr * dW2
    b2 -= lr * db2
    W1 -= lr * dW1
    b1 -= lr * db1

    if epoch % 1000 == 0:
        print(epoch, round(float(((out - y) ** 2).mean()), 4))

print(out.round(3).ravel())
print((out > 0.5).astype(int).ravel())
```

Loss падает, а в конце сеть уверенно выдаёт `0, 1, 1, 0`. Мы не задавали ни одного веса вручную: всё нашёл спуск.

```tip
Если сеть «залипла» и loss не падает, проверь инициализацию: нулевые веса дают всем нейронам одинаковые градиенты, и они остаются копиями друг друга. Веса нужно инициализировать случайно, а смещения можно нулями.
```

```warn
Ошибки в обратном проходе молчаливы: код работает, но сеть не учится. Проверенный приём — сравнить аналитический градиент с численным (как в прошлом уроке) на маленьком примере.
```

```quiz
? Что делает обратное распространение ошибки?
- Запускает сеть задом наперёд, чтобы получить входы по выходам
+ Считает градиент loss по всем весам с помощью цепного правила, двигаясь от выхода к входу
- Подбирает количество слоёв сети
> Это эффективный способ получить все производные за один обратный проход. Сам шаг обновления весов делает градиентный спуск.
```

```quiz
? Почему одним нейроном нельзя решить XOR?
- Нейрону не хватает весов
- XOR слишком большая задача для сигмоиды
+ Классы XOR нельзя разделить одной прямой
> Нейрон строит линейную границу. Скрытый слой с нелинейностью позволяет собрать из нескольких прямых более сложную область.
```

```quiz
? У слоя 3 входа и 5 нейронов. Какова форма матрицы весов `W` в записи `x @ W + b`?
- `(5, 3)`
+ `(3, 5)`
- `(5,)`
> Число строк равно числу входов, число столбцов — числу нейронов. Тогда `x` формы `(n, 3)` превращается в `(n, 5)`.
```

```exercise
# Прямой проход слоя
Напиши функцию `layer_forward(inputs, weights, biases, activation)`. `weights` — список строк, по одной на каждый нейрон слоя (то есть `weights[i]` — веса i-го нейрона). Верни список выходов всех нейронов после активации.
--- starter
def layer_forward(inputs, weights, biases, activation):
    return []
--- tests
ident = lambda z: z
assert layer_forward([1, 2], [[1, 0], [0, 1]], [0, 0], ident) == [1, 2], "Единичная матрица возвращает входы"
assert layer_forward([1, 2], [[3, 4]], [1], ident) == [12], "3*1 + 4*2 + 1 = 12"
assert layer_forward([2, -1, 0.5], [[1, 1, 1], [2, 0, -2]], [0, 1], ident) == [1.5, 4.0], "Два нейрона по три входа"
relu = lambda z: max(0, z)
assert layer_forward([1, 1], [[-5, 1], [1, 1]], [0, 0], relu) == [0, 2], "Активация применяется к каждому выходу"
assert layer_forward([], [[], []], [3, 4], ident) == [3, 4], "Без входов остаются смещения"
--- solution
def layer_forward(inputs, weights, biases, activation):
    outputs = []
    for row, b in zip(weights, biases):
        z = b + sum(x * w for x, w in zip(inputs, row))
        outputs.append(activation(z))
    return outputs
--- hint
Для каждой пары `(row, b)` из `zip(weights, biases)` посчитай `z = b + сумма x*w` и добавь `activation(z)` в результат.
```

```exercise bug
# Слой с путаницей индексов
Функция `dense(x, W, b)` считает слой с ReLU: `W[i][j]` — вес от входа `i` к нейрону `j` (форма `(входов, нейронов)`), `b[j]` — смещение нейрона `j`. Для каждого нейрона нужно `max(0, сумма(x[i] * W[i][j]) + b[j])`. Сейчас функция падает или считает не то. Найди ошибки.
--- starter
def dense(x, W, b):
    out = []
    for j in range(len(b)):
        z = sum(x[i] * W[j][i] for i in range(len(x)))
        out.append(max(0, z) + b[j])
    return out
--- tests
W = [[1, 0, 2], [0, 1, -1]]
assert dense([1, 2], W, [0, 0, 0]) == [1, 2, 0], "Три нейрона по двум входам: [1, 2, 0]"
assert dense([1, 2], W, [0, 0.5, -1]) == [1, 2.5, 0], "Смещение прибавляется ДО ReLU: [1, 2.5, 0]"
assert dense([3, 4], [[0, 1], [0, 0]], [0, 0]) == [0, 3], "Вес W[0][1] ведёт от входа 0 к нейрону 1"
assert dense([1], [[2]], [-5]) == [0], "2 - 5 < 0, ReLU даёт 0"
assert dense([], [], [1, -1]) == [1, 0], "Без входов остаются смещения, ReLU режет отрицательное"
--- solution
def dense(x, W, b):
    out = []
    for j in range(len(b)):
        z = sum(x[i] * W[i][j] for i in range(len(x))) + b[j]
        out.append(max(0, z))
    return out
--- hint
Первый индекс `W` — номер входа, второй — номер нейрона. А ReLU должен получать уже готовую сумму вместе со смещением.
```

```exercise
# Сеть из слоёв
Напиши функцию `forward(network, inputs)`. `network` — список слоёв, каждый слой — кортеж `(weights, biases, activation)`. Выход предыдущего слоя подаётся на вход следующему; верни выход последнего слоя. Для пустой сети верни входы без изменений. Функцию `layer_forward` можно писать заново или использовать готовую (она уже есть).
--- starter
def layer_forward(inputs, weights, biases, activation):
    out = []
    for row, b in zip(weights, biases):
        z = b + sum(x * w for x, w in zip(inputs, row))
        out.append(activation(z))
    return out

def forward(network, inputs):
    return []
--- tests
step = lambda z: 1 if z > 0 else 0
xor_net = [
    ([[1, 1], [-1, -1]], [-0.5, 1.5], step),
    ([[1, 1]], [-1.5], step),
]
for a in (0, 1):
    for b in (0, 1):
        assert forward(xor_net, [a, b]) == [a ^ b], f"XOR({a}, {b}) должна быть {a ^ b}"
ident = lambda z: z
assert forward([], [1, 2, 3]) == [1, 2, 3], "Пустая сеть возвращает входы"
net = [([[2]], [1], ident), ([[3]], [0], ident), ([[0.5]], [-1], ident)]
assert forward(net, [1]) == [3.5], "((1*2+1)*3)*0.5-1 = 3.5"
assert forward(net, [0]) == [0.5 * 3 * 1 - 1], "Три слоя подряд"
--- solution
def layer_forward(inputs, weights, biases, activation):
    out = []
    for row, b in zip(weights, biases):
        z = b + sum(x * w for x, w in zip(inputs, row))
        out.append(activation(z))
    return out

def forward(network, inputs):
    values = inputs
    for weights, biases, activation in network:
        values = layer_forward(values, weights, biases, activation)
    return values
--- hint
Заведи переменную `values = inputs` и в цикле по слоям заменяй её на результат `layer_forward(values, ...)`.
```

```exercise
# Градиенты вручную
Мини-сеть: `h = relu(w1 * x)`, `y = w2 * h`, `loss = (y - t) ** 2`. Напиши функцию `grads(w1, w2, x, t)`, которая возвращает кортеж `(loss, dw1, dw2)` — loss и производные по обоим весам, посчитанные по цепному правилу. Производная ReLU равна 1 при положительном входе и 0 в остальных случаях.
--- starter
def grads(w1, w2, x, t):
    return (0, 0, 0)
--- tests
def numeric(w1, w2, x, t, h=1e-6):
    def loss(a, b):
        y = b * max(0, a * x)
        return (y - t) ** 2
    d1 = (loss(w1 + h, w2) - loss(w1 - h, w2)) / (2 * h)
    d2 = (loss(w1, w2 + h) - loss(w1, w2 - h)) / (2 * h)
    return d1, d2

cases = [(0.5, 2.0, 3.0, 4.0), (1.0, -1.0, 2.0, 1.0), (-1.0, 3.0, 2.0, 5.0), (0.3, 0.7, -1.5, 2.0), (2.0, 0.5, 1.0, 1.0)]
for w1, w2, x, t in cases:
    loss, dw1, dw2 = grads(w1, w2, x, t)
    n1, n2 = numeric(w1, w2, x, t)
    assert abs(dw1 - n1) < 1e-4, f"dw1 неверен при w1={w1}, w2={w2}, x={x}, t={t}"
    assert abs(dw2 - n2) < 1e-4, f"dw2 неверен при w1={w1}, w2={w2}, x={x}, t={t}"
    expected = (w2 * max(0, w1 * x) - t) ** 2
    assert abs(loss - expected) < 1e-9, "loss = (y - t)**2"
--- solution
def grads(w1, w2, x, t):
    z = w1 * x
    h = max(0, z)
    y = w2 * h
    loss = (y - t) ** 2
    d_y = 2 * (y - t)
    dw2 = d_y * h
    d_h = d_y * w2
    d_z = d_h * (1 if z > 0 else 0)
    dw1 = d_z * x
    return loss, dw1, dw2
--- hint
Иди назад: `d_y = 2*(y - t)`, `dw2 = d_y * h`, `d_h = d_y * w2`, затем умножь на производную ReLU и на `x` для `dw1`.
```

```exercise
# Учим нейрон правилу
Напиши функцию `train_neuron(data, lr, epochs)`. `data` — список пар `(входы, ответ)`, где ответ 0 или 1. Нейрон с сигмоидой стартует с нулевыми весами и смещением. Для каждого примера внутри эпохи: `p = sigmoid(z)`, `d = p - ответ`, затем `w[i] -= lr * d * x[i]` и `b -= lr * d` (так выглядит градиент для сигмоиды с log loss). Верни `(weights, bias)`.
--- starter
import math

def train_neuron(data, lr, epochs):
    return [0.0] * len(data[0][0]), 0.0
--- tests
import itertools

def predict(w, b, x):
    return 1 if b + sum(a * c for a, c in zip(x, w)) > 0 else 0

def check(data, name):
    w, b = train_neuron(data, 0.5, 2000)
    for x, y in data:
        assert predict(w, b, x) == y, f"{name}: на входе {x} нужно {y}"

pairs = list(itertools.product((0, 1), repeat=2))
check([(list(p), p[0] | p[1]) for p in pairs], "OR")
check([(list(p), p[0] & p[1]) for p in pairs], "AND")
check([(list(p), 1 - (p[0] & p[1])) for p in pairs], "NAND")
triples = list(itertools.product((0, 1), repeat=3))
check([(list(p), 1 if sum(p) >= 2 else 0) for p in triples], "большинство из трёх")
w0, b0 = train_neuron([([1, 1], 1)], 0.5, 0)
assert (w0, b0) == ([0.0, 0.0], 0.0), "Ноль эпох — параметры остаются нулевыми"
w1, b1 = train_neuron([([1, 0], 1)], 0.5, 1)
assert abs(w1[0] - 0.25) < 1e-9 and w1[1] == 0 and abs(b1 - 0.25) < 1e-9, "После одного шага при p=0.5: w=[0.25, 0], b=0.25"
--- solution
import math

def train_neuron(data, lr, epochs):
    n = len(data[0][0])
    w = [0.0] * n
    b = 0.0
    for _ in range(epochs):
        for x, y in data:
            z = b + sum(xi * wi for xi, wi in zip(x, w))
            p = 1 / (1 + math.exp(-z))
            d = p - y
            w = [wi - lr * d * xi for wi, xi in zip(w, x)]
            b -= lr * d
    return w, b
--- hint
Внутри цикла по эпохам пройди по всем примерам: посчитай `z`, `p`, `d = p - y` и обнови каждый вес и смещение так, как сказано в условии.
```
