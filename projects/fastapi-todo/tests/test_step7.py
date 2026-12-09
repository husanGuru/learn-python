"""Шаг 7. Фильтры и пагинация в GET /tasks."""


def create(client, headers, title, **extra):
    r = client.post("/tasks", json={"title": title, **extra}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def titles(response):
    assert response.status_code == 200, response.text
    return [t["title"] for t in response.json()]


def test_filter_done(client, auth_headers):
    a = create(client, auth_headers, "one")
    create(client, auth_headers, "two")
    client.patch(f"/tasks/{a['id']}", json={"done": True}, headers=auth_headers)
    assert titles(client.get("/tasks?done=true", headers=auth_headers)) == ["one"]
    assert titles(client.get("/tasks?done=false", headers=auth_headers)) == ["two"]
    assert titles(client.get("/tasks", headers=auth_headers)) == ["one", "two"]


def test_filter_priority(client, auth_headers):
    create(client, auth_headers, "low", priority=1)
    create(client, auth_headers, "high", priority=3)
    assert titles(client.get("/tasks?priority=3", headers=auth_headers)) == ["high"]
    assert client.get("/tasks?priority=7", headers=auth_headers).status_code == 422


def test_search_q_case_insensitive(client, auth_headers):
    create(client, auth_headers, "Buy MILK")
    create(client, auth_headers, "Walk the dog")
    create(client, auth_headers, "milkshake recipe")
    assert titles(client.get("/tasks?q=milk", headers=auth_headers)) == [
        "Buy MILK",
        "milkshake recipe",
    ]


def test_filters_combine(client, auth_headers):
    a = create(client, auth_headers, "milk one", priority=3)
    create(client, auth_headers, "milk two", priority=1)
    create(client, auth_headers, "bread", priority=3)
    client.patch(f"/tasks/{a['id']}", json={"done": True}, headers=auth_headers)
    r = client.get("/tasks?q=milk&priority=3&done=true", headers=auth_headers)
    assert titles(r) == ["milk one"]


def test_filters_do_not_leak_foreign_tasks(client, auth_headers, other_headers):
    create(client, auth_headers, "milk mine")
    create(client, other_headers, "milk theirs")
    assert titles(client.get("/tasks?q=milk", headers=auth_headers)) == ["milk mine"]


def test_pagination(client, auth_headers):
    for i in range(25):
        create(client, auth_headers, f"task {i:02d}")
    first = client.get("/tasks", headers=auth_headers)
    assert len(first.json()) == 20  # limit по умолчанию
    page = client.get("/tasks?limit=5&offset=10", headers=auth_headers)
    assert titles(page) == [f"task {i:02d}" for i in range(10, 15)]
    tail = client.get("/tasks?limit=10&offset=20", headers=auth_headers)
    assert len(tail.json()) == 5


def test_total_count_header(client, auth_headers):
    for i in range(7):
        create(client, auth_headers, f"item {i}", priority=3 if i < 3 else 1)
    r = client.get("/tasks?limit=2", headers=auth_headers)
    assert r.headers["X-Total-Count"] == "7"
    assert len(r.json()) == 2
    r = client.get("/tasks?priority=3&limit=1", headers=auth_headers)
    assert r.headers["X-Total-Count"] == "3"
    assert len(r.json()) == 1


def test_pagination_bounds(client, auth_headers):
    assert client.get("/tasks?limit=0", headers=auth_headers).status_code == 422
    assert client.get("/tasks?limit=101", headers=auth_headers).status_code == 422
    assert client.get("/tasks?offset=-1", headers=auth_headers).status_code == 422
    assert client.get("/tasks?limit=100", headers=auth_headers).status_code == 200
