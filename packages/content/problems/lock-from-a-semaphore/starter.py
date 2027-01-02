import threading


class OwnedLock:
    def __init__(self):
        pass

    def lock(self) -> None:
        pass

    def unlock(self) -> bool:
        """False if the calling thread does not hold the lock."""
        return False
