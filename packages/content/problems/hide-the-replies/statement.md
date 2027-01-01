The comments under an article are stored in an array. Comment `i` is a reply to comment `parent[i]`, or to the article itself if `parent[i]` is `-1`. The array is in **no particular order**: a reply can come before the comment it replies to. `visible[i]` is `1` if comment `i` is shown and `0` if it is hidden.

A moderator hides comment `index`. Every reply to it has to disappear as well, and every reply to those replies, and so on. Return the new `visible` array.

Some comments may be hidden already. Whenever a comment is hidden in the input, all replies below it are hidden too. Hiding a comment that is already hidden changes nothing.

Aim for time proportional to the number of comments, however deep the replies go.

**Example**

```
parent  = [4, -1, 4, 0, 1, 1, 3]
visible = [1,  1, 1, 1, 1, 1, 0]
index   = 0
answer  = [0,  1, 1, 0, 1, 1, 0]
```

Comment 3 replies to comment 0, so both are hidden. Comment 6 replies to 3 and was hidden before. Comment 4, which comment 0 replies to, stays.

**Constraints**

- `1 <= parent.length == visible.length <= 10^5`
- `-1 <= parent[i] < parent.length`; following parents always ends at `-1`
- `visible[i]` is `0` or `1`
- `0 <= index < parent.length`
