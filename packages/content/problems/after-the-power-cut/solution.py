class Store:
    HEADER = 9  # kind, length of the key, length of the value

    def __init__(self, disk):
        self.disk = disk
        self.data = {}
        self.live = 0  # bytes that the records of the present values take
        log = disk.read("log")
        at = 0
        while at + self.HEADER <= len(log):
            middle = at + self.HEADER + int.from_bytes(log[at + 1 : at + 5], "little")
            end = middle + int.from_bytes(log[at + 5 : at + 9], "little")
            if end > len(log):
                break
            self._change(log[at : at + 1], log[at + self.HEADER : middle].decode(), log[middle:end].decode())
            at = end
        self.log_size = at
        if at < len(log):  # nothing may be appended behind a torn record
            self._compact()

    @staticmethod
    def _record(kind, key, value):
        lengths = len(key).to_bytes(4, "little") + len(value).to_bytes(4, "little")
        return kind + lengths + key.encode() + value.encode()

    def _change(self, kind, key, value):
        old = self.data.pop(key, None)
        if old is not None:
            self.live -= self.HEADER + len(key) + len(old)
        if kind == b"P":
            self.data[key] = value
            self.live += self.HEADER + len(key) + len(value)

    def _write(self, kind, key, value):
        record = self._record(kind, key, value)
        self.disk.append("log", record)
        self.disk.sync("log")
        self.log_size += len(record)
        self._change(kind, key, value)
        if self.log_size > 2 * self.live + 1000:
            self._compact()

    def _compact(self):
        everything = b"".join(self._record(b"P", k, v) for k, v in self.data.items())
        self.disk.remove("new")  # may be left from a power cut
        self.disk.append("new", everything)
        self.disk.sync("new")
        self.disk.rename("new", "log")
        self.log_size = len(everything)

    def put(self, key: str, value: str) -> None:
        self._write(b"P", key, value)

    def erase(self, key: str) -> None:
        if key in self.data:
            self._write(b"E", key, "")

    def get(self, key: str) -> str:
        return self.data.get(key, "")
