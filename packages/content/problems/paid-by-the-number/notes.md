**What this is testing**
Whether the candidate sees that a question and a count can replace the data, and can write that as a program that reacts to messages. Ask for the cost of each idea before any code.

**Approaches**
- Send everything to shed `0`: right and short, but it costs almost `n`.
- Expected: shed `0` halves the range of possible weights. It sends `x`, every shed answers how many of its weights are at most `x`, and the sum tells on which side the answer is. The range has about `2^31` values, so 31 rounds of 2 numbers per shed, plus one round for `n`: 64 per shed, whatever `n` is. Each shed sorts once and then answers by binary search.
- Random pivot: pick a weight that is still possible, from a shed chosen in proportion to how many such weights it has, and count. About `2 ln n` rounds on average with a few numbers each. It needs no known range of weights.

**Common wrong turns**
- The middle one of the middle weights of all sheds. That is a guess, not the answer.
- Forgetting that shed `0` has weights too, or that it gets no answers at all if it is alone.
- Counting weights **below** `x` but moving the bounds as if it were "at most `x`": wrong with equal weights, or never ends.
- In C++, `(low + high) / 2` rounds towards zero. With `low = -4` and `high = -3` it gives `-3` for ever.
- Sending "drop these weights" and then the next question as two telegrams: the second can arrive first. Put all that a question needs into it.
- `while` loops that wait for answers inside `start()`. Nothing can arrive until the method returns, so the loop has to become state.

**Hint ladder**
1. What does it cost to bring all weights to one shed? What is the smallest useful thing that a shed could say instead?
2. If I tell you a weight `x`, how can you find out whether the answer is above it?
3. How many such questions do you need, and what does one of them cost?
4. An answer arrives. How do you know that the round is over, and what do you do then?

**Follow-ups**
- The most common weight. Counts per shed are not enough: the winner may be first nowhere. Send each pair of value and count to a shed chosen by a hash of the value. Each shed then knows its own best, and shed `0` compares those. What if nearly all values are different?
- Sort everything, so that shed 0 has the smallest weights and so on. Each shed sends a sample, shed `0` picks the limits between the sheds, and then every weight moves at most once.
- Shed `0` is the bottleneck for 10,000 sheds. Ask along a tree and add up the counts on the way.
- Fewer rounds: ask about 15 values at once. What happens to the cost?
- Telegrams get lost, or come twice. What has to be in them?
