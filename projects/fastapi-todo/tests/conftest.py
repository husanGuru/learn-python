"""Общие фикстуры: тестовая БД в памяти и клиент FastAPI. Менять этот файл не нужно."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401  (регистрирует таблицы)
from app.database import Base, get_db
from app.main import app

PASSWORD = "secret-pass-1"


@pytest.fixture
def engine():
    # StaticPool: одна и та же in-memory БД для всех соединений теста
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def session_factory(engine):
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


@pytest.fixture
def db(session_factory):
    with session_factory() as session:
        yield session


@pytest.fixture
def client(session_factory):
    def override_get_db():
        session: Session = session_factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def make_headers(client):
    """Возвращает функцию: регистрирует пользователя, входит и отдаёт заголовок Authorization."""

    def _make(email: str = "alice@example.com", password: str = PASSWORD) -> dict[str, str]:
        r = client.post("/auth/register", json={"email": email, "password": password})
        assert r.status_code == 201, r.text
        r = client.post("/auth/login", data={"username": email, "password": password})
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    return _make


@pytest.fixture
def auth_headers(make_headers):
    return make_headers("alice@example.com")


@pytest.fixture
def other_headers(make_headers):
    return make_headers("bob@example.com")
