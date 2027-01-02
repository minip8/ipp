"""Runs the judge's Python driver on the user's own machine.

The judge's container is replaced by OS limits. They stop accidents (a runaway loop, a huge list, a
fork bomb); they are not a sandbox.

usage: launcher.py <driver.py> <limits json>          the Python driver on solution.py
       launcher.py <driver.py> limited                 the same, already under limits
       launcher.py exec <limits json> <program> ...   any other program
"""

import ast
import ctypes
import json
import os
import runpy
import signal
import sys
import threading
import types

try:
    import resource
except ImportError:  # Windows, where launcher.cs sets the limits
    resource = None

SOLUTION = "solution.py"
THREAD_STACK_BYTES = 8 * 1024 * 1024


def cap(which, value):
    _, hard = resource.getrlimit(which)
    if hard != resource.RLIM_INFINITY:
        value = min(value, hard)
    # Only the soft CPU limit is low: at the hard one the kernel sends SIGKILL, not SIGXCPU.
    resource.setrlimit(which, (value, hard if which == resource.RLIMIT_CPU else value))


def can_fork():
    try:
        pid = os.fork()
    except BlockingIOError:
        return False
    if pid == 0:
        os._exit(0)
    os.waitpid(pid, 0)
    return True


def limit_processes(extra):
    """RLIMIT_NPROC counts all the user's threads, including ones /proc does not show (other WSL
    distributions, containers). So the count in use is found by trying."""
    low, high = 0, 1 << 16
    while low < high:
        # Read again each time: macOS lowers the hard limit to its own maximum.
        _, hard = resource.getrlimit(resource.RLIMIT_NPROC)
        if hard != resource.RLIM_INFINITY:
            high = min(high, hard)
        middle = (low + high) // 2
        resource.setrlimit(resource.RLIMIT_NPROC, (middle, hard))
        if can_fork():
            high = middle
        else:
            low = middle + 1
    if low > 0:  # 0: root, whom the limit does not bind
        cap(resource.RLIMIT_NPROC, low + extra)


def end_with(parent):
    """macOS cannot tie a process to its parent, so a child waits for either to end, and then ends
    what is left: the program, or the helper that feeds it."""
    group = os.getpid()
    if os.fork() != 0:
        return
    try:
        import select

        for fd in range(4):
            os.close(fd)
        queue = select.kqueue()
        queue.control([select.kevent(pid, select.KQ_FILTER_PROC, select.KQ_EV_ADD, select.KQ_NOTE_EXIT)
                       for pid in (parent, group)], 0)
        queue.control(None, 1)
    except OSError:
        pass  # one of them is already gone
    os.killpg(group, signal.SIGKILL)  # this process too


def apply_limits(limits):
    if sys.platform == "linux":
        # Dies with the extension, even when VS Code itself is killed.
        ctypes.CDLL(None).prctl(1, signal.SIGKILL, 0, 0, 0)
    if os.getppid() != limits["parentPid"]:
        os._exit(1)
    if sys.platform == "darwin":
        end_with(limits["parentPid"])
    # macOS refuses both. There, programs bring their own stack and the extension watches the memory.
    if sys.platform != "darwin":
        cap(resource.RLIMIT_STACK, limits["stackBytes"])
        if limits["addressSpaceBytes"] is not None:
            cap(resource.RLIMIT_AS, limits["addressSpaceBytes"])
    cap(resource.RLIMIT_FSIZE, limits["fileBytes"])
    cap(resource.RLIMIT_CPU, limits["cpuSeconds"])
    cap(resource.RLIMIT_CORE, 0)
    cap(resource.RLIMIT_NOFILE, limits["openFiles"])
    limit_processes(limits["extraProcesses"])


def tests_through_a_pipe():
    """Node gives a socket as descriptor 3. The Java driver opens it by its path, which works for a pipe
    and not for a socket, so a child copies one into the other."""
    source, sink = os.pipe()
    if os.fork() == 0:
        try:
            if sys.platform == "linux":
                ctypes.CDLL(None).prctl(1, signal.SIGKILL, 0, 0, 0)
            # Holding on to these would hide that the program has ended.
            for fd in (0, 1, 2, source):
                os.close(fd)
            while chunk := os.read(3, 65536):
                while chunk:
                    chunk = chunk[os.write(sink, chunk):]
        except OSError:
            pass
        os._exit(0)
    os.close(sink)
    os.dup2(source, 3)
    os.close(source)


def execute(limits, argv):
    apply_limits(limits)
    if limits["pipe"]:
        tests_through_a_pipe()
    else:
        os.set_inheritable(3, True)
    os.execv(argv[0], argv)


def is_definition(node):
    """The same rule as crates/judge-harness/src/python.rs: keep what only defines things."""
    if isinstance(node, (ast.Import, ast.ImportFrom, ast.ClassDef, ast.FunctionDef,
                         ast.AsyncFunctionDef, ast.Assign, ast.AnnAssign, ast.AugAssign, ast.Pass)):
        return True
    if type(node).__name__ == "TypeAlias":
        return True
    if isinstance(node, ast.Expr):
        v = node.value
        if isinstance(v, ast.Constant) and isinstance(v.value, str):
            return True
        return isinstance(v, ast.Call) and ast.unparse(v.func).endswith("setrecursionlimit")
    if isinstance(node, ast.Try):
        inner = node.body + node.orelse + node.finalbody
        for handler in node.handlers:
            inner = inner + handler.body
        return all(is_definition(n) for n in inner)
    return False


def without_side_effects(source):
    """Blanks top-level statements that do something, keeping every line number."""
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError):
        return source  # the driver reports it, with the right line
    lines = source.encode("utf-8").split(b"\n")
    for node in tree.body:
        if is_definition(node):
            continue
        for i in range(node.lineno - 1, node.end_lineno):
            start = node.col_offset if i == node.lineno - 1 else 0
            end = node.end_col_offset if i == node.end_lineno - 1 else len(lines[i])
            # "0" and not only spaces: `print(1); x = 2` must stay valid.
            filler = b"0" if i == node.lineno - 1 else b""
            lines[i] = lines[i][:start] + filler.ljust(end - start) + lines[i][end:]
    return b"\n".join(lines).decode("utf-8")


def run_driver(driver):
    # Else each thread of the solution reserves as much as the main one may use, and few fit in memory.
    threading.stack_size(THREAD_STACK_BYTES)
    with open(SOLUTION, encoding="utf-8") as f:
        source = f.read()
    with open(SOLUTION, "w", encoding="utf-8", newline="\n") as f:
        f.write(without_side_effects(source))
    runpy.run_path(driver, run_name="__main__")


def run_with_stack(driver):
    """Where the main thread's stack is small and cannot be made larger."""
    threading.stack_size(240 * 1024 * 1024)  # Windows allows just under 256
    thread = threading.Thread(target=run_driver, args=(driver,))
    thread.start()
    thread.join()


def run_driver_on_windows(driver):
    tests = os.open(os.environ["IPP_CHANNEL"], os.O_RDONLY | os.O_BINARY)
    if tests != 3:
        os.dup2(tests, 3)
        os.close(tests)
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", newline="\n")
    # All the driver asks of it is how much memory was used, which nobody reads.
    sys.modules["resource"] = types.SimpleNamespace(
        RUSAGE_SELF=0, getrusage=lambda _: types.SimpleNamespace(ru_maxrss=0))
    run_with_stack(driver)


def main():
    if sys.argv[1] == "exec":
        execute(json.loads(sys.argv[2]), sys.argv[3:])
    driver, raw = sys.argv[1], sys.argv[2]
    if raw != "limited":
        apply_limits(json.loads(raw))
        # On Linux each thread would reserve memory for a heap of its own, which the address space has no room for.
        os.environ["MALLOC_ARENA_MAX"] = "2"
        # The main thread's stack limit is only read at exec.
        os.execv(sys.executable, [sys.executable, "-I", __file__, driver, "limited"])
    if resource is None:
        run_driver_on_windows(driver)
    elif sys.platform == "darwin":
        run_with_stack(driver)
    else:
        run_driver(driver)


if __name__ == "__main__":
    main()
