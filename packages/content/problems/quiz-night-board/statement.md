A quiz night keeps its scores on a board. Points can be taken away as well as given, so a score can fall and can be negative.

- `QuizBoard(teams, scores)` starts the board: `teams[i]` has `scores[i]` points.
- `setScore(team, score)` corrects the score of a team to exactly `score`. A team that is not on the board yet joins it with that score.
- `addPoints(team, points)` adds `points` to the score of a team; `points` may be negative. A team that is not on the board yet joins it with 0 points first.
- `top(k)` returns the names of the `k` teams with the highest scores, best first. Teams with equal scores are ordered **alphabetically**. If the board has fewer than `k` teams, it returns all of them.

**Example**

```
QuizBoard(["owls", "moths"], [30, 20])
top(1)                -> ["owls"]
addPoints("moths", 10)
top(2)                -> ["moths", "owls"]     30 each, so alphabetical
addPoints("moths", -15)
setScore("newts", 18)
top(2)                -> ["owls", "newts"]
top(9)                -> ["owls", "newts", "moths"]
```

**Constraints**

- `0 <= teams.length <= 10^4`, `scores.length == teams.length`; the names in `teams` are all different
- Names have 1 to 10 lowercase letters
- `-10^9 <= scores[i], score, points <= 10^9`. A sum of points can leave the 32-bit range.
- At most `5 * 10^4` calls, `1 <= k <= 10^5`; all lists returned by `top` together hold at most `10^5` names
