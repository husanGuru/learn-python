"""Pydantic v2: схемы входных и выходных данных API."""

from pydantic import BaseModel

# TODO (шаг 2): опишите схемы. Требования — в README и в tests/test_step2.py.
#
#   UserCreate  — email (EmailStr), password (8..128 символов)
#   UserRead    — id, email; создаётся из ORM-объекта (from_attributes); пароля тут нет!
#   Token       — access_token, token_type
#   TaskCreate  — title (1..200, пробелы по краям обрезаются), description (необязательно),
#                 priority (1..3, по умолчанию 2)
#   TaskUpdate  — все поля необязательные: title, description, done, priority;
#                 явный null для title/done/priority запрещён
#   TaskRead    — id, title, description, done, priority, created_at, owner_id;
#                 создаётся из ORM-объекта


class UserCreate(BaseModel):
    pass


class UserRead(BaseModel):
    pass


class Token(BaseModel):
    pass


class TaskCreate(BaseModel):
    pass


class TaskUpdate(BaseModel):
    pass


class TaskRead(BaseModel):
    pass
