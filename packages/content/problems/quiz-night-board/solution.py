import heapq


class QuizBoard:
    def __init__(self, teams: list[str], scores: list[int]):
        self.score = dict(zip(teams, scores))
        self.heap = [(-s, t) for t, s in self.score.items()]  # may hold pairs that are out of date
        heapq.heapify(self.heap)

    def setScore(self, team: str, score: int) -> None:
        self.score[team] = score
        heapq.heappush(self.heap, (-score, team))

    def addPoints(self, team: str, points: int) -> None:
        self.setScore(team, self.score.get(team, 0) + points)

    def top(self, k: int) -> list[str]:
        best = []
        while self.heap and len(best) < k:
            pair = heapq.heappop(self.heap)
            # A score that returned to an old value leaves equal pairs: keep one.
            if self.score[pair[1]] == -pair[0] and not (best and best[-1] == pair):
                best.append(pair)
        for pair in best:
            heapq.heappush(self.heap, pair)
        return [team for _, team in best]
