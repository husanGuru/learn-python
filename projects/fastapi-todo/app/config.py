"""Настройки приложения. Значения можно переопределить переменными окружения."""

import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./todo.db")
# В продакшене SECRET_KEY обязательно задаётся через окружение!
SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-change-me-in-production-0123456789")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
