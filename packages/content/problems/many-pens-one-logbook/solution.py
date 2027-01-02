import threading
import zlib


class LogWriter:
    def __init__(self, disk):
        self.disk = disk
        self.synced = threading.Condition()
        self.waiting = []  # framed records that no one has appended yet
        self.queued = 0
        self.durable = 0
        self.writing = False  # some thread is using the disk

    def push(self, record: bytes) -> None:
        # length, then record, then a checksum of both
        frame = len(record).to_bytes(4, "little") + record
        frame += zlib.crc32(frame).to_bytes(4, "little")
        with self.synced:
            self.waiting.append(frame)
            self.queued += 1
            mine = self.queued
            while self.writing and self.durable < mine:
                self.synced.wait()
            if self.durable >= mine:
                return
            self.writing = True
            batch, self.waiting = self.waiting, []
            last = self.queued
        self.disk.append(b"".join(batch))
        self.disk.sync()
        with self.synced:
            self.durable = last
            self.writing = False
            self.synced.notify_all()

    @staticmethod
    def recover(file: bytes) -> list[bytes]:
        records = []
        at = 0
        while len(file) - at >= 8:
            end = at + 4 + int.from_bytes(file[at : at + 4], "little")
            if end + 4 > len(file):
                break
            if int.from_bytes(file[end : end + 4], "little") != zlib.crc32(file[at:end]):
                break
            records.append(file[at + 4 : end])
            at = end + 4
        return records
