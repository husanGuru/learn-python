"""Точка входа: сборка приложения FastAPI."""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import models  # noqa: F401  (импорт регистрирует таблицы в Base.metadata)
from app.database import Base, engine
from app.routers import auth, tasks


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Для учебного проекта таблицы создаём при старте. В реальных проектах — миграции (Alembic).
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="API задач", version="0.1.0", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(tasks.router)


@app.get("/health", tags=["service"])
def health() -> dict[str, str]:
    return {"status": "ok"}
