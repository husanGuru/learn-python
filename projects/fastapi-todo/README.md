---
title: API задач на FastAPI
track: fastapi
level: Средний
hours: 5–7
description: REST API списка задач с SQLAlchemy 2.0, Pydantic v2, JWT-входом, фильтрами и пагинацией — с тестами и CI.
---

# API задач на FastAPI

## Что получится

Рабочий REST API «менеджер задач»:

- регистрация и вход, токен JWT;
- CRUD задач на SQLAlchemy 2.0 + SQLite;
- схемы Pydantic v2 и автодокументация Swagger (`/docs`);
- зависимости через `Depends` (в том числе с `yield` для сессии БД);
- каждый видит только **свои** задачи;
- фильтры (`done`, `priority`, `q`) и пагинация (`limit`, `offset`, заголовок `X-Total-Count`);
- автоматические тесты и зелёный CI на GitHub.

Проект опирается на уроки трека «FastAPI»: Pydantic-модели, параметры и тело запроса, зависимости, базы данных и SQLAlchemy, авторизация OAuth2 и JWT, тестирование API.

## Что нужно

- Python 3.13
- [uv](https://docs.astral.sh/uv/) — менеджер пакетов и окружений
- Git и аккаунт на GitHub (для последнего раздела)

## Установка

Распакуйте архив, перейдите в папку проекта и выполните:

```bash
uv sync
uv run pytest
```

`uv sync` создаст виртуальное окружение `.venv` и поставит зависимости. Сразу после установки тесты **падают** — это нормально: ваша задача — шаг за шагом сделать их зелёными. Тест `tests/test_smoke.py` проходит с самого начала: он проверяет, что каркас приложения запускается.

Структура проекта:

```text
app/
  config.py        настройки (БД, секрет, срок жизни токена)
  database.py      движок, сессия, Base, get_db
  models.py        модели SQLAlchemy              <- шаг 1
  schemas.py       схемы Pydantic                 <- шаг 2
  crud.py          работа с БД                    <- шаги 3, 4, 7
  security.py      хеш пароля и JWT               <- шаг 4
  deps.py          get_current_user               <- шаг 5
  routers/auth.py  регистрация и вход             <- шаг 4
  routers/tasks.py эндпоинты задач                <- шаги 5-7
  main.py          сборка приложения
tests/             по файлу тестов на шаг
```

Везде, где надо писать код, оставлены комментарии `TODO`. Файлы в `tests/` менять не нужно.

## Шаг 1. Модели SQLAlchemy

**Файл:** `app/models.py`

Опишите поля моделей `User` и `Task` в стиле SQLAlchemy 2.0 (`Mapped[...]` и `mapped_column`). Список полей — в комментариях `TODO`. Не забудьте связь `User.tasks` ↔ `Task.owner` через `relationship(back_populates=...)`, уникальность e-mail и значения по умолчанию.

Подсказка: для времени используйте `DateTime(timezone=True)` и функцию, которая возвращает `datetime.now(UTC)` (передайте саму функцию в `default=`, не вызывайте её).

Тесты: `uv run pytest tests/test_step1.py`

- [ ] модель `User` с полями `email`, `password_hash`, `created_at`
- [ ] модель `Task` с полями `title`, `description`, `done`, `priority`, `created_at`, `owner_id`
- [ ] связь между пользователем и задачами работает в обе стороны
- [ ] тесты шага 1 зелёные

## Шаг 2. Схемы Pydantic v2

**Файл:** `app/schemas.py`

Опишите схемы `UserCreate`, `UserRead`, `Token`, `TaskCreate`, `TaskUpdate`, `TaskRead`. Что пригодится:

- `EmailStr`, `Field(min_length=..., ge=..., le=...)`, `StringConstraints(strip_whitespace=True)`;
- `ConfigDict(from_attributes=True)` — чтобы собирать схему из ORM-объекта;
- в `TaskUpdate` все поля необязательные, но явный `null` для `title`, `done`, `priority` недопустим (`field_validator`). Для `description` `null` разрешён — так можно очистить описание.

В `UserRead` не должно быть пароля или хеша: утечка секретов через ответ API — классическая ошибка.

Тесты: `uv run pytest tests/test_step2.py`

- [ ] `TaskCreate` обрезает пробелы в заголовке и проверяет длину и приоритет
- [ ] `TaskUpdate` допускает частичное обновление
- [ ] `UserRead` и `TaskRead` создаются из ORM-объектов
- [ ] тесты шага 2 зелёные

## Шаг 3. Зависимость `get_db` и CRUD-функции

**Файлы:** `app/database.py`, `app/crud.py`

1. В `get_db` создайте сессию через `SessionLocal()`, отдайте её через `yield` и закройте в `finally`. Эту функцию FastAPI будет вызывать как зависимость (`Depends(get_db)`): код до `yield` выполняется перед обработчиком, после — когда ответ готов.
2. В `crud.py` реализуйте `create_task`, `get_task`, `list_tasks`, `update_task`, `delete_task`. Эти функции ничего не знают про HTTP — только про сессию и модели. В `update_task` используйте `data.model_dump(exclude_unset=True)`: так обновятся только переданные поля.

Тесты: `uv run pytest tests/test_step3.py`

- [ ] `get_db` отдаёт сессию и закрывает её, даже если в обработчике было исключение
- [ ] `get_task` возвращает задачу только её владельцу
- [ ] `list_tasks` возвращает только задачи владельца, отсортированные по `id`
- [ ] тесты шага 3 зелёные

## Шаг 4. Пароли, JWT, регистрация и вход

**Файлы:** `app/security.py`, `app/crud.py` (функции пользователей), `app/routers/auth.py`

1. `security.py`: `hash_password` и `verify_password` на `hashlib.pbkdf2_hmac("sha256", ...)` со случайной солью; формат строки — `pbkdf2_sha256$<итерации>$<соль hex>$<хеш hex>`. Сравнивайте хеши через `hmac.compare_digest`. Затем `create_access_token` и `decode_token` на PyJWT (алгоритм и ключ — в `app/config.py`).
2. `crud.py`: `get_user_by_email` и `create_user` (e-mail приводите к нижнему регистру).
3. `routers/auth.py`: `POST /auth/register` (201, при занятом e-mail — 409) и `POST /auth/login`. Вход принимает **форму** `OAuth2PasswordRequestForm` — тогда кнопка «Authorize» в Swagger UI работает «из коробки». Для неверного e-mail и неверного пароля отвечайте одинаково, чтобы не подсказывать, какие адреса зарегистрированы.

Тесты: `uv run pytest tests/test_step4.py`

- [ ] пароль нигде не хранится в открытом виде, у каждого хеша своя соль
- [ ] просроченный и подделанный токен даёт `None`, а не исключение
- [ ] регистрация: 201 / 409 / 422
- [ ] вход возвращает `{"access_token": ..., "token_type": "bearer"}`
- [ ] тесты шага 4 зелёные

## Шаг 5. Текущий пользователь, создание и список задач

**Файлы:** `app/deps.py`, `app/routers/tasks.py`

1. В `deps.py` напишите `get_current_user`: берёт токен из `oauth2_scheme`, сессию из `get_db`, находит пользователя. При любой проблеме — `HTTPException(401)` с заголовком `WWW-Authenticate: Bearer`. Удобно завести псевдонимы `CurrentUser = Annotated[User, Depends(get_current_user)]` и `DbSession = Annotated[Session, Depends(get_db)]`. Для поиска по id пригодится функция `crud.get_user` — добавьте её сами.
2. В `routers/tasks.py` замените заглушку на `POST /tasks` (201) и `GET /tasks`. Укажите `response_model`.

Тесты: `uv run pytest tests/test_step5.py`

- [ ] без токена, с плохим токеном, с просроченным токеном — 401
- [ ] токен несуществующего пользователя — 401
- [ ] задача создаётся с владельцем «текущий пользователь»
- [ ] список содержит только свои задачи
- [ ] тесты шага 5 зелёные

## Шаг 6. Одна задача: чтение, изменение, удаление

**Файл:** `app/routers/tasks.py`

Добавьте `GET /tasks/{task_id}`, `PATCH /tasks/{task_id}` и `DELETE /tasks/{task_id}` (204 без тела). Если задача не найдена **или принадлежит другому пользователю** — отвечайте 404: так вы не раскрываете, что чужая задача вообще существует. Повторяющийся код вынесите в небольшую функцию `_get_or_404`.

Тесты: `uv run pytest tests/test_step6.py`

- [ ] `GET` и `PATCH` работают для своих задач; `PATCH` меняет только переданные поля
- [ ] чужие задачи недоступны для чтения, изменения и удаления (404)
- [ ] `PATCH` с `{"title": null}` даёт 422
- [ ] тесты шага 6 зелёные

## Шаг 7. Фильтры и пагинация

**Файлы:** `app/crud.py`, `app/routers/tasks.py`

В `GET /tasks` добавьте query-параметры:

| параметр | смысл |
|---|---|
| `done` | `true` / `false` — только выполненные / невыполненные |
| `priority` | 1..3 |
| `q` | подстрока в заголовке без учёта регистра (`ilike`) |
| `limit` | 1..100, по умолчанию 20 (`Query(ge=1, le=100)`) |
| `offset` | от 0, по умолчанию 0 |

Расширьте `crud.list_tasks` фильтрами и `limit`/`offset`, добавьте `crud.count_tasks` с теми же фильтрами. В ответ добавьте заголовок `X-Total-Count` — общее число подходящих задач **до** пагинации (для этого в обработчик добавляется параметр `response: Response`). Порядок — по `id`, чтобы страницы не «прыгали».

Тесты: `uv run pytest tests/test_step7.py`, а затем весь набор: `uv run pytest`

- [ ] фильтры работают по отдельности и вместе
- [ ] фильтры не показывают чужие задачи
- [ ] `limit`, `offset` и их границы (422 за пределами)
- [ ] `X-Total-Count` учитывает фильтры
- [ ] `uv run pytest` и `uv run ruff check .` — без ошибок

## Как запустить сервер

```bash
uv run uvicorn app.main:app --reload
```

Откройте <http://127.0.0.1:8000/docs>: зарегистрируйтесь через `POST /auth/register`, нажмите «Authorize», введите e-mail в поле `username` и пароль — и пробуйте эндпоинты задач. Файл БД `todo.db` появится в папке проекта (он уже в `.gitignore`).

Секрет для подписи токенов задаётся переменной окружения `SECRET_KEY`. Значение по умолчанию подходит только для учёбы.

## Как залить на GitHub и увидеть зелёный CI

1. Создайте на GitHub пустой репозиторий (без README и `.gitignore`).
2. В папке проекта:

   ```bash
   git init
   git add .
   git commit -m "FastAPI: API задач"
   git branch -M main
   git remote add origin https://github.com/<ваш-логин>/<репозиторий>.git
   git push -u origin main
   ```

3. Откройте вкладку **Actions** репозитория: workflow «CI» установит Python 3.13 и зависимости, запустит `ruff check` и `pytest`. Зелёная галочка означает, что всё в порядке; красный крестик — откройте лог и посмотрите, какой тест или правило линтера не прошли.
4. По желанию добавьте в README значок статуса workflow (меню «⋯» на странице workflow → Create status badge).

## Что дальше

- Подключите Alembic и замените `create_all` миграциями.
- Перейдите на PostgreSQL (в `DATABASE_URL`) и запустите проект через Docker — см. урок «Деплой: uvicorn и Docker».
- Добавьте теги к задачам (связь «многие ко многим») и срок выполнения `due_date`.
- Сделайте refresh-токены и выход со всех устройств.
- Перепишите эндпоинты на `async def` и асинхронный SQLAlchemy (`AsyncSession`).
