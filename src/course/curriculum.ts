// The full map of the course. A lesson is "available" once its markdown file
// exists at src/content/<trackId>/<lessonSlug>.md — until then it shows as
// "скоро". Add new lessons by writing the file; keep this map as the plan.

export interface LessonRef {
  slug: string
  title: string
}
export interface Module {
  id: string
  title: string
  lessons: LessonRef[]
}
export interface Track {
  id: string
  title: string
  short: string
  description: string
  level: 'Новичок' | 'Средний' | 'Продвинутый'
  hue: number
  modules: Module[]
}

const L = (slug: string, title: string): LessonRef => ({ slug, title })

export const tracks: Track[] = [
  {
    id: 'basics',
    title: 'Основы Python',
    short: 'Основы',
    description: 'С нуля до уверенного владения языком: переменные, условия, циклы, коллекции, функции и ошибки.',
    level: 'Новичок',
    hue: 152,
    modules: [
      {
        id: 'start',
        title: 'Первые шаги',
        lessons: [
          L('intro', 'Что такое Python'),
          L('print', 'Первая программа: print()'),
          L('comments', 'Комментарии и стиль кода'),
        ],
      },
      {
        id: 'variables',
        title: 'Переменные и типы',
        lessons: [
          L('variables', 'Переменные'),
          L('numbers', 'Числа и арифметика'),
          L('strings', 'Строки'),
          L('string-methods', 'Методы строк'),
          L('fstrings', 'f-строки и форматирование'),
          L('type-conversion', 'Преобразование типов'),
          L('input', 'Ввод данных: input()'),
        ],
      },
      {
        id: 'logic',
        title: 'Логика и условия',
        lessons: [
          L('booleans', 'Логический тип и сравнения'),
          L('if-else', 'Условия: if, elif, else'),
          L('match', 'Сопоставление: match/case'),
        ],
      },
      {
        id: 'loops',
        title: 'Циклы',
        lessons: [
          L('while', 'Цикл while'),
          L('for-range', 'Цикл for и range()'),
          L('break-continue', 'break, continue и else у циклов'),
          L('nested-loops', 'Вложенные циклы'),
        ],
      },
      {
        id: 'collections',
        title: 'Коллекции',
        lessons: [
          L('lists', 'Списки'),
          L('list-methods', 'Методы списков'),
          L('slicing', 'Срезы'),
          L('tuples', 'Кортежи'),
          L('dicts', 'Словари'),
          L('sets', 'Множества'),
        ],
      },
      {
        id: 'functions',
        title: 'Функции',
        lessons: [
          L('functions', 'Свои функции'),
          L('args', 'Аргументы: позиционные, именованные, *args, **kwargs'),
          L('return', 'Возврат значений'),
          L('scope', 'Области видимости'),
          L('lambda', 'Лямбда-функции'),
          L('recursion', 'Рекурсия'),
        ],
      },
      {
        id: 'errors',
        title: 'Ошибки и исключения',
        lessons: [
          L('exceptions', 'Как читать ошибки'),
          L('try-except', 'try / except / finally'),
          L('raise', 'Свои исключения: raise'),
        ],
      },
      {
        id: 'modules',
        title: 'Модули и файлы',
        lessons: [
          L('imports', 'Импорт модулей'),
          L('stdlib-tour', 'Тур по стандартной библиотеке'),
          L('files', 'Работа с файлами'),
        ],
      },
      {
        id: 'projects',
        title: 'Мини-проекты',
        lessons: [L('project-guess', 'Проект: «Угадай число»'), L('project-todo', 'Проект: список дел')],
      },
    ],
  },
  {
    id: 'advanced',
    title: 'Продвинутый Python',
    short: 'Продвинутый',
    description: 'Питонический код, ООП, декораторы, генераторы, типизация, asyncio, тестирование и упаковка.',
    level: 'Средний',
    hue: 220,
    modules: [
      {
        id: 'pythonic',
        title: 'Питонический код',
        lessons: [
          L('comprehensions', 'Генераторы списков, словарей и множеств'),
          L('unpacking', 'Распаковка и звёздочки'),
          L('iterators', 'Итераторы и протокол итерации'),
          L('generators', 'Генераторы и yield'),
          L('itertools', 'itertools и ленивые вычисления'),
        ],
      },
      {
        id: 'functional',
        title: 'Функции глубже',
        lessons: [
          L('first-class', 'Функции как объекты'),
          L('closures', 'Замыкания'),
          L('decorators', 'Декораторы'),
          L('functools', 'functools: partial, lru_cache, wraps'),
        ],
      },
      {
        id: 'oop',
        title: 'ООП',
        lessons: [
          L('classes', 'Классы и объекты'),
          L('inheritance', 'Наследование и super()'),
          L('dunder', 'Магические методы'),
          L('properties', 'Свойства и инкапсуляция'),
          L('dataclasses', 'dataclasses'),
          L('protocols', 'ABC и протоколы'),
        ],
      },
      {
        id: 'internals',
        title: 'Под капотом и стандартная библиотека',
        lessons: [
          L('mutability', 'Объекты, ссылки и изменяемость'),
          L('context-managers', 'Контекстные менеджеры: with'),
          L('typing', 'Аннотации типов'),
          L('collections-module', 'collections: Counter, defaultdict, deque'),
          L('regex', 'Регулярные выражения'),
          L('datetime', 'Дата и время'),
          L('json-csv', 'JSON и CSV'),
        ],
      },
      {
        id: 'concurrency',
        title: 'Конкурентность',
        lessons: [L('threads-processes', 'Потоки, процессы и GIL'), L('asyncio', 'async / await и asyncio')],
      },
      {
        id: 'quality',
        title: 'Качество кода',
        lessons: [
          L('testing', 'Тестирование: pytest'),
          L('logging', 'Логирование'),
          L('debugging', 'Отладка'),
          L('packaging', 'Пакеты, venv, pip и uv'),
        ],
      },
    ],
  },
  {
    id: 'algorithms',
    title: 'Алгоритмы и структуры данных',
    short: 'Алгоритмы',
    description: 'Сложность, сортировки, поиск, деревья, графы, динамическое программирование и задачи с собеседований.',
    level: 'Средний',
    hue: 32,
    modules: [
      {
        id: 'foundations',
        title: 'Фундамент',
        lessons: [L('big-o', 'Сложность алгоритмов: O-нотация'), L('searching', 'Линейный и бинарный поиск'), L('sorting', 'Сортировки')],
      },
      {
        id: 'structures',
        title: 'Структуры данных',
        lessons: [
          L('stacks-queues', 'Стек и очередь'),
          L('hash-tables', 'Хеш-таблицы'),
          L('linked-lists', 'Связные списки'),
          L('trees', 'Деревья и BST'),
          L('heaps', 'Кучи и heapq'),
          L('graphs', 'Графы: BFS и DFS'),
        ],
      },
      {
        id: 'techniques',
        title: 'Техники',
        lessons: [
          L('two-pointers', 'Два указателя и скользящее окно'),
          L('dynamic-programming', 'Динамическое программирование'),
          L('interview', 'Разбор задач с собеседований'),
        ],
      },
    ],
  },
  {
    id: 'web',
    title: 'Веб, HTTP и базы данных',
    short: 'Веб и БД',
    description: 'Как работает веб, REST API, SQL на живой SQLite и идеи ORM — фундамент для Django и FastAPI.',
    level: 'Средний',
    hue: 280,
    modules: [
      {
        id: 'http',
        title: 'Веб',
        lessons: [L('http', 'Как устроен HTTP'), L('rest', 'REST API и JSON'), L('requests', 'HTTP-клиенты: requests и httpx')],
      },
      {
        id: 'sql',
        title: 'Базы данных',
        lessons: [
          L('sql-basics', 'SQL: SELECT, WHERE, ORDER BY'),
          L('sql-joins', 'JOIN и агрегаты'),
          L('sqlite3', 'sqlite3 из Python'),
          L('orm', 'Что такое ORM'),
        ],
      },
    ],
  },
  {
    id: 'django',
    title: 'Django',
    short: 'Django',
    description: 'Полноценный веб-фреймворк: модели и ORM, представления, шаблоны, формы, админка, auth и DRF.',
    level: 'Средний',
    hue: 160,
    modules: [
      {
        id: 'core',
        title: 'Ядро Django',
        lessons: [
          L('intro', 'Django и архитектура MVT'),
          L('project', 'Проект и приложения'),
          L('models', 'Модели и миграции'),
          L('orm-queries', 'Запросы через ORM'),
          L('views-urls', 'Представления и маршруты'),
          L('templates', 'Шаблоны'),
        ],
      },
      {
        id: 'features',
        title: 'Возможности',
        lessons: [L('forms', 'Формы и валидация'), L('admin', 'Админка'), L('auth', 'Пользователи и авторизация')],
      },
      {
        id: 'api',
        title: 'API и продакшн',
        lessons: [L('drf', 'Django REST Framework'), L('testing', 'Тесты в Django'), L('deploy', 'Деплой Django')],
      },
    ],
  },
  {
    id: 'fastapi',
    title: 'FastAPI',
    short: 'FastAPI',
    description: 'Современные асинхронные API: Pydantic, валидация, зависимости, БД, JWT-авторизация и тесты.',
    level: 'Средний',
    hue: 175,
    modules: [
      {
        id: 'basics',
        title: 'Основы',
        lessons: [
          L('intro', 'Знакомство с FastAPI'),
          L('pydantic', 'Pydantic-модели'),
          L('params', 'Path и query параметры'),
          L('body', 'Тело запроса и ответы'),
        ],
      },
      {
        id: 'pro',
        title: 'Продвинутое',
        lessons: [
          L('dependencies', 'Внедрение зависимостей'),
          L('database', 'Базы данных и SQLAlchemy'),
          L('auth', 'Авторизация: OAuth2 и JWT'),
          L('testing', 'Тестирование API'),
          L('deploy', 'Деплой: uvicorn и Docker'),
        ],
      },
    ],
  },
  {
    id: 'data',
    title: 'Анализ данных',
    short: 'Данные',
    description: 'NumPy, pandas и matplotlib прямо в браузере: чистка, группировки, визуализация и статистика.',
    level: 'Средний',
    hue: 200,
    modules: [
      {
        id: 'numpy',
        title: 'NumPy',
        lessons: [L('numpy-arrays', 'Массивы NumPy'), L('numpy-ops', 'Векторные операции и broadcasting')],
      },
      {
        id: 'pandas',
        title: 'pandas',
        lessons: [
          L('series-dataframe', 'Series и DataFrame'),
          L('selection', 'Выборка и фильтрация'),
          L('cleaning', 'Чистка данных'),
          L('groupby', 'Группировки и агрегаты'),
          L('merge', 'Объединение таблиц'),
        ],
      },
      {
        id: 'viz-stats',
        title: 'Визуализация и статистика',
        lessons: [L('matplotlib', 'Графики в matplotlib'), L('statistics', 'Описательная статистика'), L('eda-project', 'Проект: разведочный анализ')],
      },
    ],
  },
  {
    id: 'ml',
    title: 'Машинное обучение',
    short: 'ML',
    description: 'scikit-learn на практике: регрессия, классификация, метрики, деревья, кластеризация и пайплайны.',
    level: 'Продвинутый',
    hue: 330,
    modules: [
      {
        id: 'foundations',
        title: 'Основы ML',
        lessons: [
          L('intro', 'Что такое машинное обучение'),
          L('linear-regression', 'Линейная регрессия'),
          L('classification', 'Классификация'),
          L('train-test', 'Обучающая и тестовая выборки'),
          L('metrics', 'Метрики качества'),
        ],
      },
      {
        id: 'models',
        title: 'Модели и практика',
        lessons: [
          L('trees', 'Деревья решений и случайный лес'),
          L('clustering', 'Кластеризация'),
          L('features', 'Признаки и препроцессинг'),
          L('pipelines', 'Пайплайны и подбор гиперпараметров'),
          L('project', 'Проект: предсказание цен'),
        ],
      },
    ],
  },
  {
    id: 'ai',
    title: 'Нейросети и AI',
    short: 'AI',
    description: 'Нейросеть с нуля на NumPy, градиентный спуск, эмбеддинги, трансформеры, LLM API, RAG и агенты.',
    level: 'Продвинутый',
    hue: 260,
    modules: [
      {
        id: 'nn',
        title: 'Нейросети',
        lessons: [
          L('neuron', 'Нейрон и функции активации'),
          L('gradient-descent', 'Градиентный спуск'),
          L('nn-from-scratch', 'Нейросеть с нуля на NumPy'),
          L('pytorch', 'PyTorch: обзор'),
        ],
      },
      {
        id: 'llm',
        title: 'Языковые модели',
        lessons: [
          L('nlp-basics', 'Текст как данные: токенизация'),
          L('embeddings', 'Эмбеддинги и косинусное сходство'),
          L('transformers', 'Как работают трансформеры'),
          L('llm-api', 'Работа с LLM через API'),
          L('rag', 'RAG: поиск + генерация'),
          L('agents', 'AI-агенты и инструменты'),
        ],
      },
    ],
  },
  {
    id: 'tools',
    title: 'Инструменты разработчика',
    short: 'Инструменты',
    description: 'Всё вокруг кода: окружения, uv, git, ruff и mypy, Jupyter, Docker и CI.',
    level: 'Новичок',
    hue: 45,
    modules: [
      {
        id: 'env',
        title: 'Окружение',
        lessons: [
          L('install', 'Установка Python и редактора'),
          L('venv-uv', 'Виртуальные окружения, pip и uv'),
          L('git', 'Git для питониста'),
          L('linters', 'ruff, black и mypy'),
          L('jupyter', 'Jupyter-ноутбуки'),
          L('docker', 'Docker для Python'),
          L('ci', 'CI: GitHub Actions'),
        ],
      },
    ],
  },
]
