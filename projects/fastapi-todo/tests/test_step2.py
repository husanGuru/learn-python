"""Шаг 2. Схемы Pydantic."""

import pytest
from pydantic import ValidationError

from app.models import Task, User
from app.schemas import TaskCreate, TaskRead, TaskUpdate, Token, UserCreate, UserRead


def test_task_create_defaults():
    t = TaskCreate(title="Сделать дело")
    assert t.title == "Сделать дело"
    assert t.description is None
    assert t.priority == 2


def test_task_create_strips_title():
    assert TaskCreate(title="  дело  ").title == "дело"


@pytest.mark.parametrize("title", ["", "   ", "x" * 201])
def test_task_create_bad_title(title):
    with pytest.raises(ValidationError):
        TaskCreate(title=title)


@pytest.mark.parametrize("priority", [0, 4, -1])
def test_task_create_bad_priority(priority):
    with pytest.raises(ValidationError):
        TaskCreate(title="ok", priority=priority)


def test_task_update_is_partial():
    upd = TaskUpdate(done=True)
    assert upd.model_dump(exclude_unset=True) == {"done": True}
    assert TaskUpdate().model_dump(exclude_unset=True) == {}


def test_task_update_allows_clearing_description():
    upd = TaskUpdate(description=None)
    assert upd.model_dump(exclude_unset=True) == {"description": None}


@pytest.mark.parametrize("field", ["title", "done", "priority"])
def test_task_update_null_forbidden(field):
    with pytest.raises(ValidationError):
        TaskUpdate.model_validate({field: None})


def test_task_update_validates_values():
    with pytest.raises(ValidationError):
        TaskUpdate(priority=10)
    with pytest.raises(ValidationError):
        TaskUpdate(title="")


def test_user_create_validation():
    u = UserCreate(email="a@example.com", password="12345678")
    assert u.email == "a@example.com"
    with pytest.raises(ValidationError):
        UserCreate(email="not-an-email", password="12345678")
    with pytest.raises(ValidationError):
        UserCreate(email="a@example.com", password="short")


def test_user_read_from_orm_hides_password():
    user = User(id=1, email="a@example.com", password_hash="secret-hash")
    data = UserRead.model_validate(user).model_dump()
    assert data == {"id": 1, "email": "a@example.com"}


def test_task_read_from_orm():
    from datetime import UTC, datetime

    now = datetime.now(UTC)
    task = Task(
        id=5, title="t", description=None, done=False, priority=1, created_at=now, owner_id=3
    )
    data = TaskRead.model_validate(task).model_dump()
    assert data == {
        "id": 5,
        "title": "t",
        "description": None,
        "done": False,
        "priority": 1,
        "created_at": now,
        "owner_id": 3,
    }


def test_token_schema():
    assert Token(access_token="abc", token_type="bearer").token_type == "bearer"
