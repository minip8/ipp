class Solution:
    def windAtWaves(self, waves: list[list[int]], winds: list[list[int]]) -> list[int]:
        latest = {}  # beach -> speed in its last report so far
        answer = []
        j = 0
        for time, beach in waves:
            while j < len(winds) and winds[j][0] <= time:
                latest[winds[j][1]] = winds[j][2]
                j += 1
            answer.append(latest.get(beach, -1))
        return answer
