"""Шаг 3. Зависимость get_db (Depends + yield) и CRUD-функции."""

import pytest

from app import crud, database
from app.models import User
from app.schemas import TaskCreate, TaskUpdate


class TrackingSession:
    """Обёртка-«шпион»: запоминает, что сессию закрыли."""

    def __init__(self, inner):
        self.inner = inner
        self.closed = False

    def close(self):
        self.closed = True
        self.inner.close()

    def __getattr__(self, name):
        return getattr(self.inner, name)


def test_get_db_yields_and_closes(monkeypatch, session_factory):
    created = []

    def factory():
        s = TrackingSession(session_factory())
        created.append(s)
        return s

    monkeypatch.setattr(database, "SessionLocal", factory)
    gen = database.get_db()
    session = next(gen)
    assert session is created[0]
    assert not session.closed
    with pytest.raises(StopIteration):
        next(gen)
    assert session.closed


def test_get_db_closes_on_error(monkeypatch, session_factory):
    created = []

    def factory():
        s = TrackingSession(session_factory())
        created.append(s)
        return s

    monkeypatch.setattr(database, "SessionLocal", factory)
    gen = database.get_db()
    next(gen)
    with pytest.raises(RuntimeError):
        gen.throw(RuntimeError("boom"))
    assert created[0].closed


@pytest.fixture
def owners(db):
    users = [User(email=f"u{i}@example.com", password_hash="x") for i in (1, 2)]
    db.add_all(users)
    db.commit()
    return users


def test_create_task(db, owners):
    task = crud.create_task(db, owners[0].id, TaskCreate(title="Первая", priority=3))
    assert task.id is not None
    assert task.owner_id == owners[0].id
    assert task.title == "Первая"
    assert task.priority == 3
    assert task.done is False


def test_get_task_only_for_owner(db, owners):
    task = crud.create_task(db, owners[0].id, TaskCreate(title="Моя"))
    assert crud.get_task(db, task.id, owners[0].id).id == task.id
    assert crud.get_task(db, task.id, owners[1].id) is None
    assert crud.get_task(db, 9999, owners[0].id) is None


def test_list_tasks_own_only_sorted(db, owners):
    a = crud.create_task(db, owners[0].id, TaskCreate(title="A"))
    crud.create_task(db, owners[1].id, TaskCreate(title="чужая"))
    b = crud.create_task(db, owners[0].id, TaskCreate(title="B"))
    assert [t.id for t in crud.list_tasks(db, owners[0].id)] == [a.id, b.id]


def test_update_task_partial(db, owners):
    task = crud.create_task(
        db, owners[0].id, TaskCreate(title="Старое", description="описание", priority=1)
    )
    crud.update_task(db, task, TaskUpdate(done=True))
    db.refresh(task)
    assert task.done is True
    assert task.title == "Старое"
    assert task.description == "описание"
    crud.update_task(db, task, TaskUpdate(description=None))
    db.refresh(task)
    assert task.description is None
    assert task.title == "Старое"


def test_delete_task(db, owners):
    task = crud.create_task(db, owners[0].id, TaskCreate(title="Удалить"))
    crud.delete_task(db, task)
    assert crud.get_task(db, task.id, owners[0].id) is None
