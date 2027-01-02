class Store:
    def __init__(self, disk):
        """disk has read(name) -> bytes, append(name, data), sync(name), rename(old, new), remove(name)."""

    def put(self, key: str, value: str) -> None:
        pass

    def erase(self, key: str) -> None:
        pass

    def get(self, key: str) -> str:
        """The value, or "" if there is no such key."""
        return ""
