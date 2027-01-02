class BroadcastRing:
    def __init__(self, capacity: int, readers: int):
        pass

    def tryPublish(self, item) -> bool:
        """False if some listener still has `capacity` items to read."""
        return False

    def tryRead(self, reader: int):
        """The next item for this listener, or None."""
        return None

    def waiting(self, reader: int) -> int:
        """How many items this listener has not read yet."""
        return 0

    def leave(self, reader: int) -> None:
        """The listener stops for good."""
