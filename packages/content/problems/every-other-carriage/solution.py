class Solution:
    def regroup(self, next: list[int], prev: list[int], head: int) -> list[list[int]]:
        if head == -1 or next[head] == -1:
            return [next, prev]
        even, first_odd = head, next[head]
        odd = first_odd  # even and odd are the last carriages of the two chains
        while odd != -1 and next[odd] != -1:
            new_even = next[odd]
            new_odd = next[new_even]
            next[even] = new_even
            prev[new_even] = even
            next[odd] = new_odd
            if new_odd != -1:
                prev[new_odd] = odd
            even, odd = new_even, new_odd
        next[even] = first_odd
        prev[first_odd] = even
        return [next, prev]
