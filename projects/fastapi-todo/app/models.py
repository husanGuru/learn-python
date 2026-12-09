"""ORM-модели SQLAlchemy 2.0 (стиль Mapped / mapped_column)."""

from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    # TODO (шаг 1): добавьте поля
    #   email          — str до 255 символов, уникальный, с индексом
    #   password_hash  — str до 255 символов
    #   created_at     — datetime с часовым поясом, по умолчанию «сейчас» (UTC)
    # и связь tasks — список задач пользователя (relationship, back_populates="owner")


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(primary_key=True)
    # TODO (шаг 1): добавьте поля
    #   title        — str до 200 символов, обязательное
    #   description  — str | None (длинный текст), необязательное
    #   done         — bool, по умолчанию False
    #   priority     — int, по умолчанию 2 (1 — низкий, 3 — высокий)
    #   created_at   — datetime с часовым поясом, по умолчанию «сейчас» (UTC)
    #   owner_id     — внешний ключ на users.id, обязательное
    # и связь owner — пользователь-владелец (relationship, back_populates="tasks")
