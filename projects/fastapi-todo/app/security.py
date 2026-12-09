"""Хеширование паролей (hashlib.pbkdf2_hmac) и JWT (PyJWT)."""

from datetime import timedelta

# TODO (шаг 4): понадобятся hashlib, hmac, secrets, jwt, datetime/UTC и настройки из app.config


def hash_password(password: str) -> str:
    """Вернуть строку вида 'pbkdf2_sha256$<итерации>$<соль в hex>$<хеш в hex>'.

    Соль — secrets.token_bytes(16), у каждого вызова своя.

    TODO (шаг 4)
    """
    raise NotImplementedError


def verify_password(password: str, password_hash: str) -> bool:
    """Проверить пароль по строке из hash_password. Сравнение — hmac.compare_digest.

    TODO (шаг 4)
    """
    raise NotImplementedError


def create_access_token(subject: str, expires_delta: timedelta | None = None) -> str:
    """JWT (HS256) с полями sub и exp. По умолчанию живёт ACCESS_TOKEN_EXPIRE_MINUTES минут.

    TODO (шаг 4)
    """
    raise NotImplementedError


def decode_token(token: str) -> str | None:
    """Вернуть sub из валидного токена. Для просроченного/испорченного — None (не исключение).

    TODO (шаг 4)
    """
    raise NotImplementedError
