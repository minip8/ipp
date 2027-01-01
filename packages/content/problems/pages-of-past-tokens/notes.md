This is the memory layout of a paged key-value cache for transformer inference.

**Approaches**
- One growing array per chat is the simple baseline: reading a range is one slice. But growing means copying, or reserving the longest possible length for every chat.
- Expected: two flat arrays for keys and values, a queue of free pages, and for each chat its length and a page table (the list of its physical pages). Token `i` is on page `table[i / pageSize]` at offset `i % pageSize`. A new page is needed exactly when `length % pageSize == 0`.
- `spans` walks the range a page at a time: from token `i`, take `min(pageSize - i % pageSize, end - i)` tokens. `read` does one block copy per span.

**Trace to do by hand**
Page size 3, a chat with 8 tokens on pages `[4, 0, 6]`, range `[2, 7)`. The spans are `[4, 2, 1]`, `[0, 0, 3]`, `[6, 0, 1]`. The next append goes to page 6, offset 2. The one after that needs a new page.

**Common wrong turns**
- Taking a new page as soon as one is full, not when the next token comes. It holds memory that may never be used, and another chat's append fails for nothing.
- Changing something before checking for a free page: the length goes up, or an empty chat is created.
- A full memory does not mean that every append fails. A chat with room in its last page goes on.
- Copying `pageSize - offset` tokens on the last page, past the end of the range.
- Asking for the page of token `end` when the range stops exactly at the end of a page: there may be no such page.
- Forgetting `width` in the address: `(page * pageSize + offset) * width`.
- Releasing pages but keeping the chat's length.

**Hint ladder**
1. Given a token number, how do you find its page and its place in the page?
2. Which tokens make the chat need a new page?
3. In `read`, how many tokens can you copy in one go from where you are?
4. In which order must `append` check and change things so that a failure leaves no trace?

**Follow-ups**
- Many chats start with the same long prompt. Share its pages. (Count the users of each page, and free a page when the count reaches 0. Full pages are never written again, so they can be shared as they are. A shared page that is only partly filled has to be copied before one of the chats appends to it: copy on write.)
- How much memory is wasted? (No free page is ever useless, since any page fits any chat. Each chat wastes at most `pageSize - 1` places in its last page.)
- Large or small pages? (Large: shorter tables and longer block copies. Small: less waste at the end and finer sharing.)
- Make `read` faster. (Copy whole spans with `memcpy`. The page table names the next page early, so prefetch its start while copying the current one. Inside a page the hardware prefetcher sees a plain sequential read. Best of all, let the reader work on the spans without copying.)
- Queue or stack for the free pages? (A stack reuses the page released last, which is more likely to be in the CPU cache still. Here a queue is prescribed so that each test has one answer.)
- The memory is full and a new chat is waiting. (Move a chat's pages to slower memory, or drop them and compute them again later. Which chat do you pick?)
