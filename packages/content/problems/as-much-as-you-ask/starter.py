from typing import Callable


class Reader:
    def __init__(self, fetch: Callable[[], str], size: int):
        """fetch() returns the next chunk: size characters, or fewer if it is the last one."""

    def read(self, n: int) -> str:
        """Returns the next n characters of the log, or all that are left if there are fewer."""
        return ""
