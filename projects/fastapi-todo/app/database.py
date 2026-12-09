"""Подключение к БД: движок, фабрика сессий, базовый класс моделей."""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import DATABASE_URL

# check_same_thread=False нужен SQLite, потому что FastAPI обрабатывает запросы в разных потоках
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    """Зависимость FastAPI: выдаёт сессию на время запроса и гарантированно закрывает её.

    TODO (шаг 3): создайте сессию через SessionLocal(), отдайте её через yield
    и закройте в блоке finally.
    """
    raise NotImplementedError("Шаг 3: реализуйте get_db")
