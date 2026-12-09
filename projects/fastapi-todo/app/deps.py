"""Общие зависимости FastAPI."""

from fastapi.security import OAuth2PasswordBearer

# Swagger UI (/docs) по этому адресу получает токен, когда вы нажимаете «Authorize»
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# TODO (шаг 5): напишите зависимость get_current_user(
#     token: Annotated[str, Depends(oauth2_scheme)],
#     db: Annotated[Session, Depends(get_db)],
# ) -> User
# Она декодирует токен, находит пользователя по id и при любой проблеме
# (нет токена, плохой/просроченный токен, пользователь удалён) отвечает 401
# с заголовком WWW-Authenticate: Bearer.
