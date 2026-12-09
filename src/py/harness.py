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


# ── Step-by-step tracer (the «По шагам» view) ──────────────────────────────
_LP_MAX_STEPS = 600
_LP_HIDDEN = {"input", "__builtins__", "__name__", "__doc__", "__loader__", "__spec__", "__package__", "__annotations__"}


def _lp_value(v):
    import types
    if isinstance(v, types.ModuleType):
        return {"r": f"модуль {v.__name__}", "t": "module"}
    if isinstance(v, types.FunctionType):
        return {"r": f"функция {v.__name__}()", "t": "function"}
    if isinstance(v, type):
        return {"r": f"класс {v.__name__}", "t": "class"}
    try:
        r = repr(v)
    except Exception:  # noqa: BLE001
        r = "<?>"
    if len(r) > 80:
        r = r[:77] + "…"
    out = {"r": r, "t": type(v).__name__}
    # Lists of plain numbers are drawn as bars — sorting becomes an animation.
    if isinstance(v, (list, tuple)) and 1 < len(v) <= 40 and all(type(x) in (int, float) for x in v):
        out["bars"] = [float(x) for x in v]
    return out


def _lp_vars(d):
    res = {}
    for k, v in d.items():
        if k in _LP_HIDDEN or k.startswith("__"):
            continue
        res[k] = _lp_value(v)
    return res


class _LpStop(BaseException):
    pass


def __lp_trace(code, inputs=None):
    inputs = list(inputs or [])
    out = io.StringIO()
    old_stdout = sys.stdout
    sys.stdout = out
    steps = []
    state = {"truncated": False}

    def fake_input(prompt=""):
        print(prompt, end="")
        if not inputs:
            raise EOFError("input(): нет данных — впиши значения в поле «Ввод»")
        value = str(inputs.pop(0))
        print(value)
        return value

    ns = {"__name__": "__main__", "input": fake_input}

    def snapshot(frame, line, event):
        frames = []
        f = frame
        while f is not None and f.f_code.co_filename == "<main>":
            if f.f_code.co_name != "<module>":
                frames.append({"name": f.f_code.co_name + "()", "vars": _lp_vars(f.f_locals)})
            f = f.f_back
        frames.append({"name": "Глобальные", "vars": _lp_vars(ns)})
        frames.reverse()
        steps.append({"line": line, "event": event, "frames": frames, "out": out.getvalue()})

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<main>":
            return None
        if len(steps) >= _LP_MAX_STEPS:
            state["truncated"] = True
            raise _LpStop()
        if event == "line":
            snapshot(frame, frame.f_lineno, "line")
        elif event == "return" and frame.f_code.co_name != "<module>":
            snapshot(frame, frame.f_lineno, "return")
            steps[-1]["ret"] = _lp_value(arg)["r"]
        return tracer

    error = None
    error_line = None
    try:
        compiled = compile(code, "<main>", "exec")
        sys.settrace(tracer)
        try:
            exec(compiled, ns)
        finally:
            sys.settrace(None)
    except (SystemExit, _LpStop):
        pass
    except BaseException as e:  # noqa: BLE001
        error, error_line = _fmt_exc(e, "<main>")
    finally:
        sys.stdout = old_stdout
    steps.append({"line": error_line, "event": "error" if error else "end", "frames": [{"name": "Глобальные", "vars": _lp_vars(ns)}], "out": out.getvalue()})
    return json.dumps({"steps": steps, "error": error, "truncated": state["truncated"]}, ensure_ascii=False)
