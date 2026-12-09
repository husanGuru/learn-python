---
title: Шпаргалка по FastAPI
---

## Первое приложение

```python static
from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def root():
    return {"message": "Привет"}

# fastapi dev main.py     (разработка)
# fastapi run main.py     (боевой режим)
```

- Декоратор `@app.get` регистрирует функцию как обработчик. В собственных декораторах не забывай возвращать исходную функцию.
- FastAPI это ASGI-приложение, принимает соединения сервер uvicorn.
- Документация бесплатно: `/docs` (Swagger), `/redoc`, `/openapi.json`.
- Результат-словарь автоматически превращается в JSON с кодом `200`.

## Pydantic v2

```python static
from pydantic import BaseModel, Field

class Product(BaseModel):
    name: str = Field(min_length=2)
    price: float = Field(gt=0)

p = Product.model_validate({"name": "Чай", "price": "99.5"})
print(p.model_dump())
```

- Типы приводятся мягко: `"99.5"` станет `99.5`; `"abc"` вызовет `ValidationError`.
- Ошибка собирает все проблемы сразу: `e.errors()` даёт `loc` и `msg`.
- v2: `model_dump`, `model_validate`, `@field_validator`; старые `.dict()` и `@validator` устарели.
- `gt`, `ge`, `lt`, `le` для чисел, `min_length`, `max_length`, `pattern` для строк.

## Path и query параметры

```python static
from typing import Annotated
from fastapi import Query

@app.get("/items/{item_id}")
def get_item(item_id: int, limit: Annotated[int, Query(ge=1, le=100)] = 10):
    return {"item_id": item_id, "limit": limit}
```

- Имя из пути это path-параметр, остальные простые типы — query; значение по умолчанию делает параметр необязательным.
- Неверный тип или нарушенное ограничение дают `422`, функция не вызывается.
- Конкретные маршруты объявляй раньше шаблонных: `/users/me` выше `/users/{id}`.
- Ограничения лучше писать через `Annotated[тип, Query(...)]`.

## Тело запроса и ответ

```python static
class UserIn(BaseModel):
    name: str
    password: str

class UserOut(BaseModel):
    id: int
    name: str

@app.post("/users", response_model=UserOut, status_code=201)
def create_user(user: UserIn):
    if user.name == "root":
        raise HTTPException(status_code=409, detail="Имя занято")
    return {"id": 1, **user.model_dump()}
```

- Аргумент-модель Pydantic читается из JSON-тела.
- `response_model` отсекает лишние поля (пароль не утечёт); то же можно записать аннотацией `-> UserOut`.
- Коды: `201` создано, `204` без тела, `404` нет ресурса, `422` плохая форма данных.
- `HTTPException(status_code, detail)` прерывает функцию и отдаёт `{"detail": ...}`.

## Зависимости

```python static
from collections.abc import Generator

def get_db() -> Generator[Session, None, None]:
    with SessionLocal() as db:
        yield db

DbDep = Annotated[Session, Depends(get_db)]

@app.get("/users/{user_id}")
def read_user(user_id: int, db: DbDep): ...
```

- `Depends` внедряет готовые значения: подключение, пользователя, пагинацию.
- Результат зависимости кэшируется в пределах одного запроса.
- Код после `yield` выполняется после обработки: закрывает ресурс, даже при ошибке.
- В тестах зависимости подменяют через `app.dependency_overrides[get_db] = fake_db`.

## SQLAlchemy 2.0

```python static
class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))

user = db.get(User, 1)
users = db.scalars(select(User).offset(0).limit(10)).all()
```

- Одна сессия на запрос: открывает зависимость с `yield`, закрывает после ответа.
- `commit()` фиксирует изменения, при ошибке `rollback()` откатывает всё.
- Модели входа (`UserCreate`) и выхода (`UserOut` с `from_attributes=True`) разделяй.
- Никакого SQL из строк пользователя: параметры (`?`) или `select(...).where(...)`; схему меняют миграциями Alembic.

## Авторизация и JWT

```python static
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]):
    payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
    ...
```

- В базе хранится хеш пароля с солью (Argon2, bcrypt), не сам пароль.
- JWT: `заголовок.данные.подпись`; данные читаются всеми, подпись защищает от подделки.
- В токене задают срок `exp` и всегда указывают `algorithms=[...]` при проверке.
- `401` значит «не знаю, кто ты», `403` — «знаю, но нельзя». Секрет читай из окружения.

## Тесты

```python static
from fastapi.testclient import TestClient

client = TestClient(app)

def test_not_found():
    response = client.get("/items/999")
    assert response.status_code == 404
```

- `TestClient` вызывает приложение без сети и сервера.
- Подмену зависимостей очищай: `app.dependency_overrides.clear()`, иначе она протечёт в другие тесты.
- Фикстура с `yield` даёт каждому тесту свежую базу и убирает за собой.
- Проверяй успех, `404`, `422`, `401/403` и граничные значения.

## Деплой

```bash static
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
docker build -t my-api .
docker run -p 8000:8000 -e SECRET_KEY=... my-api
```

- Цепочка: nginx (HTTPS) → uvicorn → приложение → база данных.
- `--reload` только для разработки; `--host 0.0.0.0` нужен, чтобы порт был виден снаружи контейнера.
- Настройки и секреты из окружения (`pydantic-settings`), `.env` не коммить.
- Добавь `/health` (код `503`, если база недоступна) и пиши логи в stdout.
