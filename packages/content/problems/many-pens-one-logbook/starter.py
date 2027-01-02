import threading
import zlib


class LogWriter:
    def __init__(self, disk):
        """disk.append(data) adds bytes (one thread at a time), disk.sync() makes them durable."""

    def push(self, record: bytes) -> None:
        """Adds the record; returns when it is durable. Any thread may call it."""

    @staticmethod
    def recover(file: bytes) -> list[bytes]:
        """The whole records at the start of the file, in order."""
        return []
