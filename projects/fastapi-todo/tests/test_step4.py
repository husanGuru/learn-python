"""Шаг 4. Хеширование паролей, JWT, регистрация и вход."""

from datetime import timedelta

import jwt

from app import config, security
from app.models import User

# ---- security.py -------------------------------------------------------------------


def test_hash_password_is_salted_and_not_plain():
    h1 = security.hash_password("secret-pass-1")
    h2 = security.hash_password("secret-pass-1")
    assert h1 != h2
    assert "secret-pass-1" not in h1
    assert h1.startswith("pbkdf2_sha256$")
    assert len(h1.split("$")) == 4


def test_verify_password():
    h = security.hash_password("secret-pass-1")
    assert security.verify_password("secret-pass-1", h) is True
    assert security.verify_password("wrong", h) is False
    assert security.verify_password("secret-pass-1", "мусор") is False


def test_token_roundtrip_and_claims():
    token = security.create_access_token("42")
    assert security.decode_token(token) == "42"
    payload = jwt.decode(token, config.SECRET_KEY, algorithms=[config.ALGORITHM])
    assert payload["sub"] == "42"
    assert "exp" in payload


def test_expired_token_is_none():
    token = security.create_access_token("42", expires_delta=timedelta(seconds=-5))
    assert security.decode_token(token) is None


def test_bad_tokens_are_none():
    assert security.decode_token("garbage") is None
    token = security.create_access_token("42")
    assert security.decode_token(token + "x") is None
    foreign = jwt.encode(
        {"sub": "42"}, "another-secret-key-another-secret-key-0000", algorithm="HS256"
    )
    assert security.decode_token(foreign) is None


# ---- /auth/register ----------------------------------------------------------------


def test_register_ok(client, db):
    r = client.post(
        "/auth/register", json={"email": "new@example.com", "password": "secret-pass-1"}
    )
    assert r.status_code == 201
    body = r.json()
    assert body["email"] == "new@example.com"
    assert isinstance(body["id"], int)
    assert "password" not in body and "password_hash" not in body
    user = db.query(User).one()
    assert user.password_hash != "secret-pass-1"
    assert security.verify_password("secret-pass-1", user.password_hash)


def test_register_duplicate_is_409(client):
    payload = {"email": "dup@example.com", "password": "secret-pass-1"}
    assert client.post("/auth/register", json=payload).status_code == 201
    assert client.post("/auth/register", json=payload).status_code == 409
    payload["email"] = "DUP@example.com"
    assert client.post("/auth/register", json=payload).status_code == 409


def test_register_validation(client):
    assert (
        client.post(
            "/auth/register", json={"email": "bad", "password": "secret-pass-1"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/auth/register", json={"email": "a@example.com", "password": "short"}
        ).status_code
        == 422
    )


# ---- /auth/login -------------------------------------------------------------------


def test_login_ok(client, db):
    client.post("/auth/register", json={"email": "a@example.com", "password": "secret-pass-1"})
    r = client.post("/auth/login", data={"username": "a@example.com", "password": "secret-pass-1"})
    assert r.status_code == 200
    body = r.json()
    assert body["token_type"] == "bearer"
    user = db.query(User).one()
    assert security.decode_token(body["access_token"]) == str(user.id)


def test_login_email_case_insensitive(client):
    client.post("/auth/register", json={"email": "Alice@Example.com", "password": "secret-pass-1"})
    r = client.post(
        "/auth/login", data={"username": "ALICE@example.com", "password": "secret-pass-1"}
    )
    assert r.status_code == 200


def test_login_wrong_credentials_same_answer(client):
    client.post("/auth/register", json={"email": "a@example.com", "password": "secret-pass-1"})
    wrong_pass = client.post(
        "/auth/login", data={"username": "a@example.com", "password": "nope-nope"}
    )
    no_user = client.post(
        "/auth/login", data={"username": "zzz@example.com", "password": "nope-nope"}
    )
    assert wrong_pass.status_code == 401
    assert no_user.status_code == 401
    assert wrong_pass.json() == no_user.json()
