from collections import deque


class Solution:
    def bibNumbers(self, wishes: list[int]) -> list[int]:
        bibs = [0] * len(wishes)
        taken = set()
        line = deque(enumerate(wishes))
        while line:
            runner, number = line.popleft()
            if number in taken:
                line.append((runner, number + 1))
            else:
                taken.add(number)
                bibs[runner] = number
        return bibs
