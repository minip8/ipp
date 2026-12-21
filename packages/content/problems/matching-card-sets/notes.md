**Approaches**
- Brute force over triples: O(n³) checks; fine for 81 cards, hopeless for 10^5.
- Parse each card into a code: each word names its attribute (the value sets do not overlap), so order does not matter. Encode the card as a base-3 number from 0 to 80 and count how many cards have each code.
- Key fact: for attribute values x and y, the third value that completes a match is x if x = y and the remaining value otherwise, which is `(-x - y) mod 3`. So two cards determine the unique third card that completes a set.
- Expected: loop over pairs of **distinct** codes a < b, compute the completing code c, and if c > b add `cnt[a] · cnt[b] · cnt[c]` (each set of three distinct codes counted once). Add `C(cnt[a], 3)` for three copies of the same card (all attributes equal: a match). Two equal cards and a third different one never match. O(n + 81²).
- Pair-based counting directly over cards (for each pair i < j look up the completing card's count among later positions) is O(n²): too slow for 10^5 but a reasonable intermediate step.

**Common wrong turns**
- Assuming a fixed word order when parsing.
- Forgetting duplicates: three identical cards do match; the count of such triples is C(c, 3), not c.
- Counting each set three times (once per pair) and not dividing, or dividing when the loop already counts once.
- Overflow: up to C(10^5, 3) ≈ 1.7·10^14.

**Hint ladder**
1. How many different cards exist? Does the order of cards in the input matter for the answer?
2. Given two cards, how many cards complete them to a matching set?
3. Count the cards by kind, then count sets over kinds; what about sets that use the same kind more than once?

**Follow-ups**
- Find whether any matching set exists among the cards on the table (the game's real question), and return one.
- The largest collection of cards with no matching set ("cap set").
- k attributes and m values per attribute.
