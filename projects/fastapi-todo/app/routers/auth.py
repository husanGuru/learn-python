"""Регистрация и вход."""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/auth", tags=["auth"])


# TODO (шаг 4): POST /auth/register
#   тело UserCreate, ответ UserRead, статус 201;
#   если e-mail занят — 409; пароль хранится только в виде хеша.
#
# TODO (шаг 4): POST /auth/login
#   форма OAuth2PasswordRequestForm (поля username и password; username — это e-mail),
#   ответ Token {"access_token": ..., "token_type": "bearer"};
#   неверный e-mail или пароль — 401 с одним и тем же сообщением.
#   В sub токена положите str(user.id).


@router.post("/register", status_code=501)
def register():
    raise HTTPException(status_code=501, detail="TODO: шаг 4")


@router.post("/login", status_code=501)
def login():
    raise HTTPException(status_code=501, detail="TODO: шаг 4")
