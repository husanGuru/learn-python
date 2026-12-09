---
title: "Работа с LLM через API"
xp: 35
minutes: 20
---

Большая языковая модель — это сервис: ты отправляешь ей текст по HTTP, она присылает текст в ответ. Весь «чат с ИИ» в приложениях — это обычная программа, которая **собирает список сообщений**, отправляет его модели и разбирает ответ. Сегодня разберём, как это устроено, и потренируемся на чистом Python.

В браузере мы не можем ходить в настоящий API (нужен секретный ключ и сеть), поэтому настоящий код только показан, а запускать будем фальшивую модель с тем же интерфейсом.

## Первый запрос

Так выглядит вызов Anthropic Messages API через официальный SDK:

```python static
import os
import anthropic

# Ключ берём из переменной окружения, а не пишем в коде
client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])

response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=300,
    system="Ты вежливый помощник. Отвечай коротко.",
    messages=[
        {"role": "user", "content": "Что такое список в Python?"},
    ],
)

print(response.content[0].text)
print(response.usage.input_tokens, response.usage.output_tokens)
```

Обрати внимание на три вещи: модель выбирается по имени, `max_tokens` ограничивает длину ответа, а вопрос передаётся как **список сообщений**.

```warn
Никогда не вставляй API-ключ в код и не коммить его в git. Храни в переменной окружения или в менеджере секретов. Утёкший ключ — это чужие запросы за твой счёт.
```

Что происходит при каждом вопросе в чате:

```flow
Приложение | собирает `messages`: вся история плюс новый вопрос пользователя
Запрос | SDK отправляет `client.messages.create(...)` с ключом и `system`
Модель | генерирует ответ токен за токеном
Ответ | приходят `content`, `usage` и `stop_reason`
Разбор | программа достаёт текст (или JSON) и показывает пользователю
История | ответ добавляется в `messages` как `assistant`, и всё повторяется
```

## Сообщения и роли

У каждого сообщения есть `role` и `content`:

- `user` — реплика человека;
- `assistant` — реплика модели (прошлые ответы);
- `system` — инструкция, которая задаёт поведение: тон, формат, ограничения. В Anthropic API она передаётся отдельным параметром `system`, в некоторых других API — первым сообщением с ролью `system`.

Модель **ничего не помнит** между запросами. Чтобы получился диалог, на каждом шаге ты отправляешь всю историю заново. Смоделируем это:

```python
def fake_llm(messages, system=""):
    """Фальшивая модель: просто пересказывает последний вопрос."""
    last = messages[-1]["content"]
    return f"Ответ на «{last}» (сообщений в истории: {len(messages)})"

history = []

def ask(question):
    history.append({"role": "user", "content": question})
    answer = fake_llm(history, system="Отвечай коротко.")
    history.append({"role": "assistant", "content": answer})
    return answer

print(ask("Привет!"))
print(ask("Как дела?"))
print(len(history))
```

Список растёт: после двух вопросов в нём четыре сообщения. Именно поэтому длинные диалоги дорожают.

```predict
history = ["a", "b"]
new = history + ["c"]
history.append("d")
print(history, new)
--- explain
`history + ["c"]` создаёт **новый** список, поэтому `new` не видит последующего `append`. А `append` меняет `history` на месте. Получится `['a', 'b', 'd'] ['a', 'b', 'c']`. Поэтому функция, которая собирает сообщения, не должна портить исходную историю.
```

## System prompt — шаблон поведения

System prompt обычно собирают из шаблона, подставляя данные приложения:

```python
SYSTEM_TEMPLATE = (
    "Ты помощник магазина «{shop}». "
    "Отвечай на языке пользователя, не более {limit} предложений."
)

system = SYSTEM_TEMPLATE.format(shop="Книжный угол", limit=2)
print(system)
```

```tip
Хороший system prompt конкретен: кто ты, для кого, в каком формате отвечать и чего не делать. «Будь полезным» почти ничего не меняет, а «отвечай списком из трёх пунктов» меняет сразу.
```

## Температура

Модель на каждом шаге выбирает следующий токен из распределения вероятностей. Параметр `temperature` управляет «смелостью» выбора: при низком значении почти всегда берётся самый вероятный токен, при высокой выбор становится разнообразнее (а иногда и безумнее). Покажем идею на крошечном примере:

```python
import math
import random

def sample(probs, temperature, rng):
    """probs: слово -> вероятность. Температура 0 — всегда самое вероятное."""
    if temperature == 0:
        return max(probs, key=probs.get)
    weights = {w: math.exp(math.log(p) / temperature) for w, p in probs.items()}
    total = sum(weights.values())
    r = rng.random() * total
    for word, w in weights.items():
        r -= w
        if r <= 0:
            return word
    return word

probs = {"кот": 0.6, "пёс": 0.3, "ёж": 0.1}
rng = random.Random(42)
for t in (0, 0.5, 2.0):
    picks = [sample(probs, t, rng) for _ in range(10)]
    print(t, picks)
```

При `0` всегда «кот». При `2.0` встречаются и «пёс», и «ёж». Для извлечения данных и кода ставят низкую температуру, для идей и текстов — повыше.

## Токены и стоимость

Модели считают не символы и не слова, а **токены** (помнишь токенизацию?). Платишь отдельно за входные токены (вся история и system prompt) и выходные (ответ). Цена обычно указывается за миллион токенов:

```python
PRICES = {"input": 3.0, "output": 15.0}  # доллары за 1 млн токенов

def cost(input_tokens, output_tokens, prices=PRICES):
    return (input_tokens * prices["input"] + output_tokens * prices["output"]) / 1_000_000

print(cost(1200, 300))
print(round(cost(1_000_000, 0), 2))
```

```predict
history_tokens = 0
total_input = 0
for turn in range(3):
    history_tokens += 100          # новый вопрос
    total_input += history_tokens  # отправляем всю историю
    history_tokens += 50           # ответ модели попадает в историю
print(total_input)
--- explain
На каждом ходу отправляется вся накопленная история: сначала `100` токенов, потом `100 + 50 + 100 = 250`, потом `400`. В сумме `750`, хотя новых вопросов всего три по 100. Стоимость диалога растёт быстрее, чем число сообщений.
```

Грубая прикидка для русского текста: один токен — примерно 2–3 символа. Для точного подсчёта используют ответ API (`response.usage`) или специальные методы подсчёта токенов.

```python
def rough_tokens(text):
    return max(1, len(text) // 3) if text else 0

msg = "Объясни, как работает цикл for в Python"
print(rough_tokens(msg))
```

```info
Выходные токены дороже входных, а ограничение `max_tokens` защищает от слишком длинного (и дорогого) ответа. Если ответ обрезан, в `response.stop_reason` придёт `"max_tokens"`.
```

## Структурированный ответ: JSON

Программе нужен не «красивый текст», а данные. Просишь модель ответить JSON-ом и разбираешь его. Но модель может обернуть JSON в пояснения или markdown-блок, а может и ошибиться, поэтому разбор всегда защищают:

```python
import json

def parse_reply(text):
    """Достаёт JSON из ответа модели или возвращает None."""
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        return json.loads(text[start:end + 1])
    except json.JSONDecodeError:
        return None

good = 'Вот результат: {"sentiment": "positive", "score": 0.93} Надеюсь, помог!'
bad = "Не могу ответить на этот вопрос."
print(parse_reply(good))
print(parse_reply(bad))
```

В промпте формат задают явно: «Верни только JSON вида `{"sentiment": "...", "score": число}`». А после разбора проверяют ключи и типы (в этом помогает `pydantic`, который ты уже знаешь).

```quiz
? Ты ведёшь диалог с моделью через API. Что нужно отправлять в каждом новом запросе, чтобы она «помнила» разговор?
- Только последнее сообщение пользователя
- Только идентификатор диалога
+ Всю историю сообщений (и system prompt) заново
> API не хранит состояние между запросами. Память диалога — это список сообщений, который собирает твой код.
```

```quiz
? Тебе нужно, чтобы модель стабильно извлекала из письма дату и сумму. Какую температуру разумно выбрать?
+ Низкую, около 0
- Высокую, чтобы ответы были разнообразнее
- Температура на это никак не влияет
> Для извлечения данных нужны предсказуемые ответы, поэтому температуру делают низкой. Высокая подходит для творческих задач.
```

```quiz
? Что дороже при равном числе токенов?
- Входные
+ Выходные
- Стоят одинаково всегда
> У большинства моделей выходные токены стоят в несколько раз дороже входных.
```

```exercise
# Сборка сообщений
Напиши функцию `build_messages(history, question)`, которая возвращает **новый** список сообщений: все элементы `history` и в конце сообщение `{"role": "user", "content": question}`. Исходный `history` менять нельзя.
--- starter
def build_messages(history, question):
    pass
--- tests
h = [{"role": "user", "content": "Привет"}, {"role": "assistant", "content": "Здравствуйте"}]
res = build_messages(h, "Как дела?")
assert len(res) == 3, "К двум сообщениям истории добавляется одно"
assert res[-1] == {"role": "user", "content": "Как дела?"}, "Последнее сообщение — вопрос пользователя"
assert res[:2] == h, "Начало списка — прежняя история"
assert len(h) == 2, "Исходный список history менять нельзя"
assert build_messages([], "Первый") == [{"role": "user", "content": "Первый"}], "С пустой историей — одно сообщение"
res2 = build_messages(h, "Ещё")
assert res2 is not h and res is not res2, "Каждый вызов возвращает новый список"
--- solution
def build_messages(history, question):
    return history + [{"role": "user", "content": question}]
--- hint
`history + [...]` создаёт новый список и не трогает старый.
```

```exercise bug
# Бот, который всё забывает
Функция `chat_turn(history, question, llm)` делает один ход диалога: добавляет вопрос в `history`, вызывает `llm(messages)`, добавляет ответ в `history` и возвращает его. Модель должна получать **всю** историю, а ответ записываться с ролью `assistant`. Сейчас бот «забывает» разговор. Найди ошибки.
--- starter
def chat_turn(history, question, llm):
    history.append({"role": "user", "content": question})
    answer = llm([{"role": "user", "content": question}])
    history.append({"role": "user", "content": answer})
    return answer
--- tests
seen = []
def llm(messages):
    seen.append([m["role"] for m in messages])
    return f"ответ {len(messages)}"

h = []
assert chat_turn(h, "Привет", llm) == "ответ 1", "Первый ход: модель видит одно сообщение"
assert chat_turn(h, "Как дела?", llm) == "ответ 3", "Второй ход: модель видит историю из трёх сообщений"
assert seen[1] == ["user", "assistant", "user"], "Роли в истории: user, assistant, user"
assert [m["role"] for m in h] == ["user", "assistant", "user", "assistant"], "После двух ходов в истории четыре сообщения"
assert h[1]["content"] == "ответ 1", "Ответ модели записан в историю"
assert chat_turn(h, "Спасибо", llm) == "ответ 5", "Третий ход: пять сообщений"
--- solution
def chat_turn(history, question, llm):
    history.append({"role": "user", "content": question})
    answer = llm(history)
    history.append({"role": "assistant", "content": answer})
    return answer
--- hint
Модель не помнит прошлые запросы: ей надо отдать весь `history`, а не только последний вопрос. И ответ модели — это реплика не пользователя, а ассистента.
```

```exercise
# Стоимость запроса
Напиши функцию `request_cost(input_tokens, output_tokens, input_price, output_price)`, где цены даны в долларах за **миллион** токенов. Верни стоимость в долларах, округлённую до 6 знаков (`round(..., 6)`). Если токены отрицательные — выбрось `ValueError`.
--- starter
def request_cost(input_tokens, output_tokens, input_price, output_price):
    pass
--- tests
assert request_cost(1_000_000, 0, 3, 15) == 3, "Миллион входных по 3$ — 3$"
assert request_cost(0, 1_000_000, 3, 15) == 15, "Миллион выходных по 15$ — 15$"
assert request_cost(1200, 300, 3, 15) == 0.0081, "1200 вх. и 300 вых. → 0.0081"
assert request_cost(0, 0, 1, 1) == 0, "Нет токенов — нет стоимости"
assert request_cost(500, 500, 2, 4) == 0.003, "500/500 при 2 и 4 → 0.003"
try:
    request_cost(-1, 5, 3, 15)
    assert False, "Для отрицательных токенов нужен ValueError"
except ValueError:
    pass
--- solution
def request_cost(input_tokens, output_tokens, input_price, output_price):
    if input_tokens < 0 or output_tokens < 0:
        raise ValueError("tokens must be >= 0")
    total = (input_tokens * input_price + output_tokens * output_price) / 1_000_000
    return round(total, 6)
--- hint
Формула: `(input_tokens * input_price + output_tokens * output_price) / 1_000_000`. Проверку на отрицательные значения сделай в начале.
```

```exercise
# Разбор ответа модели
Модель вернула текст, в котором где-то внутри есть JSON-объект. Напиши функцию `extract_json(text)`: найди первый `{` и последний `}`, разбери кусок между ними через `json.loads` и верни словарь. Если скобок нет или JSON сломан — верни `None`.
--- starter
import json

def extract_json(text):
    pass
--- tests
assert extract_json('Ответ: {"a": 1, "b": [2, 3]} готово') == {"a": 1, "b": [2, 3]}, "JSON внутри текста"
assert extract_json('{"ok": true}') == {"ok": True}, "Чистый JSON"
assert extract_json("Просто текст") is None, "Без скобок — None"
assert extract_json('{"a": 1,}') is None, "Сломанный JSON — None"
assert extract_json("} не в том порядке {") is None, "Скобки в неправильном порядке — None"
assert extract_json("") is None, "Пустая строка — None"
fence = chr(96) * 3
assert extract_json(fence + 'json\n{"x": "привет"}\n' + fence) == {"x": "привет"}, "JSON в markdown-блоке"
--- solution
import json

def extract_json(text):
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        return json.loads(text[start:end + 1])
    except json.JSONDecodeError:
        return None
--- hint
`text.find("{")` и `text.rfind("}")` дают границы. Оберни `json.loads` в `try/except json.JSONDecodeError`.
```

```exercise
# Бюджет истории
Диалог слишком длинный и не влезает в лимит. Напиши функцию `trim_history(messages, max_tokens)`: токены считай грубо как `len(content) // 3` (минимум 1 на сообщение). Оставь **самые свежие** сообщения, суммарно укладывающиеся в `max_tokens`, в исходном порядке. Если самое последнее сообщение одно уже не влезает — верни пустой список.
--- starter
def trim_history(messages, max_tokens):
    return messages
--- tests
def msg(n):
    return {"role": "user", "content": "x" * n}
m = [msg(30), msg(30), msg(30)]  # по 10 токенов
assert trim_history(m, 100) == m, "Всё влезает — ничего не режем"
assert trim_history(m, 25) == m[1:], "Влезает два последних сообщения"
assert trim_history(m, 10) == m[2:], "Влезает только последнее"
assert trim_history(m, 9) == [], "Даже последнее не влезает — пусто"
assert trim_history([], 50) == [], "Пустая история — пустой результат"
mixed = [msg(3), msg(300), msg(6)]  # 1, 100, 2 токена
assert trim_history(mixed, 5) == mixed[2:], "Идём с конца и останавливаемся на первом не влезшем"
assert len(m) == 3, "Исходный список не меняется"
--- solution
def trim_history(messages, max_tokens):
    kept = []
    used = 0
    for message in reversed(messages):
        tokens = max(1, len(message["content"]) // 3)
        if used + tokens > max_tokens:
            break
        used += tokens
        kept.append(message)
    kept.reverse()
    return kept
--- hint
Иди по `reversed(messages)`, копи сумму токенов и остановись (`break`), когда следующее сообщение не помещается. В конце разверни результат обратно.
```
