import threading


class BlockingQueue:
    def __init__(self, capacity: int):
        pass

    def put(self, item) -> None:
        """Adds the item at the back; waits while the queue is full."""

    def take(self):
        """Removes and returns the front item; waits while the queue is empty."""

    def size(self) -> int:
        return 0
