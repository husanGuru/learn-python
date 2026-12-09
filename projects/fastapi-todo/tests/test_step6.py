"""Шаг 6. Одна задача: чтение, обновление, удаление. Чужие задачи недоступны."""


def create(client, headers, title="Задача", **extra):
    r = client.post("/tasks", json={"title": title, **extra}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def test_get_own_task(client, auth_headers):
    task = create(client, auth_headers, "Моя")
    r = client.get(f"/tasks/{task['id']}", headers=auth_headers)
    assert r.status_code == 200
    assert r.json() == task


def test_get_missing_task_404(client, auth_headers):
    assert client.get("/tasks/9999", headers=auth_headers).status_code == 404


def test_get_foreign_task_is_404(client, auth_headers, other_headers):
    task = create(client, auth_headers)
    assert client.get(f"/tasks/{task['id']}", headers=other_headers).status_code == 404


def test_patch_partial(client, auth_headers):
    task = create(client, auth_headers, "Старое", description="описание", priority=1)
    r = client.patch(f"/tasks/{task['id']}", json={"done": True}, headers=auth_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["done"] is True
    assert body["title"] == "Старое"
    assert body["description"] == "описание"
    assert body["priority"] == 1


def test_patch_can_clear_description(client, auth_headers):
    task = create(client, auth_headers, description="что-то")
    r = client.patch(f"/tasks/{task['id']}", json={"description": None}, headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["description"] is None


def test_patch_null_title_is_422(client, auth_headers):
    task = create(client, auth_headers)
    r = client.patch(f"/tasks/{task['id']}", json={"title": None}, headers=auth_headers)
    assert r.status_code == 422


def test_patch_foreign_task_is_404_and_unchanged(client, auth_headers, other_headers):
    task = create(client, auth_headers, "Чужая")
    r = client.patch(f"/tasks/{task['id']}", json={"title": "Взлом"}, headers=other_headers)
    assert r.status_code == 404
    assert client.get(f"/tasks/{task['id']}", headers=auth_headers).json()["title"] == "Чужая"


def test_delete_own_task(client, auth_headers):
    task = create(client, auth_headers)
    r = client.delete(f"/tasks/{task['id']}", headers=auth_headers)
    assert r.status_code == 204
    assert r.content == b""
    assert client.get(f"/tasks/{task['id']}", headers=auth_headers).status_code == 404


def test_delete_foreign_task_is_404(client, auth_headers, other_headers):
    task = create(client, auth_headers)
    assert client.delete(f"/tasks/{task['id']}", headers=other_headers).status_code == 404
    assert client.get(f"/tasks/{task['id']}", headers=auth_headers).status_code == 200


def test_task_endpoints_require_auth(client, auth_headers):
    task = create(client, auth_headers)
    url = f"/tasks/{task['id']}"
    assert client.get(url).status_code == 401
    assert client.patch(url, json={"done": True}).status_code == 401
    assert client.delete(url).status_code == 401
