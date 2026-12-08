# Runs learner code in a fresh namespace, captures output, fakes input(),
# then executes the exercise tests statement by statement.
# Shared by the browser worker and scripts/check-content.ts.
import sys, io, ast, json, traceback


class _Tee(io.TextIOBase):
    def __init__(self, orig):
        self.buf = io.StringIO()
        self.orig = orig

    def write(self, s):
        self.buf.write(s)
        try:
            self.orig.write(s)
        except Exception:
            pass
        return len(s)

    def flush(self):
        try:
            self.orig.flush()
        except Exception:
            pass


def _fmt_exc(e, filename):
    if isinstance(e, SyntaxError) and e.filename == filename:
        msg = f"{type(e).__name__}: {e.msg}"
        lines = [f"  Строка {e.lineno}"]
        if e.text:
            indent = len(e.text) - len(e.text.lstrip())
            lines.append("    " + e.text.strip())
            if e.offset:
                lines.append("    " + " " * max(e.offset - 1 - indent, 0) + "^")
        return msg + "\n" + "\n".join(lines), e.lineno
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == filename]
    lines = []
    for f in frames:
        where = f"  Строка {f.lineno}" + (f", в функции {f.name}()" if f.name != "<module>" else "")
        lines.append(where)
        if f.line:
            lines.append("    " + f.line.strip())
    msg = "".join(traceback.format_exception_only(type(e), e)).strip()
    line = frames[-1].lineno if frames else None
    return msg + ("\n" + "\n".join(lines) if lines else ""), line


def _run_tests(src, ns):
    results = []
    tree = ast.parse(src, "<tests>")
    for node in tree.body:
        seg = ast.get_source_segment(src, node) or ""
        label = None
        if isinstance(node, ast.Assert) and node.msg is not None:
            try:
                label = str(eval(compile(ast.Expression(node.msg), "<tests>", "eval"), ns))
            except Exception:
                label = None
        try:
            exec(compile(ast.Module([node], []), "<tests>", "exec"), ns)
            if isinstance(node, ast.Assert):
                results.append({"ok": True, "label": label or seg.replace("assert ", "", 1)})
        except AssertionError:
            results.append({"ok": False, "label": label or seg.replace("assert ", "", 1)})
        except Exception as e:
            name = label or seg.split("\n")[0][:80]
            results.append({"ok": False, "label": name, "detail": f"{type(e).__name__}: {e}"})
    return results


def __lp_run(code, tests="", inputs=None):
    inputs = list(inputs or [])
    out = _Tee(sys.stdout)
    old_stdout = sys.stdout
    sys.stdout = out

    def fake_input(prompt=""):
        print(prompt, end="")
        if not inputs:
            raise EOFError("input(): нет данных — впиши значения в поле «Ввод» (по одному на строку)")
        value = str(inputs.pop(0))
        print(value)
        return value

    ns = {"__name__": "__main__", "input": fake_input}
    res = {"ok": True, "error": None, "errorLine": None, "tests": [], "output": ""}
    try:
        try:
            exec(compile(code, "<main>", "exec"), ns)
        except SystemExit:
            pass
        except BaseException as e:  # noqa: BLE001 — we report everything to the learner
            res["ok"] = False
            res["error"], res["errorLine"] = _fmt_exc(e, "<main>")
        if tests and tests.strip():
            if res["ok"]:
                ns["_output"] = out.buf.getvalue()
                ns["_code"] = code
                sys.stdout = io.StringIO()  # tests should not print into the console
                try:
                    res["tests"] = _run_tests(tests, ns)
                except SyntaxError as e:
                    res["tests"] = [{"ok": False, "label": "Ошибка в тестах урока", "detail": str(e)}]
            else:
                res["tests"] = [{"ok": False, "label": "Сначала исправь ошибку в коде"}]
    finally:
        sys.stdout = old_stdout
    res["output"] = out.buf.getvalue()
    return json.dumps(res, ensure_ascii=False)
