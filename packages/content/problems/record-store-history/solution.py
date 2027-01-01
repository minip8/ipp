from bisect import bisect_right


class RecordStore:
    def __init__(self):
        # key -> field -> (start times, versions), oldest first;
        # a version is (end, value), and an empty value means removed
        self.records = {}

    def set(self, time: int, key: str, field: str, value: str, ttl: int) -> None:
        starts, versions = self.records.setdefault(key, {}).setdefault(field, ([], []))
        starts.append(time)
        versions.append((time + ttl if ttl else float("inf"), value))

    def replace(self, time: int, key: str, field: str, expected: str, value: str, ttl: int) -> bool:
        if self.get(time, key, field) != expected:
            return False
        self.set(time, key, field, value, ttl)
        return True

    def remove(self, time: int, key: str, field: str) -> bool:
        if not self.get(time, key, field):
            return False
        self.set(time, key, field, "", 0)
        return True

    def get(self, time: int, key: str, field: str) -> str:
        return self.getAt(time, key, field, time)

    def scan(self, time: int, key: str, prefix: str) -> list[str]:
        found = []
        for field in sorted(f for f in self.records.get(key, {}) if f.startswith(prefix)):
            value = self.get(time, key, field)
            if value:
                found.append(f"{field}={value}")
        return found

    def getAt(self, time: int, key: str, field: str, asOf: int) -> str:
        starts, versions = self.records.get(key, {}).get(field, ((), ()))
        i = bisect_right(starts, asOf) - 1
        if i < 0:
            return ""
        end, value = versions[i]
        return value if asOf < end else ""
