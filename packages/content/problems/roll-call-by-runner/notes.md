**What this is testing**
Whether the candidate can write one program that runs in every node and reacts to events, instead of a recursion that sees the whole tree: what each node remembers, when it may answer, and what a repeated or missing message does.

**Approaches**
- Expected: on the first "ask", a camp asks all its children. When all of them have answered, it combines the answers with its own and sends one text up. Camp 0 reports instead. Per question it keeps the answers by child, and its finished answer.
- Lost texts: only the one who waits needs a timer. It asks those children again that have not answered. A camp that is asked again sends its finished answer once more, or does nothing if it is still waiting.
- Calm days need `2(n - 1)` texts: no camp can answer before it is asked. So there is no room for confirmations, and the timer must not be shorter than the longest way down and back, `2 * 50 * 10` minutes.

**How it is built up in an interview**
1. Only `count`, nothing gets lost.
2. `shape`: children answer in any order, so an answer must be kept with its child.
3. Texts get lost or come twice.
4. Two questions at the same time: all state is per question.

**Common wrong turns**
- Counting answers instead of remembering who answered: a repeated answer is added twice, or ends the wait too early.
- Ignoring a question that was answered before: if the answer was lost, the parent waits for ever. Counting the whole subtree again is no good either: every loss then costs as much as a new count.
- Asking the children one after the other. Right, but the time becomes the sum over all links and not the longest way.
- A short timer: in a deep tree it sends texts although nothing is lost.
- Forgetting the camp without children: nobody will ever wake it to answer.
- Reporting `count` and `shape` from one set of variables.

**Hint ladder**
1. You are a camp in the middle and a runner brings the question. What do you do now, and what do you have to remember?
2. When exactly do you know your answer? What if you have no children?
3. Nothing has come back from a child. Which things may have happened? Can you treat them all in the same way?
4. The same answer arrives twice. What in your state makes that harmless?

**Follow-ups**
- A camp is closed for good. After a number of tries, answer with what is known, and carry a mark up that says the result is incomplete.
- The number of people per camp changes, and the count is taken every hour. Now a late answer from the last hour is wrong: give each question a number.
- Camps know only their neighbours, and not who is above. The first to ask becomes the parent. What if the links have cycles?
- A chain of a million camps: the time is the trouble, not the number of texts. How long is the shape text, and who carries it how often?
- The tree changes during the count. What can "right" still mean?
