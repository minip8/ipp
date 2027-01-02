**What this is testing**
Turning a weak answer into a yes-or-no question about a range. The budget leaves two calls to spare.

**Approaches**
- Listen at every post: n + 1 calls.
- Two calls for each halving: listen at two neighbouring places in the middle, which tells the side. Right, but about 2 log n calls.
- Expected: after places `a` and `b`, the answer tells on which side of the middle of `a` and `b` the sheep is. So each **new** place gives a full comparison with the last one, if it is chosen well: for a range `lo..hi` and the last place `a`, take `b = lo + hi - a`, the mirror image. Then the middle of `a` and `b` is the middle of the range.
- Starting at post 0, this needs at most `floor(log2(n + 1)) + 1` calls. No method can always do with fewer: the first call tells nothing, and "the same" can only ever mean one post, so `q` further calls tell apart at most `2^(q+1) - 1` posts.

**Common wrong turns**
- Keeping the mirror image inside `0..n`. The splits become uneven, and it can take nearly twice as many calls. For `n = 1000` such a version needed 16 to 18.
- Mixing up "louder" with "to the right". Louder after a step to the left means the left side.
- Ignoring "the same". It gives the answer at once: the post in the middle.
- Taking the 0 of the first call for an answer.
- If the last place is exactly the middle of the range, its mirror image is the same place and tells nothing. Starting at an end avoids this: the last place is then never strictly inside the range.

**Hint ladder**
1. You listened at 20 and then at 30, and it got louder. Where can the sheep be?
2. You know that it is between 40 and 60, and you are at 30. Where do you go to learn which half it is in?
3. What if that place is past the end of the fence?

**Follow-ups**
- Write the other side too: the program that answers. What does it have to remember? Only the last place.
- You may only listen at posts `0..n`. How many calls do you need now? (Much harder to do well.)
- The answer compares with the **best** place so far instead of the last one. What changes?
- Once in a while the answer is wrong. How would you still find the sheep?
- The sheep is in a field instead of on a line.
