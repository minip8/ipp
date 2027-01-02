import threading


class OwnedLock:
    def __init__(self):
        self.free = threading.Semaphore(1)
        self.owner = None
        self.depth = 0  # touched only by the holder

    def lock(self) -> None:
        me = threading.get_ident()
        if self.owner == me:  # only this thread ever writes its own id
            self.depth += 1
            return
        self.free.acquire()
        self.owner = me
        self.depth = 1

    def unlock(self) -> bool:
        if self.owner != threading.get_ident():
            return False
        self.depth -= 1
        if self.depth == 0:
            self.owner = None  # before the release
            self.free.release()
        return True
