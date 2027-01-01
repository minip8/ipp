from collections import deque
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
        outputs = [[] for _ in prompts]
        waiting = deque(i for i, limit in enumerate(limits) if limit > 0)
        active = []  # the requests in a slot

        def finished(i: int) -> bool:
            out = outputs[i]
            return (
                len(out) == limits[i]
                or out[-1] == stopToken
                or any(out[-len(stop):] == stop for stop in stopSequences)
            )

        while True:
            while waiting and len(active) < slots:
                active.append(waiting.popleft())
            if not active:
                return outputs
            tokens = nextTokens([prompts[i] + outputs[i] for i in active])
            for i, token in zip(active, tokens):
                outputs[i].append(token)
            active = [i for i in active if not finished(i)]
