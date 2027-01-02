**What this is testing**
Finding your way in unfamiliar code and extending it in its own style. There is no algorithm here; the marks are for completeness.

**How to go about it**
Follow `cancel` from end to end, then do the same for `modify`: `encode`, `decode`, the branch in `handle`, the server's own method, the client's method.

**What is easy to miss**
- `handle` treats everything that is not an add as a cancel. With `decode` extended and the branch forgotten, a modify cancels the order and replies `OK`.
- The server keeps the total quantity per price next to the orders. Take the old quantity out at the **old** price before changing the order, then put the new one in.
- The place in the queue: a new arrival number if the price changes or the quantity grows. The same price and quantity again keeps the place.
- The client's own copy: change it only after `OK`, and drop the order when the server does not know it (after a `halt`).
- The checks belong in the server, as for `add`. Anyone can send a text, and the client's list may be out of date.
- Two clients can both have an order 1. The key is client and id together.

**Common wrong turns**
- Building modify from cancel and add on the wire. The order loses its place, a bad new price leaves the trader with no order at all, and somebody else can trade in between.
- Changing the order first and checking afterwards.
- Rewriting the code in one's own style.

**Hint ladder**
1. List every place where the word cancel, or the type `C`, appears.
2. What does the server store besides the orders themselves?
3. What does the client know after each of the possible replies?

**Follow-ups**
- Why does an order that grows lose its place, and one that shrinks keep it? (Otherwise a trader could queue with a tiny order and make it large once it is at the front. A smaller order hurts nobody behind it.)
- The order is partly filled while the modify is on its way. Does the quantity mean the total or what is left? (Real protocols must say so; with a total, the server takes off what has been filled, and the order may be done.)
- A modified buy price reaches the best sell price. (The order would trade, so the server must match it as it would a new one.)
- The reply gets lost. Can the client send the modify again? (The same values again change nothing, not even the place, unless another modify came in between. Number the requests so that the server can tell.)
- `book` sorts on every call. Which structure would you use in real life? (A sorted map from price to a linked list of orders, and a pointer from the order id to its node.)
