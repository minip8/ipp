A chat app refuses messages whose parentheses do not match, and smileys like `:)` keep getting in the way. You repair a message by removing some of its parentheses. Nothing else may be removed, added or moved.

Parentheses **match** if every `(` can be paired with a `)` somewhere after it, every `)` with a `(` somewhere before it, and no two pairs cross. All other characters are ignored, and a message without parentheses is fine.

Return the message after removing as **few** parentheses as possible.

If there are several ways to do that, compare two of them at the first parenthesis that one keeps and the other removes: the way that **keeps** it is better. Return the result of the best way.

**Example**

```
message = "bring tea :) (and cake (lemon)"
answer  = "bring tea : (and cake lemon)"
```

Two parentheses have to go. The first `)` has nothing before it to pair with. After it there are two `(` and only one `)`, so one `(` must be removed. Both choices would do, and the rule says to keep the earlier one.

**Constraints**

- `1 <= message.length <= 10^5`
- `message` contains only lowercase letters, spaces, `:`, `(` and `)`
