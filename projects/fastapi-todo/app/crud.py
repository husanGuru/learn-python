"""Функции работы с БД. Не знают про HTTP — только про сессию и модели."""

from sqlalchemy.orm import Session

from app.models import Task, User
from app.schemas import TaskCreate, TaskUpdate

# ---- Задачи (шаг 3) ----------------------------------------------------------------


def create_task(db: Session, owner_id: int, data: TaskCreate) -> Task:
    """Создать задачу для владельца owner_id и вернуть её (с заполненным id).

    TODO (шаг 3): Task(**data.model_dump(), owner_id=owner_id), add, commit, refresh.
    """
    raise NotImplementedError


def get_task(db: Session, task_id: int, owner_id: int) -> Task | None:
    """Вернуть задачу, только если она принадлежит owner_id; иначе None.

    TODO (шаг 3): select(Task).where(...) и db.scalar(...).
    """
    raise NotImplementedError


def list_tasks(db: Session, owner_id: int) -> list[Task]:
    """Все задачи владельца, отсортированные по id.

    TODO (шаг 3). В шаге 7 функция получит фильтры и пагинацию.
    """
    raise NotImplementedError


def update_task(db: Session, task: Task, data: TaskUpdate) -> Task:
    """Применить к задаче только переданные поля (model_dump(exclude_unset=True)).

    TODO (шаг 3)
    """
    raise NotImplementedError


def delete_task(db: Session, task: Task) -> None:
    """Удалить задачу.

    TODO (шаг 3)
    """
    raise NotImplementedError


# ---- Пользователи (шаг 4) ----------------------------------------------------------


def get_user_by_email(db: Session, email: str) -> User | None:
    """Найти пользователя по e-mail (регистр не важен: храните e-mail в нижнем регистре).

    TODO (шаг 4)
    """
    raise NotImplementedError


def create_user(db: Session, email: str, password_hash: str) -> User:
    """Создать пользователя. E-mail сохраняется в нижнем регистре.

    TODO (шаг 4)
    """
    raise NotImplementedError
