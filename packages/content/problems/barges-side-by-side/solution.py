class Solution:
    def countMeetings(self, position: list[int], speed: list[int]) -> int:
        speeds = [v for _, v in sorted(zip(position, speed))]
        rank = {v: i for i, v in enumerate(sorted(set(speeds)), 1)}
        size = len(rank)
        tree = [0] * (size + 1)  # Fenwick tree: how many barges seen so far have each speed rank
        meetings = 0
        for seen, v in enumerate(speeds):
            not_faster = 0
            i = rank[v]
            while i:
                not_faster += tree[i]
                i &= i - 1
            meetings += seen - not_faster
            i = rank[v]
            while i <= size:
                tree[i] += 1
                i += i & -i
        return meetings
