class SharedDrive:
    def __init__(self, quotas: list[int]):
        self.free = list(quotas)
        self.active = [True] * len(quotas)
        self.backups = [None] * len(quotas)
        self.files = {}  # name -> (size, owner)

    def _store(self, member, name, size):
        self.files[name] = (size, member)
        self.free[member] -= size

    def _delete(self, name):
        size, owner = self.files.pop(name)
        self.free[owner] += size
        return size

    def _owned(self, member):
        return {name: size for name, (size, owner) in self.files.items() if owner == member}

    def upload(self, member: int, name: str, size: int) -> int:
        if not self.active[member] or name in self.files or size > self.free[member]:
            return -1
        self._store(member, name, size)
        return self.free[member]

    def remove(self, name: str) -> int:
        return self._delete(name) if name in self.files else -1

    def largest(self, prefix: str, count: int) -> list[str]:
        matches = [(-size, name) for name, (size, _) in self.files.items() if name.startswith(prefix)]
        return [name for _, name in sorted(matches)[:count]]

    def merge(self, member: int, leaver: int) -> int:
        if member == leaver or not self.active[member] or not self.active[leaver]:
            return -1
        for name, size in self._owned(leaver).items():
            self.files[name] = (size, member)
        self.free[member] += self.free[leaver]  # the used part comes with the files
        self.active[leaver] = False
        return self.free[member]

    def backup(self, member: int) -> int:
        if not self.active[member]:
            return -1
        self.backups[member] = self._owned(member)
        return len(self.backups[member])

    def restore(self, member: int) -> int:
        if not self.active[member] or self.backups[member] is None:
            return -1
        for name in self._owned(member):
            self._delete(name)
        stored = 0
        for name, size in self.backups[member].items():
            if name not in self.files:
                self._store(member, name, size)
                stored += 1
        return stored
