A language model runs many chats at once. For every token of a chat it must remember two vectors of `width` numbers, the **key** and the **value**. Nobody knows in advance how long a chat will be, so the memory is cut into pages, and a chat gets a page only when it needs one.

There are `pages` pages, numbered from `0`, and each has room for `pageSize` tokens. The tokens of a chat are numbered from `0` in the order they arrive. The first `pageSize` tokens fill the chat's first page, the next `pageSize` its second page, and so on. The pages of a chat can be anywhere in memory.

The free pages wait in a **queue**: at the start `0, 1, 2, ...`. A page is always taken from the front.

- `TokenStore(pages, pageSize, width)` sets up the memory. All pages are free.
- `append(chat, key, value)` adds one token to the chat and returns `true`. It takes a free page only if the chat has no room left in its last page, or has no page yet. If it needs a page and none is free, it returns `false` and **nothing changes**.
- `spans(chat, begin, end)` tells where the tokens `begin` to `end - 1` are stored. It returns one entry `[page, offset, count]` for each page that holds some of them, in the order of the tokens: `count` tokens are on `page`, the first one at place `offset` (from `0`) of this page.
- `read(chat, begin, end)` copies the tokens `begin` to `end - 1` together. It returns two lists: all their keys one after the other, and all their values one after the other.
- `release(chat)` ends the chat and returns how many pages it had. They go to the back of the queue, the chat's first page first. If tokens arrive for this chat later, it starts again from token `0`.

A chat without tokens has length 0 and no pages. If `begin` equals `end`, `spans` returns `[]` and `read` returns `[[], []]`.

**Example**

```
TokenStore(3, 2, 1)
append(5, [10], [11])   -> true     page 0
append(8, [20], [21])   -> true     page 1
append(5, [12], [13])   -> true     page 0 is now full
append(5, [14], [15])   -> true     page 2
append(8, [22], [23])   -> true     page 1 is now full
append(8, [24], [25])   -> false    no page is free
append(5, [16], [17])   -> true     there is still room in page 2
spans(5, 1, 4)          -> [[0, 1, 1], [2, 0, 2]]
read(5, 1, 4)           -> [[12, 14, 16], [13, 15, 17]]
release(5)              -> 2
append(8, [24], [25])   -> true     page 0
spans(8, 0, 3)          -> [[1, 0, 2], [0, 0, 1]]
```

**Constraints**

- `1 <= pages, pageSize`, `1 <= width <= 64`, `pages * pageSize * width <= 10^6`
- `0 <= chat <= 10^9`. `key` and `value` have `width` numbers between `-10^9` and `10^9`.
- `0 <= begin <= end <=` the number of tokens in the chat
- At most `2 * 10^4` calls. All appended vectors together have at most `2 * 10^5` numbers, and so have all lists returned by `spans` and `read` together.
