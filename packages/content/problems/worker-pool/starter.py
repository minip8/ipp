import threading
from typing import Callable


class WorkerPool:
    def __init__(self, workers: int):
        pass

    def submit(self, job: Callable[[], None]) -> bool:
        """Adds a job to the end of the line; False after shutdown."""
        return False

    def shutdown(self) -> None:
        """Runs every job submitted so far, ends all workers, then returns."""
