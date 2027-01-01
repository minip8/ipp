class Copy:
    def __init__(self, data: str):
        self.data = data
        self.checksum = None
        self.paths = 0


class FileStore:
    def __init__(self):
        self.files = {}    # path -> Copy
        self.known = {}    # length -> {checksum -> [Copy]}
        self.unknown = {}  # length -> the one Copy without a checksum
        self.count = 0

    def write(self, path: str, data: str) -> int:
        self.remove(path)
        size = len(data)
        computed = 0
        checksum = None
        copy = None
        if size in self.unknown or size in self.known:
            by_checksum = self.known.setdefault(size, {})
            first = self.unknown.pop(size, None)
            if first:
                first.checksum = self._checksum(first.data)
                by_checksum.setdefault(first.checksum, []).append(first)
                computed += 1
            checksum = self._checksum(data)
            computed += 1
            copy = next((c for c in by_checksum.get(checksum, ()) if c.data == data), None)
        if copy is None:
            copy = Copy(data)
            copy.checksum = checksum
            self.count += 1
            if checksum is None:
                self.unknown[size] = copy
            else:
                self.known[size].setdefault(checksum, []).append(copy)
        copy.paths += 1
        self.files[path] = copy
        return computed

    def read(self, path: str) -> str:
        copy = self.files.get(path)
        return copy.data if copy else ""

    def remove(self, path: str) -> bool:
        copy = self.files.pop(path, None)
        if copy is None:
            return False
        copy.paths -= 1
        if copy.paths == 0:
            self._delete(copy)
        return True

    def copies(self) -> int:
        return self.count

    def _delete(self, copy: Copy) -> None:
        self.count -= 1
        size = len(copy.data)
        if copy.checksum is None:
            del self.unknown[size]
            return
        by_checksum = self.known[size]
        same = by_checksum[copy.checksum]
        same.remove(copy)
        if not same:
            del by_checksum[copy.checksum]
            if not by_checksum:
                del self.known[size]

    def _checksum(self, data: str) -> int:
        h = 0
        for code in data.encode():
            h = (h * 31 + code) % 1000000007
        return h
