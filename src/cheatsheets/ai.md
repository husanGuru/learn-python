---
title: "Шпаргалка: основы AI"
---

Повторение трека за 5–10 минут: от одного нейрона до агента с инструментами.

## Нейрон и активации

```python
import math

def neuron(inputs, weights, bias, activation):
    z = bias + sum(x * w for x, w in zip(inputs, weights))
    return activation(z)

sigmoid = lambda z: 1 / (1 + math.exp(-z))
relu = lambda z: max(0, z)

print(round(neuron([1, 2], [0.5, -0.25], 0.1, sigmoid), 3))
print(neuron([1, 2], [0.5, -1.0], 0.0, relu))
```

- Нейрон: взвешенная сумма плюс смещение, потом функция активации.
- `sigmoid` даёт значение от 0 до 1 (вероятность), `tanh` от -1 до 1, `ReLU` — `max(0, z)`.
- Без нелинейности любая глубокая сеть остаётся одной линейной функцией.
- `sigmoid(0) = 0.5`, а у ReLU отрицательный вход даёт нулевой градиент.

## Градиентный спуск

```python
def grad(w):
    return 2 * (w - 3)      # производная (w - 3)**2

w, lr = 10.0, 0.1
for _ in range(50):
    w -= lr * grad(w)
print(round(w, 4))
```

- Правило шага: `w = w - lr * grad`. Градиент указывает вверх, поэтому вычитаем.
- Слишком маленький `lr` ползёт, слишком большой перепрыгивает минимум и расходится.
- Эпоха — один полный проход по обучающим данным.
- Цикл обучения: прогноз, потеря, градиент, шаг, повтор.

## Нейросеть и обратное распространение

```python static
import numpy as np

X = np.array([[1.0, 2.0]])
W = np.random.randn(2, 3)       # (входов, нейронов)
b = np.zeros((1, 3))
out = np.maximum(0, X @ W + b)  # слой с ReLU
print(out.shape)                # (1, 3)
```

- Слой — это матрица: `выходы = активация(входы @ W + b)`, форма `W` равна `(входов, нейронов)`.
- Backprop применяет цепное правило от выхода к входу и перемножает локальные производные.
- Производная сигмоиды: `s * (1 - s)`; ReLU: 1 при `z > 0`, иначе 0.
- Нули в начальных весах делают все нейроны копиями друг друга, поэтому веса инициализируют случайно.

## PyTorch

```python static
import torch
from torch import nn

model = nn.Sequential(nn.Linear(2, 8), nn.ReLU(), nn.Linear(8, 1), nn.Sigmoid())
loss_fn = nn.BCELoss()
opt = torch.optim.Adam(model.parameters(), lr=0.05)

for epoch in range(500):
    loss = loss_fn(model(X), y)  # 1-2. прогноз и потеря
    opt.zero_grad()              # 3. обнулить градиенты
    loss.backward()              # 4. обратный проход
    opt.step()                   # 5. шаг
```

- Тензор — массив с поддержкой GPU и autograd (`requires_grad=True`).
- `backward()` прибавляет к `.grad`, поэтому перед каждым шагом нужен `zero_grad()`.
- Модель — класс `nn.Module`: слои в `__init__`, прямой проход в `forward`.
- Для оценки: `model.eval()` и `with torch.no_grad():`.

## Токенизация и мешок слов

```python
import re

def tokenize(text):
    return re.findall(r"\w+", text.lower())

tokens = tokenize("Я люблю кофе, я люблю чай")
vocab = {}
for t in tokens:
    vocab.setdefault(t, len(vocab))
print(vocab)
print([vocab[t] for t in tokens])
```

- Текст в модель идёт так: нормализация, токены, словарь `токен → номер`, вектор.
- Для слов вне словаря заводят токен `<unk>`; BPE решает это разбиением на подслова.
- Мешок слов считает вхождения и теряет порядок слов.
- `split()` оставляет знаки препинания внутри токенов, а `\w+` режет по ним.

## Эмбеддинги и косинус

```python
import math

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0

print(round(cosine([1, 0], [1, 1]), 3))
print(round(cosine([1, 2], [10, 20]), 3))
```

- Эмбеддинг — вектор, в котором близкие по смыслу объекты оказываются рядом.
- Косинус сравнивает направление и не зависит от длины: от `-1` до `1`.
- Поиск по смыслу: считаем сходство со всеми векторами, сортируем, берём top-k.
- Нулевой вектор нужно обрабатывать отдельно, иначе деление на ноль.

## Трансформеры и внимание

```python
import math

def softmax(xs):
    m = max(xs)                       # вычитаем максимум, чтобы exp не переполнился
    exps = [math.exp(x - m) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]

print([round(p, 3) for p in softmax([2.0, 1.0, 0.1])])
print([round(p, 3) for p in softmax([1000, 999])])
```

- Softmax превращает логиты в вероятности с суммой 1.
- Внимание: `softmax(Q·K / √d) · V` — веса по ключам и взвешенная сумма значений.
- Температура делит логиты: низкая делает выбор предсказуемым, высокая разнообразным.
- Генерация — цикл «вероятности следующего токена, выбор, дописать в контекст».

## LLM через API

```python static
import os
import anthropic

client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=300,
    system="Отвечай коротко.",
    messages=[{"role": "user", "content": "Что такое список в Python?"}],
)
print(response.content[0].text)
print(response.usage.input_tokens, response.usage.output_tokens)
```

- Модель не помнит прошлых запросов: каждый раз отправляй всю историю сообщений.
- `system` — отдельный параметр, роли сообщений: `user` и `assistant`.
- Платишь за входные и выходные токены отдельно, выходные дороже; `max_tokens` ограничивает ответ.
- Ключ API храни в переменной окружения, не в коде и не в git.
- Ответ в JSON разбирай с защитой: `try/except json.JSONDecodeError`.

## RAG: поиск плюс генерация

```python
def chunk(words, size, overlap):
    step = size - overlap
    out = []
    for start in range(0, len(words), step):
        out.append(" ".join(words[start:start + size]))
        if start + size >= len(words):
            break
    return out

print(chunk("a b c d e f g".split(), 4, 1))
```

- Конвейер: разбить на чанки, проиндексировать, найти top-k, собрать промпт, получить ответ с источниками.
- Перекрытие 10–20% не даёт мысли оборваться на границе чанка.
- В промпте: «отвечай только по контексту, иначе скажи, что не знаешь».
- Если поиск ничего не нашёл, модель не вызывают вовсе.
- RAG не отменяет галлюцинаций, поэтому показывай источники.

## Агенты и инструменты

```python
def run_agent(model, tools, task, max_steps=5):
    messages = [{"role": "user", "content": task}]
    for _ in range(max_steps):
        action = model(messages)
        if action["type"] == "final":
            return action["text"]
        result = tools[action["name"]](**action["args"])
        messages.append({"role": "tool", "content": str(result)})
    return "Лимит шагов исчерпан"

script = iter([{"type": "tool_call", "name": "double", "args": {"x": 21}},
               {"type": "final", "text": "42"}])
print(run_agent(lambda m: next(script), {"double": lambda x: x * 2}, "удвой 21"))
```

- Агент — цикл: модель просит инструмент, твой код выполняет, результат возвращается в историю.
- Модель сама ничего не выполняет, а лишь возвращает имя инструмента и аргументы.
- У цикла всегда есть потолок `max_steps`.
- Ошибку инструмента превращай в текст и возвращай модели, чтобы она могла исправиться.
- Инструменты, которые меняют мир (платежи, удаление), требуют подтверждения человеком.
