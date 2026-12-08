# learn-python — заметки для агентов

- Курс полностью фронтендный (Vite + React + TS), Python работает в браузере через Pyodide.
- Формат уроков: **AUTHORING.md**. Карта курса: `src/course/curriculum.ts`. Уроки: `src/content/<track>/<slug>.md`.
- Перед коммитом: `npm run check:content` (обязательно) и `npm run build`. Для UI-изменений: `npm run build && python3 scripts/e2e.py`.
- Не трогай `public/pyodide` (генерируется из node_modules) и не коммить `dist/`, `screenshots/`.
- Ветка `main` деплоится на GitHub Pages через `.github/workflows/deploy.yml`.
