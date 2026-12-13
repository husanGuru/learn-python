"""Browser smoke test (Playwright + Chrome).

Builds nothing — expects `npm run build` first. Serves dist/ under /learn-python/,
walks the main flows and saves screenshots to screenshots/.

    python3 scripts/e2e.py            # all checks
    python3 scripts/e2e.py basics/print   # also open a specific lesson
"""
import http.server, socketserver, threading, functools, sys, os, shutil, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
SHOTS = ROOT / "screenshots"
BASE = "/learn-python/"
PORT = 0

# Serve dist/ at /learn-python/ exactly like GitHub Pages does.
serve_root = Path(tempfile.mkdtemp())
os.symlink(DIST, serve_root / BASE.strip("/"))


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript", ".wasm": "application/wasm"}

    def log_message(self, *a):
        pass


socketserver.ThreadingTCPServer.allow_reuse_address = True
httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=str(serve_root)))
httpd.daemon_threads = True
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{httpd.server_address[1]}{BASE}"

SHOTS.mkdir(exist_ok=True)
errors: list[str] = []
failures: list[str] = []


def step(name, fn):
    try:
        fn()
        print(f"  ✓ {name}")
    except Exception as e:  # noqa: BLE001
        failures.append(f"{name}: {e}")
        print(f"  ✗ {name}: {str(e).splitlines()[0]}")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("google-chrome") or None, args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 1366, "height": 900})
    page = ctx.new_page()
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.on("pageerror", lambda e: errors.append(str(e)))
    # Block the Pyodide package CDN in tests; core Python is served locally.
    page.route("**/cdn.jsdelivr.net/**", lambda r: r.abort())

    print("Главная")
    def home():
        page.goto(URL)
        expect(page.locator("h1")).to_contain_text("Python")
        expect(page.locator("[data-testid=track-basics]")).to_be_visible()
        page.screenshot(path=SHOTS / "home.png", full_page=True)
    step("главная открывается", home)

    print("Трек")
    def track():
        page.click("[data-testid=track-basics]")
        expect(page.locator("h1")).to_have_text("Основы Python")
        page.screenshot(path=SHOTS / "track.png", full_page=True)
    step("страница трека", track)

    print("Урок print()")
    def lesson_open():
        page.goto(URL + "#/t/basics/print")
        expect(page.locator(".lesson-head h1")).to_contain_text("print")
    step("урок открывается", lesson_open)

    def run_snippet():
        first = page.locator(".code.runnable").first
        first.locator("[data-testid=run]").click()
        expect(first.locator(".output-text")).to_contain_text("Привет, мир!", timeout=60000)
    step("запуск примера → вывод", run_snippet)

    def error_snippet():
        block = page.locator(".code.runnable").filter(has_text='print("Привет, мир!)')
        block.locator("[data-testid=run]").click()
        expect(block.locator(".output-error")).to_contain_text("SyntaxError", timeout=20000)
    step("ошибка показывается понятно", error_snippet)

    def quiz():
        q = page.locator("[data-testid=quiz]").first
        q.locator(".quiz-opt").first.click()  # wrong
        expect(q.locator(".quiz-opt.wrong")).to_have_count(1)
        q.locator(".quiz-opt").nth(1).click()  # right
        expect(q.locator(".quiz-opt.right")).to_have_count(1)
        expect(q.locator(".quiz-explain")).to_be_visible()
    step("квиз: неверный → верный ответ", quiz)

    def exercise_fail_then_pass():
        ex = page.locator("[data-testid=exercise]").first
        ex.locator("[data-testid=check]").click()
        expect(ex.locator(".tests li.bad").first).to_be_visible(timeout=20000)
        editor = ex.locator(".cm-content")
        editor.click()
        page.keyboard.press("Control+A")
        page.keyboard.type('print("Привет, Python!")')
        ex.locator("[data-testid=check]").click()
        expect(ex.locator(".ex-success")).to_be_visible(timeout=20000)
        expect(ex.locator(".badge-done")).to_be_visible()
    step("задача: провал → решение → засчитано", exercise_fail_then_pass)

    def ctrl_enter():
        ex = page.locator("[data-testid=exercise]").nth(1)
        ex.locator(".cm-content").click()
        page.keyboard.press("Control+A")
        page.keyboard.type('print("*")\nprint("**")\nprint("***")')
        page.keyboard.press("Control+Enter")
        expect(ex.locator(".ex-success")).to_be_visible(timeout=20000)
    step("Ctrl+Enter проверяет задачу", ctrl_enter)

    def progress_persisted():
        page.reload()
        expect(page.locator("[data-testid=exercise]").first.locator(".badge-done")).to_be_visible()
        page.screenshot(path=SHOTS / "lesson.png", full_page=True)
    step("прогресс сохраняется после перезагрузки", progress_persisted)

    def infinite_loop_stop():
        page.goto(URL + "#/playground")
        expect(page.locator("[data-testid=py-status]")).to_have_attribute("data-status", "ready", timeout=60000)
        page.locator(".cm-content").click()
        page.keyboard.press("Control+A")
        page.keyboard.type("while True:\n    pass")
        page.locator("[data-testid=run]").click()
        page.wait_for_timeout(1500)
        page.get_by_role("button", name="Стоп").first.click()
        expect(page.locator(".output-error")).to_contain_text("остановлено", timeout=10000)
        page.locator(".cm-content").click()
        page.keyboard.press("Control+A")
        page.keyboard.type("print(sum(range(101)))")
        page.locator("[data-testid=run]").click()
        expect(page.locator(".output-text")).to_contain_text("5050", timeout=60000)
    step("бесконечный цикл останавливается, Python перезапускается", infinite_loop_stop)

    def input_works():
        page.locator(".cm-content").click()
        page.keyboard.press("Control+A")
        page.keyboard.type('name = input("Имя: ")\nprint("Привет,", name)')
        page.locator(".stdin textarea").fill("Хусан")
        page.locator("[data-testid=run]").click()
        expect(page.locator(".output-text")).to_contain_text("Привет, Хусан", timeout=20000)
        page.screenshot(path=SHOTS / "playground.png")
    step("input() берёт значения из поля «Ввод»", input_works)

    def predict_block():
        page.goto(URL + "#/t/basics/numbers")
        pr = page.locator("[data-testid=predict]").first
        expect(pr).to_be_visible()
        pr.locator("[data-testid=predict-input]").fill("definitely wrong")
        pr.locator("[data-testid=predict-check]").click()
        expect(pr.locator(".quiz-retry")).to_be_visible(timeout=30000)
    step("«что выведет»: неверный ответ отклоняется", predict_block)

    def order_block():
        page.goto(URL + "#/t/basics/strings")
        o = page.locator("[data-testid=order]").first
        expect(o).to_be_visible()
        o.locator("[data-testid=order-check]").click()
        expect(o.locator(".quiz-retry, .ex-success").first).to_be_visible(timeout=30000)
    step("«собери программу»: проверка срабатывает", order_block)

    def error_help():
        page.goto(URL + "#/playground")
        page.locator(".cm-content").first.click()
        page.keyboard.press("Control+A")
        page.keyboard.type("print(nme)")
        page.locator("[data-testid=run]").click()
        expect(page.locator("[data-testid=error-help]")).to_be_visible(timeout=30000)
    step("ошибка получает объяснение по-русски", error_help)

    def extras_pages():
        page.goto(URL + "#/t/basics")
        page.locator("[data-testid=cheatsheet-link]").click()
        expect(page.locator(".cheatsheet h1")).to_be_visible()
        page.goto(URL + "#/projects/fastapi-todo")
        with page.expect_download() as d:
            page.locator("[data-testid=download-project]").click()
        assert d.value.suggested_filename == "fastapi-todo.zip"
    step("шпаргалка открывается, проект скачивается", extras_pages)

    def tracer():
        page.goto(URL + "#/t/basics/lists")
        code = page.locator(".code.runnable").first
        code.locator("[data-testid=trace-open]").click()
        tr = code.locator("[data-testid=tracer]")
        expect(tr).to_be_visible(timeout=30000)
        tr.locator("[data-testid=tracer-next]").click()
        expect(tr.locator(".tracer-code li.cur")).to_have_count(1)
        expect(tr.locator(".tframe").first).to_be_visible()
    step("пошаговый режим: шаги и переменные", tracer)

    def exam():
        page.goto(URL + "#/t/basics/exam")
        page.locator("[data-testid=exam-start]").click()
        for _ in range(12):
            sess = page.locator("[data-testid=session]")
            expect(sess).to_be_visible(timeout=15000)
            sess.locator(".quiz-opt").first.click()
            sess.locator("[data-testid=session-next]").click()
        expect(page.locator("[data-testid=exam-score]")).to_be_visible()
    step("экзамен по треку: 12 вопросов и результат", exam)

    def review():
        page.goto(URL + "#/review")
        page.evaluate("""() => {
            const k = 'learn-python-progress'
            const v = JSON.parse(localStorage.getItem(k) || '{"state":{},"version":1}')
            v.state.completed = { ...(v.state.completed || {}), 'basics/print': Date.now() }
            localStorage.setItem(k, JSON.stringify(v))
        }""")
        page.reload()
        page.locator("[data-testid=review-start]").click()
        sess = page.locator("[data-testid=session]")
        expect(sess).to_be_visible(timeout=15000)
        sess.locator(".quiz-opt").first.click()
        expect(sess.locator("[data-testid=session-next]")).to_be_visible()
    step("повторение: вопросы из пройденных уроков", review)

    def search_works():
        page.goto(URL + "#/search")
        page.locator("[data-testid=search-input]").fill("словарь")
        expect(page.locator("[data-testid=search-hit]").first).to_be_visible(timeout=15000)
    step("поиск по курсу находит уроки", search_works)

    def transfer_link():
        page.goto(URL + "#/me")
        xp_before = page.evaluate("JSON.parse(localStorage.getItem('learn-python-progress')).state.xp")
        page.context.grant_permissions(["clipboard-read", "clipboard-write"])
        page.locator("[data-testid=copy-link]").click()
        page.wait_for_timeout(500)
        link = page.evaluate("navigator.clipboard.readText()")
        assert "#/import/" in link, link
        page.evaluate("() => { const k='learn-python-progress'; const v=JSON.parse(localStorage.getItem(k)); v.state.xp=0; localStorage.setItem(k, JSON.stringify(v)) }")
        page.goto(link.replace(link.split("#")[0], URL))
        page.reload()
        page.locator("[data-testid=import-link]").click()
        page.wait_for_url("**/#/me")
        xp_after = page.evaluate("JSON.parse(localStorage.getItem('learn-python-progress')).state.xp")
        assert xp_after == xp_before, f"XP после переноса {xp_after}, ожидалось {xp_before}"
    step("перенос прогресса по ссылке", transfer_link)

    def personal_course():
        page.goto(URL + "#/plan/setup")
        page.locator(".chip", has_text="JavaScript").click()
        page.locator("[data-testid=setup-next]").click()
        page.locator(".choice", has_text="Работаю разработчиком").click()
        page.locator("[data-testid=setup-next]").click()
        page.locator("[data-testid=setup-next]").click()
        page.locator(".chip", has_text="Веб").click()
        page.locator("[data-testid=setup-next]").click()
        page.locator(".chip", has_text="FastAPI").click()
        page.locator("[data-testid=setup-next]").click()
        expect(page.locator("[data-testid=plan-preview]")).to_be_visible()
        page.locator("[data-testid=plan-save-test]").click()
        expect(page.locator("[data-testid=session]")).to_be_visible(timeout=20000)
        page.locator("[data-testid=session] .quiz-opt").first.click()
        page.locator("[data-testid=session-next]").click()
        page.locator("[data-testid=placement-stop]").click()
        expect(page.locator("[data-testid=placement-done]")).to_be_visible()
        page.goto(URL + "#/plan")
        expect(page.locator("[data-testid=plan-progress]")).to_be_visible()
        st = page.evaluate("JSON.parse(localStorage.getItem('learn-python-progress')).state")
        tracks = {k.split('/')[0] for k in st["plan"]["items"]}
        assert "fastapi" in tracks and "django" not in tracks, f"треки по целям: {tracks}"
        page.goto(URL + "#/t/basics/lists")
        expect(page.locator("[data-testid=plan-banner]")).to_be_visible()
        expect(page.locator("[data-testid=bridge-note]")).to_be_visible(timeout=10000)
        page.goto(URL + "#/")
        expect(page.locator("[data-testid=plan-summary]")).to_be_visible()
        page.locator("[data-testid=view-full]").click()
        expect(page.locator(".track-card")).to_have_count(10)
    step("подобранный курс: анкета, тест, план, заметки", personal_course)

    def profile():
        page.goto(URL + "#/me")
        expect(page.locator(".ach.got").first).to_be_visible()
        page.screenshot(path=SHOTS / "profile.png", full_page=True)
    step("профиль: XP и достижения", profile)

    def dark():
        page.locator(".seg button", has_text="Тёмная").click()
        expect(page.locator("html")).to_have_attribute("data-theme", "dark")
        page.goto(URL + "#/t/basics/print")
        page.wait_for_timeout(500)
        page.screenshot(path=SHOTS / "lesson-dark.png")
        page.goto(URL + "#/me")
        page.locator(".seg button", has_text="Светлая").click()
    step("тёмная тема", dark)

    mobile = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    m = mobile.new_page()
    m.route("**/cdn.jsdelivr.net/**", lambda r: r.abort())
    m.on("pageerror", lambda e: errors.append(str(e)))

    def mobile_check():
        m.goto(URL)
        m.screenshot(path=SHOTS / "mobile-home.png", full_page=True)
        m.goto(URL + "#/t/basics/print")
        expect(m.locator(".lesson-head h1")).to_be_visible()
        overflow = m.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert overflow <= 1, f"горизонтальный скролл на мобильном: {overflow}px"
        m.screenshot(path=SHOTS / "mobile-lesson.png", full_page=True)
    step("мобильная вёрстка без горизонтального скролла", mobile_check)

    for extra in sys.argv[1:]:
        def open_extra(lid=extra):
            page.goto(URL + f"#/t/{lid}")
            expect(page.locator(".lesson-head h1")).to_be_visible(timeout=10000)
            page.screenshot(path=SHOTS / f"{lid.replace('/', '-')}.png", full_page=True)
        step(f"урок {extra}", open_extra)

    browser.close()

httpd.shutdown()
real_errors = [e for e in errors if "jsdelivr" not in e and "ERR_FAILED" not in e]
if real_errors:
    print("\nОшибки в консоли:")
    for e in real_errors[:20]:
        print("  •", e[:300])
print(f"\nСкриншоты: {SHOTS}")
if failures or real_errors:
    print(f"\n✗ Провалено: {len(failures)}, ошибок консоли: {len(real_errors)}")
    sys.exit(1)
print("\n✓ Все браузерные проверки пройдены")
