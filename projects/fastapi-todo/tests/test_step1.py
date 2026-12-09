"""Шаг 1. Модели SQLAlchemy."""

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models import Task, User


def make_user(db, email="a@example.com"):
    user = User(email=email, password_hash="x")
    db.add(user)
    db.commit()
    return user


def test_user_fields(db):
    user = make_user(db)
    assert user.id is not None
    assert user.email == "a@example.com"
    assert user.created_at is not None


def test_email_unique(db):
    make_user(db)
    db.add(User(email="a@example.com", password_hash="y"))
    with pytest.raises(IntegrityError):
        db.commit()


def test_task_defaults(db):
    user = make_user(db)
    task = Task(title="Купить молоко", owner_id=user.id)
    db.add(task)
    db.commit()
    db.refresh(task)
    assert task.done is False
    assert task.priority == 2
    assert task.description is None
    assert task.created_at is not None


def test_task_requires_title_and_owner(db):
    db.add(Task(owner_id=1))
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()
    db.add(Task(title="без владельца"))
    with pytest.raises(IntegrityError):
        db.commit()


def test_relationships(db):
    user = make_user(db)
    task = Task(title="Связь", owner=user)
    db.add(task)
    db.commit()
    db.refresh(user)
    assert task.owner_id == user.id
    assert task.owner is user
    assert [t.title for t in user.tasks] == ["Связь"]


def test_title_is_stored(db):
    user = make_user(db)
    db.add(Task(title="Тест", description="Длинное описание", priority=3, owner_id=user.id))
    db.commit()
    task = db.scalar(select(Task))
    assert (task.title, task.description, task.priority) == ("Тест", "Длинное описание", 3)
