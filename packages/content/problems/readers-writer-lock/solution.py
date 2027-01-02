import threading


class SharedLock:
    def __init__(self):
        self.lock = threading.Lock()
        self.may_read = threading.Condition(self.lock)
        self.may_write = threading.Condition(self.lock)
        self.readers = 0
        self.writers_waiting = 0
        self.writing = False

    def lockRead(self) -> None:
        with self.lock:
            while self.writing or self.writers_waiting:
                self.may_read.wait()
            self.readers += 1

    def unlockRead(self) -> None:
        with self.lock:
            self.readers -= 1
            if self.readers == 0:
                self.may_write.notify()

    def lockWrite(self) -> None:
        with self.lock:
            self.writers_waiting += 1
            while self.writing or self.readers:
                self.may_write.wait()
            self.writers_waiting -= 1
            self.writing = True

    def unlockWrite(self) -> None:
        with self.lock:
            self.writing = False
            if self.writers_waiting:
                self.may_write.notify()
            else:
                self.may_read.notify_all()
