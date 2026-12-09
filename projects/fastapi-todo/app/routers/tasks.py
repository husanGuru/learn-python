"""Эндпоинты задач. Все требуют авторизации, пользователь видит только свои задачи."""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/tasks", tags=["tasks"])


# TODO (шаг 5): POST /tasks   — создать задачу (TaskCreate -> TaskRead, статус 201)
# TODO (шаг 5): GET  /tasks   — список своих задач (list[TaskRead])
# TODO (шаг 6): GET    /tasks/{task_id} — одна задача; чужая или несуществующая — 404
# TODO (шаг 6): PATCH  /tasks/{task_id} — частичное обновление (TaskUpdate)
# TODO (шаг 6): DELETE /tasks/{task_id} — удаление, ответ 204 без тела
# TODO (шаг 7): в GET /tasks добавьте фильтры done, priority, q и пагинацию limit/offset
#               + заголовок X-Total-Count
#
# Подсказка: у всех обработчиков одни и те же зависимости — db и current_user.
# Объявите их через Annotated, чтобы не повторять Depends(...) в каждой функции.


@router.get("")
def list_my_tasks():
    raise HTTPException(status_code=501, detail="TODO: шаг 5")
