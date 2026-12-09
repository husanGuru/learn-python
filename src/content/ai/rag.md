---
title: "RAG: поиск + генерация"
xp: 40
minutes: 22
---

Языковая модель знает только то, чему училась, и не видела твоих документов: внутренней wiki, прайса, договоров. Можно ли ей их «показать»? Да: перед вопросом ты **находишь** нужные куски текста и кладёшь их в промпт. Эта схема называется **RAG** (Retrieval-Augmented Generation, генерация, дополненная поиском).

Пайплайн всегда один и тот же:

1. **Разбить** документы на небольшие куски — чанки.
2. **Проиндексировать** их (в реальных системах — посчитать эмбеддинги).
3. По вопросу **найти** top-k самых похожих чанков.
4. **Собрать промпт**: инструкция + найденный контекст + вопрос.
5. Отправить модели и показать ответ **с источниками**.

Ниже построим всё на чистом Python. Вместо эмбеддингов будем сравнивать слова, а вместо настоящей модели возьмём заглушку, но схема точно такая же, как в продакшене.

Когда документы уже порезаны и проиндексированы, каждый вопрос пользователя проходит такой путь:

```flow
Вопрос | пользователь спрашивает: «сколько дней на возврат?»
Поиск | находим top-k чанков, похожих на вопрос
Промпт | инструкция + найденный контекст + вопрос
LLM | модель отвечает, опираясь только на контекст
Ответ | текст со ссылками на источники `[1]`, `[2]`
```

## Шаг 1. Чанки

Целиком документ в промпт обычно не помещается (и дорого). Поэтому текст режут на кусочки. Простой вариант: по словам, с небольшим перекрытием, чтобы мысль не оборвалась на границе:

```python
def chunk_words(text, size, overlap=0):
    words = text.split()
    step = size - overlap
    chunks = []
    for start in range(0, len(words), step):
        chunks.append(" ".join(words[start:start + size]))
        if start + size >= len(words):
            break
    return chunks

text = "один два три четыре пять шесть семь восемь девять десять"
for c in chunk_words(text, size=4, overlap=1):
    print(c)
```

Последний чанк захватывает хвост и цикл останавливается. Размер выбирают так, чтобы чанк был про одну мысль: слишком мелкие теряют контекст, слишком крупные размывают смысл и тратят токены.

```predict
words = list("abcdefg")
size, overlap = 3, 1
step = size - overlap
print(["".join(words[i:i + size]) for i in range(0, len(words), step)])
--- explain
Начала чанков: `0, 2, 4, 6`. Чанк `efg` уже дошёл до конца текста, но цикл без проверки идёт дальше и добавляет ещё `g`, хвост, который уже покрыт. Поэтому в `chunk_words` есть `break`, когда срез достиг конца. Результат: `['abc', 'cde', 'efg', 'g']`.
```

```tip
На практике часто режут по абзацам или заголовкам, а не по числу слов: структура документа лучше, чем произвольная граница. Перекрытие в 10–20% — хорошая отправная точка.
```

## Шаг 2. Индекс

Индекс — это чанки с метаданными. Главное метаданное — **откуда** чанк, чтобы потом сослаться на источник:

```python
def chunk_words(text, size, overlap=0):
    words = text.split()
    step = size - overlap
    return [" ".join(words[i:i + size]) for i in range(0, max(len(words) - overlap, 1), step)]

docs = {
    "return-policy": "Вернуть товар можно в течение 14 дней. Деньги возвращаются на карту за 3 дня.",
    "delivery": "Курьер доставляет заказ за 2 дня. Доставка по Москве бесплатна от 3000 рублей.",
    "warranty": "Гарантия на технику составляет 2 года. Гарантия не покрывает механические повреждения.",
}

index = []
for source, text in docs.items():
    for n, chunk in enumerate(chunk_words(text, size=8, overlap=2)):
        index.append({"source": source, "n": n, "text": chunk})

print(len(index))
print(index[0])
```

## Шаг 3. Поиск top-k

Нужна мера похожести вопроса и чанка. Эмбеддинги и косинусное сходство ты уже знаешь. Сделаем «бедный» вариант: каждый текст превращаем в мешок слов (счётчик), а сходство считаем косинусом через `math`:

```python
import math
import re
from collections import Counter

def tokenize(text):
    return re.findall(r"\w+", text.lower())

def cosine(a, b):
    common = set(a) & set(b)
    dot = sum(a[w] * b[w] for w in common)
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)

docs = {
    "return-policy": "Вернуть товар можно в течение 14 дней. Деньги возвращаются на карту за 3 дня.",
    "delivery": "Курьер доставляет заказ за 2 дня. Доставка по Москве бесплатна от 3000 рублей.",
    "warranty": "Гарантия на технику составляет 2 года. Гарантия не покрывает механические повреждения.",
}
index = [{"source": s, "text": t} for s, t in docs.items()]

def search(query, index, k=2):
    q = Counter(tokenize(query))
    scored = []
    for item in index:
        score = cosine(q, Counter(tokenize(item["text"])))
        scored.append((score, item))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [(round(s, 2), it) for s, it in scored[:k] if s > 0]

for score, item in search("сколько дней на возврат товара", index):
    print(score, item["source"], "-", item["text"])
```

```predict
from collections import Counter

q = Counter("кот кот пёс".split())
c = Counter("кот спит".split())
print(sum((q & c).values()))
--- explain
Пересечение счётчиков `&` берёт для каждого слова **минимум** из двух счётчиков. «кот» встречается в вопросе дважды, а в чанке один раз, поэтому вклад равен `1`. «пёс» в чанке нет, и «спит» нет в вопросе. Итого `1`.
```

Если ни одного общего слова нет, сходство 0, и такой чанк в выдачу не попадает. У мешка слов есть слабость: «вернуть» и «возврат» для него разные слова. Настоящие эмбеддинги ловят смысл, а не буквы, поэтому в продакшене используют их, а схема остаётся прежней.

```info
Отдельно хранят и ищут эмбеддинги в векторных базах (FAISS, pgvector, Qdrant, Chroma). Для сотен документов хватит и обычного списка с `numpy`.
```

## Шаг 4. Промпт с контекстом

Найденные чанки нумеруют и вставляют в промпт. Важно сказать модели: отвечай **только** по контексту, а если ответа в нём нет, так и скажи. Это главное средство против выдуманных фактов (галлюцинаций):

```python
def build_prompt(question, hits):
    lines = []
    for i, (_, item) in enumerate(hits, start=1):
        lines.append(f"[{i}] ({item['source']}) {item['text']}")
    context = "\n".join(lines)
    return (
        "Отвечай только по контексту. Если ответа нет в контексте, скажи «не знаю». "
        "После фактов указывай номера источников в квадратных скобках.\n\n"
        f"Контекст:\n{context}\n\n"
        f"Вопрос: {question}"
    )

# hits — результат поиска из прошлого шага: пары (оценка, чанк)
hits = [
    (0.45, {"source": "return-policy", "text": "Вернуть товар можно в течение 14 дней."}),
    (0.20, {"source": "delivery", "text": "Курьер доставляет заказ за 2 дня."}),
]
print(build_prompt("сколько дней на возврат товара", hits))
```

## Шаг 5. Генерация и цитирование

Настоящий вызов выглядел бы так (ключ из окружения, как в прошлом уроке):

```python static
import os
import anthropic

client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
answer = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=400,
    messages=[{"role": "user", "content": build_prompt(question, hits)}],
)
print(answer.content[0].text)
```

У нас модель фальшивая: она берёт первый чанк контекста и цитирует его номером. Зато весь конвейер можно запустить целиком:

```python
import re
from collections import Counter

docs = {
    "return-policy": "Вернуть товар можно в течение 14 дней. Деньги возвращаются на карту за 3 дня.",
    "warranty": "Гарантия на технику составляет 2 года. Гарантия не покрывает механические повреждения.",
}
index = [{"source": s, "text": t} for s, t in docs.items()]

def words(text):
    return Counter(re.findall(r"\w+", text.lower()))

def search(query, index, k=2):
    q = words(query)
    scored = [(sum((q & words(it["text"])).values()), it) for it in index]
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [(s, it) for s, it in scored[:k] if s > 0]

def build_prompt(question, hits):
    ctx = "\n".join(f"[{i}] ({it['source']}) {it['text']}" for i, (_, it) in enumerate(hits, 1))
    return f"Отвечай только по контексту.\n\nКонтекст:\n{ctx}\n\nВопрос: {question}"

def fake_llm(prompt):
    # Фальшивая модель: цитирует первый фрагмент контекста
    first = prompt.split("Контекст:\n", 1)[1].split("\n")[0]
    return first.split(") ", 1)[1] + " [1]"

def answer(question, index, k=2):
    hits = search(question, index, k)
    if not hits:
        return "не знаю", []
    reply = fake_llm(build_prompt(question, hits))
    return reply, [item["source"] for _, item in hits]

print(answer("какая гарантия на технику", index))
print(answer("какая погода завтра", index))
```

Если поиск ничего не нашёл, модель вообще не вызывают: ответ «не знаю» дешевле и честнее выдумки.

```warn
RAG не отменяет галлюцинаций. Модель всё равно может переврать контекст. Поэтому пользователю показывают источники: чтобы он мог проверить.
```

```quiz
? Зачем при RAG документы режут на чанки?
- Чтобы модель не могла прочитать документ целиком
+ Чтобы находить и вставлять в промпт только релевантные куски, не тратя лишние токены
- Это требование Python для работы со строками
> В промпт помещается ограниченный объём текста, а за каждый токен платят. Поэтому нужны небольшие куски, из которых выбираются самые подходящие.
```

```quiz
? Что нужно написать в промпте, чтобы снизить риск выдуманных фактов?
- «Будь максимально подробным»
+ «Отвечай только по контексту, а если ответа в нём нет, скажи, что не знаешь»
- «Придумай правдоподобный ответ»
> Явное ограничение контекстом и разрешение признаться в незнании заметно уменьшают галлюцинации.
```

```quiz
? Почему мешок слов хуже эмбеддингов для поиска по смыслу?
+ Он сравнивает буквальные слова и не видит, что «вернуть» и «возврат» близки по смыслу
- Он слишком медленно работает с числами
- Он не умеет считать косинус
> Счётчик слов совпадает только по точным словам. Эмбеддинги кодируют смысл, и близкие по значению фразы получают близкие векторы.
```

```exercise
# Нарезка на чанки
Напиши функцию `chunk(text, size, overlap)`: раздели текст по словам на чанки по `size` слов, где каждый следующий начинается на `size - overlap` слов дальше. Возвращай список строк. Последний чанк может быть короче, а не должен дублировать уже покрытый хвост. Для пустого текста верни `[]`.
--- starter
def chunk(text, size, overlap):
    return []
--- tests
t = "а б в г д е ж"
assert chunk(t, 3, 0) == ["а б в", "г д е", "ж"], "Без перекрытия: 3 + 3 + 1"
assert chunk(t, 4, 1) == ["а б в г", "г д е ж"], "С перекрытием 1: хвост уже покрыт"
assert chunk("а б", 5, 1) == ["а б"], "Текст короче размера — один чанк"
assert chunk("", 3, 1) == [], "Пустой текст — нет чанков"
assert chunk("  ", 3, 1) == [], "Только пробелы — нет чанков"
long = " ".join(str(i) for i in range(20))
res = chunk(long, 5, 2)
assert res[0] == "0 1 2 3 4" and res[1] == "3 4 5 6 7", "Шаг равен size - overlap = 3"
assert res[-1].endswith("19"), "Последний чанк захватывает конец текста"
--- solution
def chunk(text, size, overlap):
    words = text.split()
    step = size - overlap
    result = []
    for start in range(0, len(words), step):
        result.append(" ".join(words[start:start + size]))
        if start + size >= len(words):
            break
    return result
--- hint
Иди `range(0, len(words), size - overlap)` и бери срез `words[start:start + size]`. Как только срез дошёл до конца списка слов, выходи из цикла.
```

```exercise bug
# Чанки с дырами
Функция `make_chunks(text, size, overlap)` режет текст по словам на чанки по `size` слов; соседние чанки должны делить `overlap` слов (начало следующего отстоит на `size - overlap` слов). Хвост текста не дублируется отдельным чанком. Если `overlap >= size`, нужно поднять `ValueError`. Сейчас между чанками пропадают слова, а в конце иногда лишний чанк. Найди ошибки.
--- starter
def make_chunks(text, size, overlap):
    words = text.split()
    step = size + overlap
    chunks = []
    for start in range(0, len(words), step):
        chunks.append(" ".join(words[start:start + size]))
    return chunks
--- tests
t = "а б в г д е ж"
assert make_chunks(t, 4, 1) == ["а б в г", "г д е ж"], "Соседние чанки делят одно слово, хвост не дублируется"
assert make_chunks(t, 3, 0) == ["а б в", "г д е", "ж"], "Без перекрытия: 3 + 3 + 1"
assert make_chunks("", 3, 1) == [], "Пустой текст — нет чанков"
assert make_chunks("а б", 5, 1) == ["а б"], "Текст короче размера — один чанк"
n = " ".join(str(i) for i in range(10))
assert make_chunks(n, 4, 2) == ["0 1 2 3", "2 3 4 5", "4 5 6 7", "6 7 8 9"], "Перекрытие 2 слова"
try:
    make_chunks(t, 3, 3)
    assert False, "При overlap >= size нужен ValueError"
except ValueError:
    pass
--- solution
def make_chunks(text, size, overlap):
    if overlap >= size:
        raise ValueError("overlap must be less than size")
    words = text.split()
    step = size - overlap
    chunks = []
    for start in range(0, len(words), step):
        chunks.append(" ".join(words[start:start + size]))
        if start + size >= len(words):
            break
    return chunks
--- hint
Следующий чанк начинается на `size - overlap` слов дальше, а не на `size + overlap`. И когда срез дошёл до конца списка слов, цикл надо прервать.
```

```exercise
# Поиск по пересечению слов
Напиши функцию `top_k(query, chunks, k)`: для каждого чанка посчитай, сколько **уникальных** слов вопроса в нём встречается (слова — это `re.findall(r"\w+", text.lower())`). Верни список из не более `k` чанков с положительным счётом, по убыванию счёта. При равенстве счёта сохраняй исходный порядок.
--- starter
import re

def top_k(query, chunks, k):
    return chunks[:k]
--- tests
cs = ["кот спит дома", "пёс бегает во дворе", "кот и пёс дружат", "ничего общего"]
assert top_k("кот и пёс", cs, 2) == ["кот и пёс дружат", "кот спит дома"], "Побеждает чанк с тремя совпадениями, затем первый из равных"
assert top_k("КОТ", cs, 5) == ["кот спит дома", "кот и пёс дружат"], "Регистр не важен, нулевые отбрасываются"
assert top_k("слон", cs, 3) == [], "Нет совпадений — пустой список"
assert top_k("кот кот кот", cs, 1) == ["кот спит дома"], "Повторы слов в вопросе не усиливают счёт"
assert top_k("кот", [], 3) == [], "Нет чанков — пустой список"
assert top_k("кот", cs, 0) == [], "k = 0 — пусто"
--- solution
import re

def top_k(query, chunks, k):
    q = set(re.findall(r"\w+", query.lower()))
    scored = []
    for i, c in enumerate(chunks):
        score = len(q & set(re.findall(r"\w+", c.lower())))
        if score > 0:
            scored.append((-score, i, c))
    scored.sort()
    return [c for _, _, c in scored[:k]]
--- hint
Считай `len(set(слова_вопроса) & set(слова_чанка))`. Для устойчивой сортировки храни кортежи `(-счёт, индекс, чанк)` и вызови `sort()`.
```

```exercise
# Промпт с источниками
Напиши функцию `make_prompt(question, hits)`, где `hits` — список словарей `{"source": ..., "text": ...}`. Верни строку, в которой каждый кусок контекста идёт на своей строке в виде `[номер] (источник) текст` (нумерация с 1), затем пустая строка и `Вопрос: <question>`. Если `hits` пуст, вместо контекста должна быть строка `Контекст: нет`.
--- starter
def make_prompt(question, hits):
    return question
--- tests
hits = [{"source": "a.md", "text": "Первый факт"}, {"source": "b.md", "text": "Второй факт"}]
p = make_prompt("Что за факты?", hits)
lines = p.split("\n")
assert "[1] (a.md) Первый факт" in lines, "Первая строка контекста: [1] (a.md) Первый факт"
assert "[2] (b.md) Второй факт" in lines, "Вторая строка контекста с номером 2"
assert lines[-1] == "Вопрос: Что за факты?", "Последняя строка — вопрос"
assert lines[-2] == "", "Перед вопросом пустая строка"
assert lines.index("[1] (a.md) Первый факт") < lines.index("[2] (b.md) Второй факт"), "Порядок сохраняется"
p0 = make_prompt("Пусто?", [])
assert "Контекст: нет" in p0, "Без найденных чанков пишем «Контекст: нет»"
assert p0.endswith("Вопрос: Пусто?"), "Вопрос в конце и без контекста"
assert "[1]" not in p0, "Пустой контекст без номеров"
--- solution
def make_prompt(question, hits):
    if hits:
        context = "\n".join(
            f"[{i}] ({h['source']}) {h['text']}" for i, h in enumerate(hits, start=1)
        )
    else:
        context = "Контекст: нет"
    return f"{context}\n\nВопрос: {question}"
--- hint
Собери строки контекста через `enumerate(hits, start=1)` и склей `"\n".join(...)`. Итог: `контекст + "\n\n" + "Вопрос: ..."`.
```

```exercise
# Ответ с цитатами
Модель ответила текстом со ссылками вида `[1]`, `[2]`. Напиши функцию `cited_sources(answer, hits)`: найди все номера в квадратных скобках, оставь только те, что есть в контексте (от 1 до `len(hits)`), и верни список **уникальных** названий источников `hits[n-1]["source"]` в порядке первого упоминания. Выдуманные номера (которых нет в контексте) игнорируй.
--- starter
def cited_sources(answer, hits):
    return []
--- tests
hits = [{"source": "faq"}, {"source": "policy"}, {"source": "terms"}]
assert cited_sources("Верно [2], а также [1].", hits) == ["policy", "faq"], "Порядок первого упоминания"
assert cited_sources("Так [3] и так [3].", hits) == ["terms"], "Повторы схлопываются"
assert cited_sources("Это выдумка [7] и [0].", hits) == [], "Несуществующие номера игнорируются"
assert cited_sources("Без ссылок.", hits) == [], "Нет ссылок — пустой список"
assert cited_sources("[1][2]", hits) == ["faq", "policy"], "Ссылки подряд без пробелов"
assert cited_sources("Смотри [1].", []) == [], "Нет контекста — ссылаться не на что"
assert cited_sources("Скобки (2) и [x] не считаются [3]", hits) == ["terms"], "Только числа в квадратных скобках"
--- solution
import re

def cited_sources(answer, hits):
    result = []
    for m in re.findall(r"\[(\d+)\]", answer):
        n = int(m)
        if 1 <= n <= len(hits):
            source = hits[n - 1]["source"]
            if source not in result:
                result.append(source)
    return result
--- hint
`re.findall(r"\[(\d+)\]", answer)` вернёт номера строками. Преобразуй в `int`, проверь границы и не добавляй источник дважды.
```
