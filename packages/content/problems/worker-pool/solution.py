import threading
from collections import deque
from typing import Callable


class WorkerPool:
    def __init__(self, workers: int):
        self.jobs = deque()
        self.stopping = False
        self.changed = threading.Condition()
        self.workers = [threading.Thread(target=self._work, daemon=True) for _ in range(workers)]
        for t in self.workers:
            t.start()

    def _work(self) -> None:
        while True:
            with self.changed:
                while not self.jobs and not self.stopping:
                    self.changed.wait()
                if not self.jobs:
                    return
                job = self.jobs.popleft()
            try:
                job()
            except Exception:
                pass

    def submit(self, job: Callable[[], None]) -> bool:
        with self.changed:
            if self.stopping:
                return False
            self.jobs.append(job)
            self.changed.notify()
            return True

    def shutdown(self) -> None:
        with self.changed:
            self.stopping = True
            self.changed.notify_all()
        for t in self.workers:
            t.join()
