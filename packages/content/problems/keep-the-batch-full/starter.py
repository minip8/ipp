from typing import Callable


class Solution:
    def serve(
        self,
        nextTokens: Callable[[list[list[int]]], list[int]],
        prompts: list[list[int]],
        limits: list[int],
        slots: int,
        stopToken: int,
        stopSequences: list[list[int]],
    ) -> list[list[int]]:
        """Returns the output of each request. nextTokens(batch) returns one token per sequence."""
        return []
