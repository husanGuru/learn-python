---
title: "Git для питониста"
xp: 30
minutes: 15
---

**Git** — система контроля версий: она помнит каждое состояние проекта, позволяет вернуться назад, работать над идеями в отдельных ветках и сливать работу нескольких людей. GitHub и GitLab — сайты, где хранят git-репозитории, но сам git работает и без них.

## Основной цикл

Файлы проходят три зоны: **рабочая папка** (твои правки) → **индекс** (что попадёт в следующий коммит) → **история** (сохранённые коммиты).

```bash static
git config --global user.name "Ada"
git config --global user.email "ada@example.com"

git init                    # новый репозиторий в текущей папке
git status                  # что изменилось
git add main.py tests/      # положить правки в индекс
git commit -m "Добавил расчёт скидки"
git log --oneline           # история коротко
git diff                    # что изменилось, но ещё не в индексе
git restore main.py         # отбросить правки в файле
```

Хороший коммит — маленький и про одно дело, а сообщение отвечает на вопрос «что и зачем сделано».

```flow
Рабочая папка | правишь файлы, `git status` показывает изменения
git add | выбранные правки попадают в индекс
git commit | индекс превращается в коммит в локальной истории
git push | коммиты уезжают в удалённый репозиторий на GitHub
Pull Request | коллеги смотрят изменения и сливают ветку
```

## Как git хранит историю

Внутри git всё строится на трёх идеях. Содержимое хранится под **хешем** от этого содержимого. Коммит — это снимок плюс ссылка на **родителя**. Ветка — просто имя, указывающее на коммит. Смоделируем это на чистом Python:

```python
import hashlib

def object_hash(content: str) -> str:
    data = f"blob {len(content)}\0{content}".encode()
    return hashlib.sha1(data).hexdigest()

a = object_hash("print('hello')\n")
b = object_hash("print('hello')\n")
c = object_hash("print('hello!')\n")
print(a)
print("одинаковое содержимое → одинаковый хеш:", a == b)
print("любая правка → другой хеш:", a != c)
```

Настоящий git считает хеш именно так: заголовок `blob <размер>`, нулевой байт и содержимое. Результат совпадёт с `git hash-object`.

## Коммиты как цепочка

Каждый коммит хранит снимок файлов, сообщение и хеш родителя. Поэтому история — связный список, а подделать старый коммит, не изменив все последующие хеши, нельзя.

```python
import hashlib, json

commits = {}

def commit(files, message, parent=None):
    body = {"files": files, "message": message, "parent": parent}
    h = hashlib.sha1(json.dumps(body, sort_keys=True).encode()).hexdigest()[:7]
    commits[h] = body
    return h

c1 = commit({"app.py": "print(1)\n"}, "Первый коммит")
c2 = commit({"app.py": "print(1)\nprint(2)\n"}, "Печатаем двойку", parent=c1)
c3 = commit({"app.py": "print(1)\nprint(2)\n", "README": "Привет\n"}, "Добавил README", parent=c2)

def log(head):
    h = head
    while h:
        print(h, commits[h]["message"])
        h = commits[h]["parent"]

log(c3)
```

Команда `git log` делает ровно это: идёт от `HEAD` по ссылкам на родителей.

## Ветки и слияние

Ветка — движущаяся «закладка» на коммите. Создать ветку дёшево, поэтому для каждой задачи заводят свою:

```bash static
git switch -c fix-discount     # создать ветку и перейти в неё
# ...правки и коммиты...
git switch main
git merge fix-discount         # влить ветку в main
git branch -d fix-discount     # удалить ненужную ветку
```

```python
branches = {"main": "c3"}          # имя ветки → коммит
parents = {"c1": None, "c2": "c1", "c3": "c2", "c4": "c3", "c5": "c3"}

branches["feature"] = branches["main"]     # git switch -c feature
branches["feature"] = "c4"                 # коммит в feature
branches["main"] = "c5"                    # параллельно коммит в main

def ancestors(c):
    result = []
    while c:
        result.append(c)
        c = parents[c]
    return result

a = ancestors(branches["feature"])
b = ancestors(branches["main"])
base = next(c for c in a if c in b)
print("feature:", a)
print("main:   ", b)
print("общий предок:", base)
```

```predict
branches = {"main": "c3"}
branches["feature"] = branches["main"]
branches["main"] = "c5"
print(branches)
--- explain
Ветка — это всего лишь имя, которое хранит номер коммита. `feature` получила копию значения `"c3"`, а потом `main` перескочила на `"c5"`. Ветки больше не связаны: `{'main': 'c5', 'feature': 'c3'}`. Так и новый коммит в одной ветке не двигает другую.
```

Общий предок — основа для слияния. Если оба автора правили одни и те же строки, возникает **конфликт**, и git просит выбрать, какой вариант оставить.

```predict
files = {"a": "1"}
snapshot = files
files["a"] = "2"
saved = dict(files)
files["a"] = "3"
print(snapshot["a"], saved["a"])
--- explain
`snapshot = files` не копирует словарь, а даёт второе имя тому же объекту, поэтому `snapshot["a"]` видит последнюю правку: `3`. А `dict(files)` делает независимую копию в момент вызова, и в ней осталось `2`. Коммит обязан хранить копию, иначе история меняется вместе с рабочей папкой.
```

## Что показывает diff

`git diff` сравнивает два состояния файла построчно. В стандартной библиотеке для этого есть `difflib`:

```python
import difflib

old = """def total(prices):
    return sum(prices)
""".splitlines()

new = """def total(prices, discount=0):
    s = sum(prices)
    return s * (1 - discount)
""".splitlines()

for line in difflib.unified_diff(old, new, "a/shop.py", "b/shop.py", lineterm=""):
    print(line)
```

Строки с `-` удалены, с `+` добавлены. Именно это ты видишь в pull request.

## .gitignore

Не всё стоит хранить в истории: окружения, кэши, секреты. Для этого есть файл `.gitignore` в корне проекта:

```text static
.venv/
__pycache__/
*.pyc
.ruff_cache/
.mypy_cache/
dist/
.env
```

```python
import fnmatch

patterns = ["__pycache__/", "*.pyc", ".venv/", ".env"]
files = ["main.py", "main.pyc", ".env", "src/utils.py", ".venv/bin/python"]

def ignored(path):
    for p in patterns:
        if p.endswith("/"):
            if path.startswith(p) or f"/{p}" in path:
                return True
        elif fnmatch.fnmatch(path, p) or fnmatch.fnmatch(path.split("/")[-1], p):
            return True
    return False

for f in files:
    print(f"{f:20} {'игнор' if ignored(f) else 'в репозиторий'}")
```

```warn
Если секрет (пароль, токен API) попал в коммит, удаление файла следующим коммитом не спасает: он остаётся в истории. Считай такой ключ скомпрометированным и немедленно выпусти новый. Секреты храни в `.env`, добавленном в `.gitignore`.
```

## Работа с удалённым репозиторием

```bash static
git clone https://github.com/user/project.git
git switch -c feature/login
git add . && git commit -m "Форма входа"
git push -u origin feature/login   # отправить ветку на GitHub
# затем открыть Pull Request в браузере
git pull                           # забрать чужие изменения
```

Типичный рабочий процесс: ветка от `main` → коммиты → push → pull request → ревью → слияние.

```tip
Перед коммитом смотри `git status` и `git diff --staged`: так в историю не попадут случайные файлы и отладочные `print`.
```

```quiz
? Что такое ветка в git?
- Полная копия проекта в другой папке
+ Имя, указывающее на коммит; оно сдвигается вперёд с каждым новым коммитом
- Файл со списком изменений
> Поэтому ветки создаются мгновенно: копируются не файлы, а только ссылка на коммит.
```

```quiz
? Что произойдёт с хешем коммита, если изменить сообщение старого коммита?
- Ничего, хеш зависит только от файлов
+ Хеш изменится, а значит изменятся хеши всех последующих коммитов
- Git не позволит менять сообщения
> В хеш входят снимок, сообщение и хеш родителя. Каждый следующий коммит ссылается на хеш родителя, поэтому изменение вызывает цепную реакцию.
```

```quiz
? Что нужно сделать, чтобы папка `.venv/` не попадала в репозиторий?
- Удалить её перед каждым коммитом
- Добавить в `requirements.txt`
+ Добавить `.venv/` в файл `.gitignore`
> `.gitignore` перечисляет шаблоны путей, которые git не отслеживает. Окружение можно пересоздать из `pyproject.toml` и `uv.lock`.
```

```exercise
# Хеш содержимого
Напиши функцию `content_hash(text)`, которая возвращает SHA-1 в виде 40-символьной шестнадцатеричной строки для содержимого, посчитанного как в git: к байтам `blob <длина>` добавляется нулевой байт, затем сам текст в UTF-8. Длина считается в **байтах** после кодирования.
--- starter
import hashlib

def content_hash(text):
    pass
--- tests
assert content_hash("") == "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391", "Пустой файл: e69de29..."
assert content_hash("hello\n") == "ce013625030ba8dba906f756967f9e9ca394464a", "hello\\n → ce01362..."
assert content_hash("a") == content_hash("a"), "Одинаковое содержимое → одинаковый хеш"
assert content_hash("a") != content_hash("b"), "Разное содержимое → разный хеш"
assert len(content_hash("тест")) == 40, "Длина хеша 40 символов"
assert content_hash("я") != content_hash("a"), "Юникод тоже считается"
--- solution
import hashlib

def content_hash(text):
    data = text.encode("utf-8")
    header = f"blob {len(data)}".encode() + b"\0"
    return hashlib.sha1(header + data).hexdigest()
--- hint
Сначала `data = text.encode("utf-8")`. Заголовок: `b"blob " + str(len(data)).encode() + b"\0"`. Хешируй `заголовок + data` через `hashlib.sha1(...).hexdigest()`.
```

```exercise bug
# История, которая меняется задним числом
Функция `make_commit(history, message, files)` добавляет коммит в список `history` и возвращает его номер (с единицы). Каждый коммит хранит **полный снимок** файлов: файлы предыдущего коммита плюс переданные изменения. Старые коммиты менять нельзя, но сейчас правка нового коммита портит и прошлый. Найди ошибку.
--- starter
def make_commit(history, message, files):
    snapshot = history[-1]["files"] if history else {}
    snapshot.update(files)
    history.append({"message": message, "files": snapshot})
    return len(history)
--- tests
h = []
assert make_commit(h, "init", {"a.py": "1"}) == 1, "Первый коммит получает номер 1"
assert make_commit(h, "edit", {"a.py": "2", "b.py": "x"}) == 2, "Второй коммит получает номер 2"
assert h[0]["files"] == {"a.py": "1"}, "Первый коммит остался прежним: a.py = 1 и нет b.py"
assert h[1]["files"] == {"a.py": "2", "b.py": "x"}, "Второй коммит: новая версия a.py и b.py"
assert make_commit(h, "only b", {"b.py": "y"}) == 3, "Третий коммит получает номер 3"
assert h[2]["files"] == {"a.py": "2", "b.py": "y"}, "a.py унаследован от предыдущего коммита"
assert h[1]["files"]["b.py"] == "x", "Второй коммит не изменился"
assert h[0]["message"] == "init" and h[2]["message"] == "only b", "Сообщения сохранены"
--- solution
def make_commit(history, message, files):
    snapshot = dict(history[-1]["files"]) if history else {}
    snapshot.update(files)
    history.append({"message": message, "files": snapshot})
    return len(history)
--- hint
`snapshot` и `history[-1]["files"]` сейчас один и тот же словарь. Нужна независимая копия: `dict(...)`.
```

```exercise
# Мини-репозиторий
Напиши класс `Repo` с методами: `commit(message, files)` — создаёт коммит и возвращает его номер (первый коммит получает 1, затем 2, 3 и так далее); `log()` — список сообщений от нового коммита к старому; `get_file(name, number=None)` — содержимое файла в коммите с данным номером (по умолчанию в последнем). Каждый коммит хранит словарь файлов целиком, но в `commit` передают только изменённые файлы: остальные наследуются от родителя. Если файла нет в нужном коммите, верни `None`. Если коммитов нет, `log()` возвращает пустой список.
--- starter
class Repo:
    def __init__(self):
        pass

    def commit(self, message, files):
        pass

    def log(self):
        pass

    def get_file(self, name, number=None):
        pass
--- tests
r = Repo()
assert r.log() == [], "В пустом репозитории лог пуст"
assert r.get_file("a.py") is None, "Файла нет → None"
assert r.commit("init", {"a.py": "1"}) == 1, "Первый коммит получает номер 1"
assert r.commit("add b", {"b.py": "2"}) == 2, "Второй коммит — номер 2"
assert r.commit("edit a", {"a.py": "11"}) == 3, "Третий коммит — номер 3"
assert r.log() == ["edit a", "add b", "init"], "Лог идёт от нового к старому"
assert r.get_file("a.py") == "11", "По умолчанию читается последний коммит"
assert r.get_file("a.py", 1) == "1", "Старая версия файла доступна"
assert r.get_file("b.py", 1) is None, "В первом коммите b.py ещё не было"
assert r.get_file("b.py", 3) == "2", "Неизменённый файл наследуется от родителя"
files = {"x": "1"}
r2 = Repo()
r2.commit("one", files)
files["x"] = "changed"
assert r2.get_file("x") == "1", "Коммит не должен зависеть от словаря, который потом изменили"
--- solution
class Repo:
    def __init__(self):
        self._commits = []

    def commit(self, message, files):
        snapshot = dict(self._commits[-1]["files"]) if self._commits else {}
        snapshot.update(files)
        self._commits.append({"message": message, "files": snapshot})
        return len(self._commits)

    def log(self):
        return [c["message"] for c in reversed(self._commits)]

    def get_file(self, name, number=None):
        if not self._commits:
            return None
        if number is None:
            number = len(self._commits)
        return self._commits[number - 1]["files"].get(name)
--- hint
Храни список коммитов, каждый — словарь с `message` и полным снимком `files`. Новый снимок начни с копии предыдущего (`dict(...)`) и обнови переданными файлами. Номер коммита — индекс плюс один.
```

```exercise
# Журнал изменений
Напиши функцию `changelog(old, new)`, где `old` и `new` — многострочные тексты файла до и после правки. Верни словарь `{"added": [...], "removed": [...]}` со списками добавленных и удалённых **строк** (в порядке появления). Для этого используй `difflib.ndiff` или `unified_diff`. Строки без изменений не включай, пустые строки тоже игнорируй. Если тексты равны, оба списка пусты.
--- starter
import difflib

def changelog(old, new):
    pass
--- tests
old = "a = 1\nb = 2\nc = 3"
new = "a = 1\nb = 20\nc = 3\nd = 4"
r = changelog(old, new)
assert r["added"] == ["b = 20", "d = 4"], "added: b = 20 и d = 4 в порядке появления"
assert r["removed"] == ["b = 2"], "removed: b = 2"
assert changelog("x\ny", "x\ny") == {"added": [], "removed": []}, "Одинаковые тексты → пустые списки"
assert changelog("", "hello") == {"added": ["hello"], "removed": []}, "Из пустого файла всё добавлено"
assert changelog("hello", "") == {"added": [], "removed": ["hello"]}, "Всё удалено"
r2 = changelog("one\n\ntwo", "one\n\nthree")
assert r2 == {"added": ["three"], "removed": ["two"]}, "Пустые строки в результат не попадают"
--- solution
import difflib

def changelog(old, new):
    added, removed = [], []
    for line in difflib.ndiff(old.splitlines(), new.splitlines()):
        text = line[2:]
        if not text.strip():
            continue
        if line.startswith("+ "):
            added.append(text)
        elif line.startswith("- "):
            removed.append(text)
    return {"added": added, "removed": removed}
--- hint
`difflib.ndiff(a.splitlines(), b.splitlines())` выдаёт строки с префиксами `"+ "`, `"- "`, `"  "` и `"? "`. Нужны только первые два; сам текст строки начинается с третьего символа.
```
