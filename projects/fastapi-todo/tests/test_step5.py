"""Шаг 5. get_current_user, создание и список задач."""

from datetime import timedelta

from app import security


def test_tasks_require_auth(client):
    assert client.get("/tasks").status_code == 401
    r = client.post("/tasks", json={"title": "x"})
    assert r.status_code == 401
    assert r.headers.get("www-authenticate", "").lower() == "bearer"


def test_invalid_token_is_401(client):
    r = client.get("/tasks", headers={"Authorization": "Bearer nonsense"})
    assert r.status_code == 401
    assert r.headers.get("www-authenticate", "").lower() == "bearer"


def test_expired_token_is_401(client, auth_headers):
    expired = security.create_access_token("1", expires_delta=timedelta(seconds=-1))
    r = client.get("/tasks", headers={"Authorization": f"Bearer {expired}"})
    assert r.status_code == 401


def test_token_of_missing_user_is_401(client):
    token = security.create_access_token("9999")
    assert client.get("/tasks", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_create_task(client, auth_headers):
    r = client.post(
        "/tasks",
        json={"title": "  Купить хлеб ", "description": "Бородинский", "priority": 3},
        headers=auth_headers,
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["title"] == "Купить хлеб"
    assert body["description"] == "Бородинский"
    assert body["priority"] == 3
    assert body["done"] is False
    assert isinstance(body["id"], int)
    assert isinstance(body["owner_id"], int)
    assert "created_at" in body


def test_create_task_validation(client, auth_headers):
    assert client.post("/tasks", json={"title": ""}, headers=auth_headers).status_code == 422
    assert client.post("/tasks", json={}, headers=auth_headers).status_code == 422
    assert (
        client.post("/tasks", json={"title": "ok", "priority": 9}, headers=auth_headers).status_code
        == 422
    )


def test_list_returns_only_own_tasks(client, auth_headers, other_headers):
    client.post("/tasks", json={"title": "A1"}, headers=auth_headers)
    client.post("/tasks", json={"title": "B1"}, headers=other_headers)
    client.post("/tasks", json={"title": "A2"}, headers=auth_headers)

    mine = client.get("/tasks", headers=auth_headers)
    assert mine.status_code == 200
    assert [t["title"] for t in mine.json()] == ["A1", "A2"]
    theirs = client.get("/tasks", headers=other_headers)
    assert [t["title"] for t in theirs.json()] == ["B1"]
