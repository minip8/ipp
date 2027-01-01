**Approaches**
- Walk up from every comment until `index` or the top: O(n * depth), which is quadratic for one long chain of replies.
- Repeat "hide everything whose parent is hidden" until nothing changes: also O(n * depth) in a bad order.
- Child lists: build them in one pass, then BFS or DFS from `index`. O(n) time and space. A good answer.
- Expected without child lists: walk up, but remember what you learn. Each comment is unknown, known to stay or hidden. From an unknown comment walk up to the first known one or the top, then write that verdict on the whole path just walked. Every comment is unknown only once, so the total is O(n).
- The verdicts fit into `visible` itself by using a third value, for example 2 for "known to stay". Walk each path twice, once to find the verdict and once to write it, and the extra space is O(1).

**How it is built up in an interview**
1. Hide one comment, with any method.
2. O(n) time, with parents possibly after their replies.
3. Keep the number of visible comments right, then allow many calls.

**Common wrong turns**
- One pass from left to right, which needs every parent to come before its replies.
- Recursing up or down: a chain of 10^5 replies overflows the stack.
- Remembering only the hidden verdict. Comments that stay are then walked again and again.
- Stopping only at the top and at `index`, and so giving the verdict "stays" to a comment that was hidden before.

**Hint ladder**
1. For a single comment, how do you find out whether it has to go?
2. Two comments share most of their way up. What is computed twice?
3. Once you know the verdict for a comment, for which others do you know it too?

**Follow-ups**
- Keep a count of visible comments. (Subtract one for each comment that changes from 1 to 0, not the size of the subtree: parts of it may have been hidden before.)
- Many calls. (Build the child lists once and do not enter hidden comments. Each comment is hidden at most once, so all calls together cost O(n + calls).)
- New replies arrive between calls. (Append to the parent's child list; decide what a reply to a hidden comment means.)
- Undo a call. (Remember which comments that call changed, since others were hidden before it.)
