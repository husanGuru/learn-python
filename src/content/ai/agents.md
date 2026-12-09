---
title: "AI-агенты и инструменты"
xp: 40
minutes: 22
---

Сама по себе модель умеет только писать текст. Она не знает сегодняшней даты, не умеет считать большие числа без ошибок и не может заглянуть в твою базу данных. **Инструменты** (tools) решают это: ты описываешь модели функции, которые она может «попросить» вызвать, а твой код их выполняет и возвращает результат.

**Агент** — это цикл вокруг такой модели:

1. Модель получает задачу и список доступных инструментов.
2. Она либо отвечает пользователю, либо просит вызвать инструмент с аргументами.
3. Твой код вызывает функцию и отправляет результат обратно.
4. Повторяем, пока модель не даст финальный ответ.

Важно: модель **сама ничего не выполняет**. Она лишь возвращает структурированную просьбу «вызови `get_weather` с городом Москва». Выполняешь ты.

## Как инструмент описывается в API

В Anthropic Messages API инструмент — это имя, описание и JSON Schema аргументов:

```python static
import os
import anthropic

client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])

tools = [
    {
        "name": "get_weather",
        "description": "Возвращает текущую температуру в городе.",
        "input_schema": {
            "type": "object",
            "properties": {"city": {"type": "string", "description": "Название города"}},
            "required": ["city"],
        },
    }
]

response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=500,
    tools=tools,
    messages=[{"role": "user", "content": "Какая погода в Казани?"}],
)

if response.stop_reason == "tool_use":
    for block in response.content:
        if block.type == "tool_use":
            print(block.id, block.name, block.input)  # toolu_..., get_weather, {'city': 'Казань'}
```

Когда модели нужен инструмент, `stop_reason` равен `"tool_use"`, а в `content` лежит блок с именем инструмента и аргументами. Ты выполняешь функцию и отправляешь результат следующим сообщением (роль `user`) блоком `tool_result` с тем же `tool_use_id`; перед ним в историю нужно вернуть и сам ответ модели с блоком `tool_use`. Дальше модель либо вызовет ещё инструмент, либо ответит текстом.

```info
Описание инструмента очень важно: именно по нему модель решает, когда его вызывать. Пиши, что функция делает, что принимает и что возвращает.
```

## Инструменты — это словарь функций

В нашем коде инструменты удобно держать в словаре «имя → функция». Так диспетчеризация сводится к одной строке:

```python
def get_weather(city):
    data = {"Москва": 5, "Казань": 2, "Сочи": 14}
    return f"{data[city]} градусов"

def calculator(expression):
    allowed = set("0123456789+-*/(). ")
    if not set(expression) <= allowed:
        raise ValueError("запрещённые символы")
    return str(eval(expression))

TOOLS = {"get_weather": get_weather, "calculator": calculator}

print(TOOLS["get_weather"]("Казань"))
print(TOOLS["calculator"]("2 * (3 + 4)"))
```

```warn
`eval` на произвольной строке от модели опасен: модель можно обмануть (prompt injection). Здесь он ограничен набором цифр и знаков, а в реальных системах считают безопасным парсером. Любой инструмент, который меняет мир (удаляет, платит, отправляет письма), требует особых мер предосторожности и подтверждения человеком.
```

## Фальшивая модель-скрипт

Чтобы поиграть с циклом без сети, заменим модель скриптом. Он на каждом шаге смотрит на историю и возвращает либо вызов инструмента, либо финальный ответ. Формат ответа упростим:

- `{"type": "tool_call", "name": ..., "args": {...}}` — просьба вызвать инструмент;
- `{"type": "final", "text": ...}` — ответ пользователю.

```python
def make_fake_model(script):
    """Модель, которая просто отдаёт заготовленные шаги по очереди."""
    steps = iter(script)
    def model(messages):
        return next(steps)
    return model

model = make_fake_model([
    {"type": "tool_call", "name": "get_weather", "args": {"city": "Москва"}},
    {"type": "final", "text": "В Москве 5 градусов."},
])

print(model([]))
print(model([]))
```

## Цикл агента

Теперь главное: цикл, который связывает модель и инструменты.

```flow
Задача | пользователь ставит цель, модель получает её и список инструментов
Модель | думает и возвращает либо финальный ответ, либо вызов инструмента
Инструмент | твой код выполняет функцию (ошибку превращает в текст)
Результат | ответ инструмента добавляется в историю сообщений
Проверка лимита | шагов больше `max_steps`? тогда стоп, иначе снова к модели
```

```python
def get_weather(city):
    return {"Москва": "5 градусов", "Казань": "2 градуса"}[city]

TOOLS = {"get_weather": get_weather}

def make_fake_model(script):
    steps = iter(script)
    return lambda messages: next(steps)

def run_agent(model, tools, task, max_steps=5):
    messages = [{"role": "user", "content": task}]
    for step in range(max_steps):
        action = model(messages)
        if action["type"] == "final":
            return action["text"]
        result = tools[action["name"]](**action["args"])
        messages.append({"role": "assistant", "content": f"вызов {action['name']}"})
        messages.append({"role": "tool", "content": str(result)})
        print(f"шаг {step + 1}: {action['name']}({action['args']}) -> {result}")
    return "Лимит шагов исчерпан"

model = make_fake_model([
    {"type": "tool_call", "name": "get_weather", "args": {"city": "Москва"}},
    {"type": "tool_call", "name": "get_weather", "args": {"city": "Казань"}},
    {"type": "final", "text": "В Москве 5 градусов, в Казани 2."},
])
print(run_agent(model, TOOLS, "Сравни погоду в Москве и Казани"))
```

Модель сначала запросила погоду в Москве, потом в Казани, увидела оба результата и сформулировала ответ. Каждый результат инструмента добавляется в историю, поэтому на следующем шаге модель его «видит».

```predict
messages = ["задача"]
for step in range(3):
    messages.append(f"результат {step + 1}")
print(len(messages), step)
--- explain
Цикл выполняется три раза, поэтому к одному исходному сообщению добавляются ещё три: `4`. А переменная `step` после цикла хранит последнее значение счётчика, то есть `2` (счёт идёт с нуля). Поэтому в логах агента пишут `step + 1`.
```

## Лимит шагов

А если модель зациклится и будет вызывать инструменты бесконечно? Каждый шаг стоит денег и времени. Поэтому у цикла **всегда** есть потолок: `max_steps`. Когда он исчерпан, агент честно сообщает об этом, а не крутится вечно.

```python
def run_agent(model, tools, task, max_steps=3):
    messages = [{"role": "user", "content": task}]
    for _ in range(max_steps):
        action = model(messages)
        if action["type"] == "final":
            return action["text"]
        tools[action["name"]](**action["args"])
    return "Лимит шагов исчерпан"

endless = lambda messages: {"type": "tool_call", "name": "ping", "args": {}}
print(run_agent(endless, {"ping": lambda: "pong"}, "Делай что-нибудь"))
```

## Когда инструмент падает

Инструменты ошибаются: нет такого города, сломалась сеть, модель передала неверный аргумент или выдумала несуществующий инструмент. Если исключение вылетит из цикла, агент рухнет. Лучше поймать ошибку и **вернуть её модели как результат**: она прочитает сообщение и попробует иначе.

```python
def get_weather(city):
    return {"Москва": "5 градусов"}[city]

TOOLS = {"get_weather": get_weather}

def call_tool(tools, name, args):
    if name not in tools:
        return f"Ошибка: нет инструмента {name}"
    try:
        return str(tools[name](**args))
    except Exception as e:
        return f"Ошибка: {type(e).__name__}: {e}"

print(call_tool(TOOLS, "get_weather", {"city": "Москва"}))
print(call_tool(TOOLS, "get_weather", {"city": "Атлантида"}))
print(call_tool(TOOLS, "get_time", {}))
print(call_tool(TOOLS, "get_weather", {"town": "Москва"}))
```

```predict
def call(tools, name, args):
    try:
        return str(tools[name](**args))
    except Exception as e:
        return f"Ошибка: {type(e).__name__}"

tools = {"inc": lambda x: x + 1}
print(call(tools, "inc", {"x": 1}))
print(call(tools, "dec", {"x": 1}))
print(call(tools, "inc", {"y": 1}))
--- explain
Успешный вызов даёт `2`. Несуществующий инструмент падает уже на `tools["dec"]`, это `KeyError`. А неверное имя аргумента `y` приводит к `TypeError` при вызове функции. Все три исхода агент превращает в обычный текст для модели.
```

В настоящем API результат с ошибкой отправляют блоком `tool_result` с признаком `is_error: true`. Модель видит текст и может исправить аргументы.

```tip
Сообщения об ошибках пиши так, чтобы по ним можно было действовать: «город не найден, доступны: Москва, Казань» полезнее, чем «KeyError».
```

```fact
Современные агенты (программирующие ассистенты, исследовательские боты) устроены именно так: модель, набор инструментов вроде «читать файл», «запустить тесты», «искать в сети» и цикл с лимитом шагов. Вся «магия» в качестве инструментов и промптов.
```

```quiz
? Кто на самом деле выполняет функцию-инструмент, когда модель «вызывает» её?
- Сама модель внутри себя
+ Твой код: модель лишь возвращает имя инструмента и аргументы
- Сервер Anthropic автоматически запускает твою Python-функцию
> Модель только формирует просьбу. Выполнение, обработка ошибок и возврат результата — задача кода агента.
```

```quiz
? Зачем в цикле агента нужен `max_steps`?
- Чтобы модель отвечала короче
+ Чтобы зацикливание не стоило бесконечных денег и времени
- Чтобы инструменты вызывались строго по одному
> Модель может бесконечно вызывать инструменты. Лимит шагов — страховка, после которой агент останавливается.
```

```quiz
? Инструмент выбросил исключение. Что лучше сделать?
- Дать программе упасть, чтобы разработчик заметил
- Молча проигнорировать и не сообщать модели
+ Поймать ошибку и вернуть её текст модели как результат инструмента
> Так агент остаётся работоспособным, а модель может исправить аргументы или выбрать другой путь.
```

```exercise
# Вызов инструмента
Напиши функцию `call_tool(tools, name, args)`: вызывает `tools[name](**args)` и возвращает результат. Если инструмента с таким именем нет, верни строку `"Ошибка: нет инструмента <имя>"`.
--- starter
def call_tool(tools, name, args):
    pass
--- tests
tools = {"add": lambda a, b: a + b, "greet": lambda name: "Привет, " + name}
assert call_tool(tools, "add", {"a": 2, "b": 3}) == 5, "add(2, 3) → 5"
assert call_tool(tools, "greet", {"name": "Аня"}) == "Привет, Аня", "Аргументы передаются по именам"
assert call_tool(tools, "mul", {"a": 1, "b": 2}) == "Ошибка: нет инструмента mul", "Неизвестный инструмент"
assert call_tool({}, "x", {}) == "Ошибка: нет инструмента x", "Пустой набор инструментов"
assert call_tool({"ping": lambda: "pong"}, "ping", {}) == "pong", "Инструмент без аргументов"
--- solution
def call_tool(tools, name, args):
    if name not in tools:
        return f"Ошибка: нет инструмента {name}"
    return tools[name](**args)
--- hint
Сначала проверь `name in tools`. Потом `tools[name](**args)` распакует словарь в именованные аргументы.
```

```exercise bug
# Агент с лишним шагом
Функция `run_agent(model, tools, task, max_steps=5)` должна вызывать модель не больше `max_steps` раз. Если ответ `final` — вернуть его текст, если `tool_call` — выполнить инструмент и добавить в историю `{"role": "tool", "content": <результат как строка>}`. При исчерпании лимита вернуть `"Лимит шагов исчерпан"`. Сейчас шагов выполняется на один больше, а в историю попадают не те данные. Найди ошибки.
--- starter
def run_agent(model, tools, task, max_steps=5):
    messages = [{"role": "user", "content": task}]
    steps = 0
    while steps <= max_steps:
        action = model(messages)
        if action["type"] == "final":
            return action["text"]
        result = tools[action["name"]](**action["args"])
        messages.append({"role": "tool", "content": result})
        steps += 1
    return "Лимит шагов исчерпан"
--- tests
calls = []
def loop(messages):
    calls.append(len(messages))
    return {"type": "tool_call", "name": "double", "args": {"x": 21}}

tools = {"double": lambda x: x * 2}
assert run_agent(loop, tools, "x", max_steps=3) == "Лимит шагов исчерпан", "Бесконечная модель упирается в лимит"
assert len(calls) == 3, "Модель вызывается ровно max_steps раз, а не на один больше"
seen = []
def once(messages):
    seen.append(list(messages))
    if len(messages) == 1:
        return {"type": "tool_call", "name": "double", "args": {"x": 21}}
    return {"type": "final", "text": "готово"}
assert run_agent(once, tools, "удвой") == "готово", "Финальный текст возвращается"
assert seen[1][-1] == {"role": "tool", "content": "42"}, "Результат инструмента записан как строка '42'"
zero = []
assert run_agent(lambda m: zero.append(1) or {"type": "final", "text": "ок"}, tools, "x", max_steps=0) == "Лимит шагов исчерпан", "При max_steps=0 модель не вызывается"
assert zero == [], "При max_steps=0 вызовов нет"
--- solution
def run_agent(model, tools, task, max_steps=5):
    messages = [{"role": "user", "content": task}]
    steps = 0
    while steps < max_steps:
        action = model(messages)
        if action["type"] == "final":
            return action["text"]
        result = tools[action["name"]](**action["args"])
        messages.append({"role": "tool", "content": str(result)})
        steps += 1
    return "Лимит шагов исчерпан"
--- hint
Сравни условие цикла `steps <= max_steps` с тем, сколько раз оно выполнится при `max_steps = 3`. И вспомни, какого типа должно быть поле `content`.
```

```exercise
# Безопасный вызов
Расширь идею: `safe_call(tools, name, args)` возвращает **строку**. При успехе — `str(результат)`. Если инструмента нет — `"Ошибка: нет инструмента <имя>"`. Если инструмент выбросил исключение — `"Ошибка: <ИмяКласса>: <сообщение>"`, например `"Ошибка: ZeroDivisionError: division by zero"`. Неверные аргументы (`TypeError`) тоже превращай в такую строку.
--- starter
def safe_call(tools, name, args):
    return str(tools[name](**args))
--- tests
tools = {"div": lambda a, b: a / b, "inc": lambda x: x + 1}
assert safe_call(tools, "inc", {"x": 4}) == "5", "Результат превращается в строку"
assert safe_call(tools, "div", {"a": 1, "b": 4}) == "0.25", "div(1, 4) → '0.25'"
assert safe_call(tools, "div", {"a": 1, "b": 0}) == "Ошибка: ZeroDivisionError: division by zero", "Исключение превращается в строку"
assert safe_call(tools, "nope", {}) == "Ошибка: нет инструмента nope", "Неизвестный инструмент"
r = safe_call(tools, "inc", {"y": 1})
assert r.startswith("Ошибка: TypeError"), "Неверные аргументы — строка с TypeError"
assert isinstance(safe_call(tools, "inc", {"x": 1}), str), "Всегда возвращается строка"
--- solution
def safe_call(tools, name, args):
    if name not in tools:
        return f"Ошибка: нет инструмента {name}"
    try:
        return str(tools[name](**args))
    except Exception as e:
        return f"Ошибка: {type(e).__name__}: {e}"
--- hint
Оберни вызов в `try/except Exception as e` и собери сообщение через `type(e).__name__` и `e`.
```

```exercise
# Цикл агента
Напиши `run_agent(model, tools, task, max_steps=5)`. История начинается с `{"role": "user", "content": task}`. На каждом шаге вызывай `model(messages)`. Если ответ `{"type": "final", "text": ...}` — верни `text`. Если `{"type": "tool_call", "name": ..., "args": {...}}` — вызови инструмент, добавь в историю `{"role": "tool", "content": str(результат)}` и продолжай. Если лимит шагов исчерпан, верни `"Лимит шагов исчерпан"`. Модель получает всю историю, включая результаты инструментов.
--- starter
def run_agent(model, tools, task, max_steps=5):
    pass
--- tests
tools = {"double": lambda x: x * 2, "name": lambda: "Аня"}
seen = []

def script_model(steps):
    it = iter(steps)
    def model(messages):
        seen.append(list(messages))
        return next(it)
    return model

m = script_model([
    {"type": "tool_call", "name": "double", "args": {"x": 21}},
    {"type": "final", "text": "Ответ: 42"},
])
assert run_agent(m, tools, "удвой 21") == "Ответ: 42", "Возвращается финальный текст"
assert seen[0] == [{"role": "user", "content": "удвой 21"}], "Первый шаг: только задача"
assert seen[1][-1] == {"role": "tool", "content": "42"}, "На втором шаге модель видит результат инструмента"

m2 = script_model([{"type": "final", "text": "сразу"}])
assert run_agent(m2, tools, "привет") == "сразу", "Можно ответить без инструментов"

loop = lambda messages: {"type": "tool_call", "name": "name", "args": {}}
assert run_agent(loop, tools, "x", max_steps=3) == "Лимит шагов исчерпан", "Бесконечный цикл обрывается"

calls = []
def counting(messages):
    calls.append(1)
    return {"type": "tool_call", "name": "name", "args": {}}
run_agent(counting, tools, "x", max_steps=4)
assert len(calls) == 4, "Модель вызывается ровно max_steps раз"
assert run_agent(loop, tools, "x", max_steps=0) == "Лимит шагов исчерпан", "При max_steps=0 модель не вызывается"
--- solution
def run_agent(model, tools, task, max_steps=5):
    messages = [{"role": "user", "content": task}]
    for _ in range(max_steps):
        action = model(messages)
        if action["type"] == "final":
            return action["text"]
        result = tools[action["name"]](**action["args"])
        messages.append({"role": "tool", "content": str(result)})
    return "Лимит шагов исчерпан"
--- hint
Цикл `for _ in range(max_steps)`. Внутри: `action = model(messages)`, проверка `action["type"]`, вызов `tools[action["name"]](**action["args"])` и `messages.append(...)`. Строка про лимит — после цикла.
```

```exercise
# Агент, переживающий ошибки
Доработай агента: `robust_agent(model, tools, task, max_steps=5)` ведёт себя как `run_agent`, но ошибки инструментов не роняют программу. Если инструмента нет или он выбросил исключение, в историю добавляется `{"role": "tool", "content": "Ошибка: ..."}` (текст начинается с `Ошибка:` и содержит описание), а цикл продолжается, чтобы модель могла исправиться. Верни кортеж `(ответ, число_вызовов_инструментов)`, где в число входят и неудачные вызовы. При исчерпании лимита ответ равен `"Лимит шагов исчерпан"`.
--- starter
def robust_agent(model, tools, task, max_steps=5):
    return ("", 0)
--- tests
def scripted(steps, log):
    it = iter(steps)
    def model(messages):
        log.append(messages[-1])
        return next(it)
    return model

tools = {"city_temp": lambda city: {"Москва": 5}[city]}
log = []
m = scripted([
    {"type": "tool_call", "name": "city_temp", "args": {"city": "Атлантида"}},
    {"type": "tool_call", "name": "city_temp", "args": {"city": "Москва"}},
    {"type": "final", "text": "5 градусов"},
], log)
assert robust_agent(m, tools, "погода") == ("5 градусов", 2), "Ошибка не ломает агента, вызовов 2"
assert log[1]["role"] == "tool" and log[1]["content"].startswith("Ошибка:"), "Модель увидела текст ошибки"
assert log[2] == {"role": "tool", "content": "5"}, "После исправления пришёл нормальный результат"

log2 = []
m2 = scripted([
    {"type": "tool_call", "name": "ghost", "args": {}},
    {"type": "final", "text": "не вышло"},
], log2)
assert robust_agent(m2, tools, "x") == ("не вышло", 1), "Несуществующий инструмент тоже считается вызовом"
assert "ghost" in log2[1]["content"], "В ошибке названо имя инструмента"

bad = lambda messages: {"type": "tool_call", "name": "ghost", "args": {}}
assert robust_agent(bad, tools, "x", max_steps=3) == ("Лимит шагов исчерпан", 3), "Лимит срабатывает даже при сплошных ошибках"
assert robust_agent(lambda m: {"type": "final", "text": "ок"}, tools, "x") == ("ок", 0), "Без инструментов — 0 вызовов"
--- solution
def robust_agent(model, tools, task, max_steps=5):
    messages = [{"role": "user", "content": task}]
    calls = 0
    for _ in range(max_steps):
        action = model(messages)
        if action["type"] == "final":
            return action["text"], calls
        calls += 1
        name = action["name"]
        if name not in tools:
            result = f"Ошибка: нет инструмента {name}"
        else:
            try:
                result = str(tools[name](**action["args"]))
            except Exception as e:
                result = f"Ошибка: {type(e).__name__}: {e}"
        messages.append({"role": "tool", "content": result})
    return "Лимит шагов исчерпан", calls
--- hint
Внутри цикла увеличивай счётчик вызовов, проверяй `name in tools`, оборачивай сам вызов в `try/except Exception`, а текст ошибки клади в историю тем же способом, что и обычный результат.
```
