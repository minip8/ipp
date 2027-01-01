class Solution:
    def drawThread(self, posts: list[list[int]], authors: list[str]) -> list[str]:
        replies = {post_id: [] for post_id, _, _ in posts}
        top = []
        for i in sorted(range(len(posts)), key=lambda i: (posts[i][2], posts[i][0])):
            replies.get(posts[i][1], top).append(i)

        lines = []
        # (post, what its line starts with, what the lines below it start with), next one last
        stack = [(i, "", "") for i in reversed(top)]
        while stack:
            i, start, prefix = stack.pop()
            lines.append(start + authors[i])
            below = replies[posts[i][0]]
            for reply in reversed(below):
                if reply == below[-1]:
                    stack.append((reply, prefix + "'-- ", prefix + "    "))
                else:
                    stack.append((reply, prefix + "|-- ", prefix + "|   "))
        return lines
