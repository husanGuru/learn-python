# learn python

Интерактивный курс Python, который целиком работает в браузере: от `print()` до Django, FastAPI, анализа данных, ML и AI.

- **Python прямо в браузере.** [Pyodide](https://pyodide.org) (CPython → WebAssembly) работает в Web Worker. Бэкенда нет.
- **Уроки в markdown** с живыми примерами, квизами и задачами с автопроверкой. Формат описан в [AUTHORING.md](AUTHORING.md).
- **Геймификация.** XP, уровни, серии дней, достижения и тепловая карта активности. Прогресс хранится в `localStorage`.
- **Стек.** Vite, React 19, TypeScript, CodeMirror 6, zustand.

## Запуск

```bash
npm install
npm run dev            # http://localhost:5173/learn-python/
npm run check:content  # прогоняет решения всех задач через настоящий Python
npm run build && npm run test:e2e   # браузерные тесты (Playwright + Chrome), скриншоты в screenshots/
```

## Деплой

При пуше в `main` GitHub Actions проверяет контент, собирает сайт и публикует его на GitHub Pages
(*Settings → Pages → Source: GitHub Actions*).

GitHub Pages для **приватного** репозитория доступен только на платном плане. Альтернатива — Cloudflare Pages
или Netlify: команда сборки `BASE=/ npm run build`, папка `dist`.

## Структура

```
src/course/curriculum.ts   карта всего курса (треки → модули → уроки)
src/content/<track>/*.md   уроки; урок появляется на сайте, как только создан его файл
src/py/                    Pyodide-воркер и Python-харнесс для запуска и проверки кода
src/store/                 прогресс, XP, достижения
scripts/check-content.ts   валидация уроков
scripts/e2e.py             браузерные смоук-тесты
```
