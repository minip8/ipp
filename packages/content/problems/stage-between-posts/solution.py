from bisect import bisect_left


class Solution:
    def stagesThatFit(self, steps: list[list[int]]) -> str:
        posts = []  # sorted, no repeats
        answer = []
        for step in steps:
            x = step[1]
            if step[0] == 0:
                i = bisect_left(posts, x)
                if i == len(posts) or posts[i] != x:
                    posts.insert(i, x)
            else:
                r = step[2]
                i = bisect_left(posts, x - r)
                answer.append("1" if i == len(posts) or posts[i] > x + r else "0")
        return "".join(answer)
