A forum exports a discussion as a list of posts in no particular order. `posts[i] = [id, parent, time]` describes a post written by `authors[i]`: `parent` is the id of the post it replies to, or `0` if it is not a reply. Draw the discussion as a tree, one line per post.

**Order**

- Directly below a post come its replies, each followed by everything below it before the next reply starts.
- Replies to the same post are ordered by `time`, and by `id` if the times are equal. Posts at the top level are ordered in the same way.
- A reply whose parent is not in the list (it was deleted) is drawn at the top level, like a post that is not a reply.

The servers' clocks differ, so a reply can have an earlier time than its parent.

**Lines**

- A post at the top level is drawn as its author's name alone.
- Any other line starts with 4 characters for each level above it, then the author's name. The last 4 characters before the name are `'-- ` if the post is the last reply to its parent, and `|-- ` if not.
- The 4 characters before those belong to its parent, the 4 before them to the parent of its parent, and so on, up to but not including the post at the top level. They are 4 spaces if that post is the last reply to its own parent, and `|` with 3 spaces if not.

Return the lines from top to bottom.

**Example**

```
posts   = [[7, 3, 40], [3, 0, 10], [9, 7, 45], [4, 3, 50], [5, 4, 60], [8, 2, 30]]
authors = ["ben", "ana", "cleo", "dev", "ana", "eli"]
```

```
ana
|-- ben
|   '-- cleo
'-- dev
    '-- ana
eli
```

Post 8 by `eli` replies to post 2, which is not in the list.

**Constraints**

- `1 <= posts.length <= 10^4`, `authors.length == posts.length`
- `1 <= id <= 10^9`, all different; `0 <= parent <= 10^9`; `0 <= time <= 10^9`
- Names have 1 to 10 lowercase English letters; one author can write several posts
- Following replies upwards never leads back to the same post, and no post has more than 200 posts above it
