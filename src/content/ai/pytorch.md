---
title: "PyTorch: обзор"
xp: 35
minutes: 22
---

Свою нейросеть на NumPy ты написал, и теперь понятно, сколько в ней рутины: вручную выводить градиенты, помнить про формы матриц, не перепутать знаки. **PyTorch** забирает эту рутину на себя. Это библиотека, в которой есть:

- **тензоры** — многомерные массивы вроде NumPy, но с поддержкой GPU;
- **autograd** — автоматический подсчёт градиентов;
- **`torch.nn`** — готовые слои и контейнеры для моделей;
- **оптимизаторы** (`torch.optim`) — SGD, Adam и другие.

```warn
PyTorch в браузере не запускается: библиотека тяжёлая и нужна ей нативная часть. Поэтому блоки с `torch` в этом уроке только для чтения (без кнопки запуска). Зато идеи мы смоделируем на чистом Python, и их можно запускать и менять.
```

## Тензоры

Тензор — это NumPy-массив с суперсилами. Создаётся и работает почти так же:

```python static
import torch

a = torch.tensor([[1.0, 2.0], [3.0, 4.0]])
b = torch.ones(2, 2)
zeros = torch.zeros(3)
rand = torch.randn(2, 3)        # нормальное распределение

print(a.shape)                  # torch.Size([2, 2])
print(a + b)                    # поэлементное сложение
print(a @ b)                    # матричное умножение
print(a.mean(), a.sum(dim=0))   # сводные функции
```

Тензор из NumPy и обратно получается одной командой: `torch.from_numpy(arr)` и `t.numpy()`. А если есть видеокарта, `t.to("cuda")` перенесёт данные туда. Код остальной программы при этом не меняется.

Идея тензора проста: контейнер чисел и поэлементные операции над ним. Вот его модель на списках:

```python
class MiniTensor:
    def __init__(self, data):
        self.data = list(data)

    def __add__(self, other):
        return MiniTensor(a + b for a, b in zip(self.data, other.data))

    def __mul__(self, other):
        return MiniTensor(a * b for a, b in zip(self.data, other.data))

    def sum(self):
        return sum(self.data)

    def __repr__(self):
        return f"MiniTensor({self.data})"

a = MiniTensor([1, 2, 3])
b = MiniTensor([10, 20, 30])
print(a + b)
print(a * b)
print((a * b).sum())
```

## Autograd: градиенты бесплатно

В прошлом уроке мы выводили производные вручную. PyTorch делает иначе: пока ты считаешь значения, он молча записывает граф операций. После этого вызов `.backward()` проходит граф в обратном порядке и заполняет поле `.grad` у каждого тензора, где указано `requires_grad=True`.

```python static
import torch

w = torch.tensor(3.0, requires_grad=True)
x = torch.tensor(2.0)

loss = (w * x - 10) ** 2   # (3*2 - 10)**2 = 16
loss.backward()

print(w.grad)               # tensor(-16.) — это 2*(w*x - 10)*x
```

Если интересно, как это устроено внутри, смотри: вот мини-версия на чистом Python. Каждое значение помнит, из чего оно получено, и умеет передать градиент назад.

```python
class Value:
    def __init__(self, data, children=()):
        self.data = data
        self.grad = 0.0
        self._children = children
        self._backward = lambda: None

    def __add__(self, other):
        out = Value(self.data + other.data, (self, other))
        def _backward():
            self.grad += out.grad
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        out = Value(self.data * other.data, (self, other))
        def _backward():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def backward(self):
        order, seen = [], set()
        def visit(v):
            if id(v) not in seen:
                seen.add(id(v))
                for c in v._children:
                    visit(c)
                order.append(v)
        visit(self)
        self.grad = 1.0
        for v in reversed(order):
            v._backward()

w = Value(3.0)
x = Value(2.0)
minus_ten = Value(-10.0)
diff = w * x + minus_ten
loss = diff * diff

loss.backward()
print("loss =", loss.data)
print("dloss/dw =", w.grad)
```

Получилось то же `-16`, что и у PyTorch. Градиенты считает не магия, а цепное правило, которое применяется к записанному графу. Обрати внимание на `+=` в `_backward`: если значение используется в нескольких местах, градиенты складываются.

```info
Градиенты в PyTorch **накапливаются**: повторный `backward()` прибавляет новые значения к старым. Поэтому в цикле обучения перед каждым шагом градиенты обнуляют.
```

```predict
w = 1.0
grad = 0.0
for _ in range(3):
    grad += 2 * w      # backward() прибавляет к .grad
    w -= 0.1 * grad    # zero_grad() забыли
print(round(w, 3), grad)
--- explain
Без обнуления градиент копится: `2.0`, затем `2.0 + 1.6 = 3.6`, затем `3.6 + 0.88 = 4.48`. Шаги получаются слишком большими, и `w` проскакивает ноль, уходя в `-0.008`. Поэтому `zero_grad()` нужно вызывать на каждой итерации.
```

## nn.Module: модель как класс

Модель в PyTorch — это класс, наследующий `nn.Module`. В `__init__` создаются слои, в `forward` описан прямой проход. Параметры слоёв находятся автоматически: `model.parameters()` вернёт их все.

```python static
import torch
from torch import nn

class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.hidden = nn.Linear(2, 8)   # 2 входа → 8 нейронов
        self.out = nn.Linear(8, 1)

    def forward(self, x):
        x = torch.relu(self.hidden(x))
        return torch.sigmoid(self.out(x))

model = Net()
print(model)
print(sum(p.numel() for p in model.parameters()))   # число весов: 2*8+8 + 8*1+1 = 33
```

```predict
sizes = [2, 8, 1]
total = 0
for n_in, n_out in zip(sizes, sizes[1:]):
    total += n_in * n_out + n_out
print(total)
--- explain
У слоя `nn.Linear(n_in, n_out)` матрица весов `n_in * n_out` и ещё `n_out` смещений. Для `2 → 8` это `16 + 8 = 24`, для `8 → 1` это `8 + 1 = 9`, всего `33`, как в примере выше.
```

Для простых цепочек слоёв есть сокращение:

```python static
model = nn.Sequential(
    nn.Linear(2, 8),
    nn.ReLU(),
    nn.Linear(8, 1),
    nn.Sigmoid(),
)
```

Сравни с прошлым уроком: там мы руками хранили `W1, b1, W2, b2` и таскали их по функциям. Здесь `nn.Linear` — это та же пара `W` и `b`, только упакованная в объект.

## Цикл обучения

Скелет обучения в PyTorch всегда один и тот же, из пяти шагов: предсказать, посчитать loss, обнулить градиенты, пройти назад, сделать шаг.

```python static
import torch
from torch import nn

X = torch.tensor([[0., 0.], [0., 1.], [1., 0.], [1., 1.]])
y = torch.tensor([[0.], [1.], [1.], [0.]])

model = nn.Sequential(nn.Linear(2, 8), nn.ReLU(), nn.Linear(8, 1), nn.Sigmoid())
loss_fn = nn.BCELoss()
optimizer = torch.optim.Adam(model.parameters(), lr=0.05)

for epoch in range(500):
    pred = model(X)               # 1. прямой проход
    loss = loss_fn(pred, y)       # 2. функция потерь
    optimizer.zero_grad()         # 3. обнулить старые градиенты
    loss.backward()               # 4. обратный проход
    optimizer.step()              # 5. обновить веса

    if epoch % 100 == 0:
        print(epoch, loss.item())
```

```flow
Данные | батч `X` и правильные ответы `y`
Прямой проход | `pred = model(X)`
Потеря | `loss = loss_fn(pred, y)`
Обнуление | `optimizer.zero_grad()` стирает градиенты прошлого шага
Обратный проход | `loss.backward()` заполняет `.grad` у всех параметров
Шаг | `optimizer.step()` двигает веса, и цикл идёт заново
```

Те же пять шагов на чистом Python. Подгоним прямую `y = w*x + b`; оптимизатор `SGD` здесь устроен так же, как в PyTorch, а производные для простоты посчитаем вручную.

```python
class Param:
    def __init__(self, data):
        self.data = data
        self.grad = 0.0

class SGD:
    def __init__(self, params, lr):
        self.params = params
        self.lr = lr

    def zero_grad(self):
        for p in self.params:
            p.grad = 0.0

    def step(self):
        for p in self.params:
            p.data -= self.lr * p.grad

xs = [1, 2, 3, 4]
ys = [3, 5, 7, 9]
w, b = Param(0.0), Param(0.0)
opt = SGD([w, b], lr=0.02)

for epoch in range(1000):
    # 1. прямой проход и 2. loss
    preds = [w.data * x + b.data for x in xs]
    loss = sum((p - y) ** 2 for p, y in zip(preds, ys))
    # 3. обнулить градиенты
    opt.zero_grad()
    # 4. обратный проход (производные вручную)
    for p, y, x in zip(preds, ys, xs):
        w.grad += 2 * (p - y) * x
        b.grad += 2 * (p - y)
    # 5. шаг
    opt.step()
    if epoch % 250 == 0:
        print(epoch, round(loss, 4))

print("w =", round(w.data, 3), "b =", round(b.data, 3))
```

```tip
Для оценки на проверочных данных модель переводят в режим `model.eval()` и отключают градиенты через `with torch.no_grad():`. Так память не тратится на граф, который не понадобится.
```

```quiz
? Что произойдёт, если не вызывать `optimizer.zero_grad()` в цикле обучения?
- Ничего: градиенты сами обнуляются при каждом `backward()`
+ Градиенты будут накапливаться от шага к шагу и искажать обновления
- Модель не сможет вычислять loss
> В PyTorch `backward()` прибавляет к существующему `.grad`, а не перезаписывает его. Обнуление нужно делать самому.
```

```quiz
? Что нужно указать, чтобы PyTorch считал градиент по тензору?
- `grad=True`
+ `requires_grad=True`
- `autograd=True`
> Тензоры с `requires_grad=True` участвуют в графе вычислений, и для них после `backward()` заполняется `.grad`. Параметры слоёв `nn` включают этот флаг сами.
```

```quiz
? Для чего нужен метод `forward` в классе, наследующем `nn.Module`?
- Он обновляет веса модели
+ Он описывает, как вход превращается в выход (прямой проход)
- Он считает градиенты
> `forward` — только прямой проход. Градиенты строит autograd, а веса обновляет оптимизатор.
```

```exercise
# Оптимизатор SGD
Напиши класс `SGD`: конструктор принимает список параметров `params` (у каждого есть поля `data` и `grad`) и скорость `lr`. Метод `step()` делает `p.data -= lr * p.grad` для всех параметров, а `zero_grad()` обнуляет `grad` у всех.
--- starter
class SGD:
    def __init__(self, params, lr):
        self.params = params
        self.lr = lr

    def step(self):
        pass

    def zero_grad(self):
        pass
--- tests
class P:
    def __init__(self, data, grad=0.0):
        self.data = data
        self.grad = grad

a, b = P(1.0, 2.0), P(-3.0, 0.5)
opt = SGD([a, b], lr=0.1)
opt.step()
assert abs(a.data - 0.8) < 1e-9, "a: 1.0 - 0.1*2.0 = 0.8"
assert abs(b.data - (-3.05)) < 1e-9, "b: -3.0 - 0.1*0.5 = -3.05"
assert a.grad == 2.0, "step() не должен менять градиенты"
opt.zero_grad()
assert a.grad == 0 and b.grad == 0, "zero_grad() обнуляет все градиенты"
opt.step()
assert abs(a.data - 0.8) < 1e-9, "С нулевыми градиентами шаг ничего не меняет"
p = P(5.0, 1.0)
SGD([p], lr=2).step()
assert p.data == 3.0, "5 - 2*1 = 3"
SGD([], lr=1).step()
--- solution
class SGD:
    def __init__(self, params, lr):
        self.params = params
        self.lr = lr

    def step(self):
        for p in self.params:
            p.data -= self.lr * p.grad

    def zero_grad(self):
        for p in self.params:
            p.grad = 0.0
--- hint
В обоих методах пройди циклом по `self.params`. В `step` вычти `self.lr * p.grad` из `p.data`.
```

```exercise bug
# Забытый zero_grad
Функция `fit(xs, ys, lr, epochs)` обучает прямую `y = w*x + b` градиентным спуском по сумме квадратов ошибок. Градиенты `dw` и `db` считаются по всем точкам за эпоху. Для данных `y = 2x + 1` она должна сходиться к `w≈2`, `b≈1`, но обучение идёт неправильно. Найди ошибку.
--- starter
def fit(xs, ys, lr, epochs):
    w = b = 0.0
    dw = db = 0.0
    for _ in range(epochs):
        for x, y in zip(xs, ys):
            err = w * x + b - y
            dw += 2 * err * x
            db += 2 * err
        w -= lr * dw
        b -= lr * db
    return w, b
--- tests
def reference(xs, ys, lr, epochs):
    w = b = 0.0
    for _ in range(epochs):
        dw = db = 0.0
        for x, y in zip(xs, ys):
            err = w * x + b - y
            dw += 2 * err * x
            db += 2 * err
        w -= lr * dw
        b -= lr * db
    return w, b

for xs, ys, lr, ep in [
    ([1, 2, 3, 4], [3, 5, 7, 9], 0.02, 3),
    ([0, 1, 2], [4, 1, -2], 0.05, 2),
    ([1, 2, 3], [2, 2, 2], 0.03, 4),
]:
    w, b = fit(xs, ys, lr, ep)
    rw, rb = reference(xs, ys, lr, ep)
    assert abs(w - rw) < 1e-9 and abs(b - rb) < 1e-9, f"После {ep} эпох ожидали ({round(rw, 4)}, {round(rb, 4)}), получили ({round(w, 4)}, {round(b, 4)})"
w, b = fit([1, 2, 3, 4], [3, 5, 7, 9], 0.02, 1000)
assert abs(w - 2) < 0.01 and abs(b - 1) < 0.05, "Для y = 2x + 1 получаем w≈2, b≈1"
assert fit([1, 2], [3, 5], 0.1, 0) == (0.0, 0.0), "Ноль эпох — параметры нулевые"
--- solution
def fit(xs, ys, lr, epochs):
    w = b = 0.0
    for _ in range(epochs):
        dw = db = 0.0
        for x, y in zip(xs, ys):
            err = w * x + b - y
            dw += 2 * err * x
            db += 2 * err
        w -= lr * dw
        b -= lr * db
    return w, b
--- hint
Где в цикле обнуляются `dw` и `db`? Градиенты каждой эпохи должны считаться заново, а не копиться поверх старых.
```

```exercise
# Свой nn.Module
В PyTorch `model.parameters()` сам находит все веса, даже во вложенных слоях. Допиши метод `parameters()` в классе `Module`: он возвращает список всех объектов `Param`, найденных в атрибутах объекта (`self.__dict__.values()`), в том числе внутри вложенных `Module` и внутри списков и кортежей (рекурсивно). Метод `zero_grad()` обнуляет `grad` у всех параметров.
--- starter
class Param:
    def __init__(self, data):
        self.data = data
        self.grad = 0.0

class Module:
    def parameters(self):
        return []

    def zero_grad(self):
        for p in self.parameters():
            p.grad = 0.0
--- tests
class Linear(Module):
    def __init__(self, w, b):
        self.w = Param(w)
        self.b = Param(b)

class Net(Module):
    def __init__(self):
        self.l1 = Linear(1.0, 0.0)
        self.layers = [Linear(2.0, 1.0), Linear(3.0, 2.0)]
        self.scale = Param(10.0)
        self.name = "net"

l = Linear(1.0, 2.0)
assert len(l.parameters()) == 2, "У Linear два параметра: w и b"
net = Net()
params = net.parameters()
assert len(params) == 7, "Net: 2 + 2*2 + 1 = 7 параметров"
assert all(isinstance(p, Param) for p in params), "В списке только объекты Param"
assert sorted(p.data for p in params) == [0.0, 1.0, 1.0, 2.0, 2.0, 3.0, 10.0], "Найдены все параметры, включая вложенные"
for p in params:
    p.grad = 5.0
net.zero_grad()
assert all(p.grad == 0 for p in params), "zero_grad() обнуляет градиенты вложенных слоёв"
class Deep(Module):
    def __init__(self):
        self.groups = [[Linear(1, 1)], (Linear(2, 2),)]
assert len(Deep().parameters()) == 4, "Списки внутри списков тоже обходятся"
assert Module().parameters() == [], "Пустой модуль — пустой список"
--- solution
class Param:
    def __init__(self, data):
        self.data = data
        self.grad = 0.0

class Module:
    def parameters(self):
        found = []
        def collect(obj):
            if isinstance(obj, Param):
                found.append(obj)
            elif isinstance(obj, Module):
                found.extend(obj.parameters())
            elif isinstance(obj, (list, tuple)):
                for item in obj:
                    collect(item)
        for value in self.__dict__.values():
            collect(value)
        return found

    def zero_grad(self):
        for p in self.parameters():
            p.grad = 0.0
--- hint
Напиши вспомогательную функцию `collect(obj)`: для `Param` добавляет его в результат, для `Module` вызывает его `parameters()`, для списка или кортежа обходит элементы рекурсивно.
```

```exercise
# Мини-autograd
Допиши класс `Value`: методы `__add__` и `__mul__` создают новое значение и запоминают, как передать градиент назад (поле `_backward`), а `backward()` обходит граф в обратном порядке. Градиенты должны накапливаться через `+=`, чтобы работали выражения, где одно значение используется несколько раз, например `x * x`.
--- starter
class Value:
    def __init__(self, data, children=()):
        self.data = data
        self.grad = 0.0
        self._children = children
        self._backward = lambda: None

    def __add__(self, other):
        return Value(0)

    def __mul__(self, other):
        return Value(0)

    def backward(self):
        pass
--- tests
x = Value(3.0)
y = x * x
y.backward()
assert y.data == 9.0 and x.grad == 6.0, "d(x*x)/dx = 2x = 6: градиенты от обоих множителей складываются"

a, b, c = Value(2.0), Value(-3.0), Value(10.0)
d = a * b + c
d.backward()
assert d.data == 4.0, "2*(-3) + 10 = 4"
assert (a.grad, b.grad, c.grad) == (-3.0, 2.0, 1.0), "Градиенты (-3, 2, 1)"

x = Value(5.0)
z = x + x
z.backward()
assert x.grad == 2.0, "d(x + x)/dx = 2"

w, xin, t = Value(3.0), Value(2.0), Value(-10.0)
diff = w * xin + t
loss = diff * diff
loss.backward()
assert loss.data == 16.0 and w.grad == -16.0 and xin.grad == -24.0, "loss=(w*x-10)**2 → dw=-16, dx=-24"

p, q = Value(1.5), Value(4.0)
r = (p * q + p) * q
r.backward()
assert abs(p.grad - (q.data * q.data + q.data)) < 1e-9, "d/dp (p*q*q + p*q) = q*q + q"
assert abs(q.grad - (2 * p.data * q.data + p.data)) < 1e-9, "d/dq (p*q*q + p*q) = 2pq + p"
--- solution
class Value:
    def __init__(self, data, children=()):
        self.data = data
        self.grad = 0.0
        self._children = children
        self._backward = lambda: None

    def __add__(self, other):
        out = Value(self.data + other.data, (self, other))
        def _backward():
            self.grad += out.grad
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        out = Value(self.data * other.data, (self, other))
        def _backward():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def backward(self):
        order, seen = [], set()
        def visit(v):
            if id(v) not in seen:
                seen.add(id(v))
                for c in v._children:
                    visit(c)
                order.append(v)
        visit(self)
        self.grad = 1.0
        for v in reversed(order):
            v._backward()
--- hint
Для сложения оба слагаемых получают `out.grad`. Для умножения каждый множитель получает `значение_другого * out.grad`. В `backward` собери вершины в топологическом порядке (сначала дети, потом сам узел), поставь `self.grad = 1` и вызови `_backward` в обратном порядке.
```

```exercise
# Цикл обучения на Value
Напиши функцию `fit(xs, ys, lr, epochs)`, которая обучает `y = w*x + b` в стиле PyTorch на готовом классе `Value` (он уже в заготовке): параметры `w` и `b` — объекты `Value(0.0)`. В каждой эпохе: собери loss как сумму квадратов ошибок `(w*x + b - y)**2` по всем точкам (используй только `+` и `*`, ошибку получай прибавлением `Value(-y)`), обнули градиенты `w` и `b`, вызови `loss.backward()` и сделай шаг `data -= lr * grad`. Верни кортеж `(w.data, b.data)`.
--- starter
class Value:
    def __init__(self, data, children=()):
        self.data = data
        self.grad = 0.0
        self._children = children
        self._backward = lambda: None

    def __add__(self, other):
        out = Value(self.data + other.data, (self, other))
        def _backward():
            self.grad += out.grad
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        out = Value(self.data * other.data, (self, other))
        def _backward():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def backward(self):
        order, seen = [], set()
        def visit(v):
            if id(v) not in seen:
                seen.add(id(v))
                for c in v._children:
                    visit(c)
                order.append(v)
        visit(self)
        self.grad = 1.0
        for v in reversed(order):
            v._backward()

def fit(xs, ys, lr, epochs):
    return (0.0, 0.0)
--- tests
def reference(xs, ys, lr, epochs):
    w = b = 0.0
    for _ in range(epochs):
        dw = sum(2 * (w * x + b - y) * x for x, y in zip(xs, ys))
        db = sum(2 * (w * x + b - y) for x, y in zip(xs, ys))
        w -= lr * dw
        b -= lr * db
    return w, b

for xs, ys, lr, ep in [
    ([1, 2, 3, 4], [3, 5, 7, 9], 0.02, 1000),
    ([0, 1, 2], [4, 1, -2], 0.05, 800),
    ([1, 2, 3], [2, 2, 2], 0.03, 500),
    ([-1, 0, 1, 2], [0, 1, 2, 3], 0.05, 5),
]:
    w, b = fit(xs, ys, lr, ep)
    rw, rb = reference(xs, ys, lr, ep)
    assert abs(w - rw) < 1e-6 and abs(b - rb) < 1e-6, f"Результат должен совпасть с ручным градиентным спуском (ys={ys}): ожидали {round(rw, 4)}, {round(rb, 4)}, получили {round(w, 4)}, {round(b, 4)}. Не забудь обнулять градиенты в каждой эпохе"
w, b = fit([1, 2, 3, 4], [3, 5, 7, 9], 0.02, 2000)
assert abs(w - 2) < 0.01 and abs(b - 1) < 0.05, "Для y = 2x + 1 получаем w≈2, b≈1"
assert fit([1, 2], [3, 5], 0.1, 0) == (0.0, 0.0), "Ноль эпох — параметры нулевые"
--- solution
class Value:
    def __init__(self, data, children=()):
        self.data = data
        self.grad = 0.0
        self._children = children
        self._backward = lambda: None

    def __add__(self, other):
        out = Value(self.data + other.data, (self, other))
        def _backward():
            self.grad += out.grad
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        out = Value(self.data * other.data, (self, other))
        def _backward():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def backward(self):
        order, seen = [], set()
        def visit(v):
            if id(v) not in seen:
                seen.add(id(v))
                for c in v._children:
                    visit(c)
                order.append(v)
        visit(self)
        self.grad = 1.0
        for v in reversed(order):
            v._backward()

def fit(xs, ys, lr, epochs):
    w, b = Value(0.0), Value(0.0)
    for _ in range(epochs):
        loss = Value(0.0)
        for x, y in zip(xs, ys):
            err = w * Value(x) + b + Value(-y)
            loss = loss + err * err
        w.grad = 0.0
        b.grad = 0.0
        loss.backward()
        w.data -= lr * w.grad
        b.data -= lr * b.grad
    return w.data, b.data
--- hint
В цикле по эпохам: построй `loss` как `Value(0.0)` плюс `err * err` по всем точкам, где `err = w * Value(x) + b + Value(-y)`. Затем `w.grad = 0.0`, `b.grad = 0.0`, `loss.backward()`, и обнови `w.data`, `b.data`.
```
