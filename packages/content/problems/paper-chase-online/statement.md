A puzzle club hides a secret word on a small website. Every page leads to other pages, is a dead end, or shows a word. The website is old, and not every request works.

Implement `findWord(start, get)`. `start` is the address of the first page. `get(address)` requests a page and returns a **reply** with a status and a body.

A reply is **good** if its status is `200` and its body is whole. A whole body has one of two forms:

- `next:/a,/b,/c;` lists the addresses that this page leads to. `next:;` is a dead end.
- `word:tulip;` shows a word. Such a page leads nowhere.

So a whole body begins with `next:` or `word:` and ends with `;`. If the beginning or the `;` is missing, the body is **damaged**. A damaged body can look fine up to the point where it was cut off, so do not use any part of it.

**Requests**

- Status `404` means that there is no such page. It is a dead end; do not request it again.
- Any other reply that is not good may be bad luck: request the page again at once. If the **4th** request for a page also fails, give up: the page is a dead end.
- Never request a page again after a good reply.

**Result**

The distance of a page is the smallest number of steps from `start` to it, along pages that gave a good reply. Return the word with the smallest distance. If several words have that distance, return the first of them in string order. If no word can be reached, return an empty string.

Do not request any page that is farther away than the word you return. But you have to request all pages at the same distance.

**How the tests call it**

- Each entry of `pages` is an address, followed by the replies to the first, second, ... request for it, as the status, a space and the body. After that the last reply is repeated. Any other address gets `404`.
- If `hall` is above 0, the website also has the pages `/hall/1` to `/hall/<hall>`. Each leads to the next one, and the last one leads to `/garden`.
- The result is the word that you returned, and the total number of requests.

**Example**

```
start = "/gate"
pages = [["/gate", "503", "200 next:/well,/barn;"],
         ["/well", "200 next:/gate,/attic;"],
         ["/barn", "200 next:/at", "200 next:/attic,/shed;"],
         ["/shed", "200 word:plum;"]]
result = ["plum", "7 requests"]
```

`/gate` needs 2 requests, `/well` 1, `/barn` 2 and `/shed` 1. `/attic` does not exist, which takes 1 request. Both `/attic` and `/shed` have distance 2, so both must be requested.

**Constraints**

- At most `2000` pages in `pages` with at most `10^4` addresses in their bodies, and `0 <= hall <= 10^5`
- An address is `/` followed by up to 30 lowercase letters, digits or `/`. A word has 1 to 20 lowercase letters.
- The same address can occur several times on a page, and a page can lead to itself.
