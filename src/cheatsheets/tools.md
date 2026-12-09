---
title: "Шпаргалка: инструменты разработчика"
---

Повторение трека за 5–10 минут: Python на компьютере, окружения, git, линтеры, ноутбуки, Docker и CI.

## Установка Python

```bash static
python --version        # Python 3.14.x (на macOS и Linux часто python3)
py -3.13 --version      # Windows: выбор версии через py launcher
python hello.py         # выполнить файл
python -m pip --version # -m запускает модуль именно этого Python
```

- Версия записывается как `МАЖОР.МИНОР.ПАТЧ`; сравнивай версии кортежами чисел, а не строками.
- На Windows при установке нужна галочка **Add python.exe to PATH**.
- «command not found» почти всегда значит, что Python не в `PATH`.
- Не ломай системный Python: проекты делай в виртуальных окружениях.

```python
import sys

print((3, 9) < (3, 10))
print("3.9" < "3.10")
print(sys.version_info >= (3, 10))
```

## Окружения, pip и uv

```bash static
python -m venv .venv                # создать окружение
source .venv/bin/activate           # macOS / Linux
.venv\Scripts\activate              # Windows (PowerShell)
python -m pip install requests
python -m pip freeze > requirements.txt

uv init my-app                      # новый проект
uv add requests                     # зависимость (создаёт .venv и uv.lock)
uv add --dev pytest                 # только для разработки
uv run main.py                      # запуск без активации
uv sync                             # собрать окружение по uv.lock
uv python install 3.14              # скачать нужный Python
```

- Одно окружение на проект, папку `.venv` не коммитят.
- В git идут `pyproject.toml` и `uv.lock`, а не `.venv`.
- `requests>=2.31,<3` значит «от 2.31 включительно и строго ниже 3».
- Ошибка `externally-managed-environment` — подсказка создать `.venv`, а не ставить в системный Python.

## Git

```bash static
git init                         # новый репозиторий
git status                       # что изменилось
git add main.py tests/           # в индекс
git commit -m "Добавил скидку"   # в историю
git log --oneline                # история коротко
git diff                         # правки, ещё не в индексе
git diff --staged                # правки в индексе

git switch -c fix-discount       # создать ветку и перейти
git switch main
git merge fix-discount           # влить ветку
git push -u origin fix-discount  # отправить ветку на GitHub
git pull                         # забрать чужие изменения
git restore main.py              # отбросить правки в файле
```

- Три зоны: рабочая папка, индекс, история.
- Ветка — просто имя, указывающее на коммит; создаются мгновенно.
- Коммит — снимок плюс хеш родителя, поэтому изменение старого коммита меняет все следующие.
- `.gitignore`: `.venv/`, `__pycache__/`, `.env`. Секрет в истории считается утёкшим: отзови и выпусти новый.
- Перед коммитом смотри `git status` и `git diff --staged`.

```python
import hashlib

def object_hash(text):
    data = text.encode()
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()

print(object_hash("") == "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391")
```

## ruff и mypy

```bash static
uv add --dev ruff mypy

uv run ruff check .          # линтер
uv run ruff check . --fix    # починить что можно
uv run ruff format .         # форматтер (замена black)
uv run mypy src/             # проверка типов
```

```toml static
[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP"]
ignore = ["E501"]

[tool.mypy]
strict = true
files = ["src"]
```

- Линтер читает дерево разбора (`ast`) и не запускает код.
- Частые коды: `F401` неиспользуемый импорт, `F841` неиспользуемая переменная, `F821` неопределённое имя, `E501` длинная строка.
- Аннотации не проверяются при запуске: ошибку покажет mypy или редактор.
- Внедряй `mypy --strict` постепенно, по модулям.

```python
import ast

tree = ast.parse("import os\nimport sys\nprint(sys.argv)")
imported = {a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
used = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
print(sorted(imported - used))
```

## Jupyter

```bash static
uv add --dev jupyterlab
uv run jupyter lab
jupyter nbconvert --to script nb.ipynb               # ноутбук в .py
jupyter nbconvert --clear-output --inplace nb.ipynb  # очистить вывод перед коммитом
```

- `.ipynb` — это JSON: `cells`, у каждой `cell_type`, `source` и `outputs`.
- Поле `source` — список строк (каждая уже с `\n`) или одна строка.
- Ячейки можно запускать в любом порядке, поэтому перед отправкой делай **Restart Kernel and Run All**.
- Магические команды `%timeit`, `%%timeit`, `!cmd` работают только в Jupyter; вне него есть модуль `timeit`.

```python
import json

nb = json.loads('{"cells": [{"cell_type": "code", "source": ["a = 1\\n", "b = 2"]}]}')
print("".join(nb["cells"][0]["source"]))
```

## Docker

```bash static
docker build -t myapp:1.0 .                  # собрать образ
docker run --rm -p 8000:8000 myapp:1.0       # запустить контейнер
docker ps                                    # работающие контейнеры
docker images                                # образы
docker compose up --build                    # поднять все сервисы
docker compose down                          # остановить и убрать
```

```dockerfile static
FROM python:3.14-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "main.py"]
```

- Образ — рецепт и файлы, контейнер — его запущенный экземпляр.
- Каждая инструкция даёт слой; изменился слой — пересобираются и все после него.
- Редко меняющееся (зависимости) ставь выше, код копируй ниже.
- `RUN` выполняется при сборке, `CMD` при старте контейнера.
- Рядом кладут `.dockerignore`; секреты передавай через переменные окружения, а `.env` не коммить.
- Внутри compose сервисы видят друг друга по имени: база доступна как `db:5432`.

## GitHub Actions (CI)

```yaml static
name: CI
on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.13"
      - run: pip install -r requirements.txt
      - run: pytest
```

- Файл лежит в `.github/workflows/`; `on` задаёт события, `jobs` задания, `steps` шаги по порядку.
- После первого упавшего шага остальные пропускаются, кроме тех, что с `if: always()`.
- Матрица `strategy.matrix` — декартово произведение: 2 системы на 3 версии Python дают 6 заданий.
- Токены храни в Secrets и подставляй через `${{ secrets.NAME }}`.
- Закрепляй версии действий (`@v4`, `@v5`), а не `@main`.
- Защита ветки `main` не даёт слить код без зелёного CI.
