**Approaches**
- Every subset of digits: exponential.
- Try every `2` and every `1` as the one to remove: O(n^2) pairs, each compared in O(n).
- Expected: if the number of 2s is odd, remove the **last** `2`. If the number of 1s is odd, remove the **first** `1`. O(n).

**Why it works**
- There are no zeros, so a longer number is always larger. A digit with an odd count must lose at least one, and one is enough; a digit with an even count loses none. So the length is fixed and only the choice of digit is open.
- Compare removing a digit at position `i` with removing an equal one at a later position `j`. The results differ only in the places `i` to `j - 1`: the first has `s[i+1..j]` there, the second `s[i..j-1]`. The second starts with the removed digit, and the first ends with it.
- For a `2`, the second is never smaller, because it puts a largest digit in front. So remove the last `2`. For a `1` it is the other way round, so remove the first `1`.
- The two choices do not disturb each other: removing a `1` does not change which `2` is last, and removing a `2` does not change which `1` is first.

**Common wrong turns**
- Removing the last digit of each kind. `"1221"` shows nothing, since both counts are even, but `"12211"` gives `1221` instead of `2211`.
- Removing both copies of a pair, or all of a digit with an odd count: shorter is always smaller.
- Comparing candidates as integers: the number has up to 10^5 digits.
- Forgetting that the answer can be empty, as for `"12"`.

**Hint ladder**
1. Which is larger, a number with more digits or one that starts with a 2?
2. How many digits have to go, then?
3. Only the 2s are odd. Write out what is left for each choice of `2` in `"2121211"`.

**Follow-ups**
- Both counts must be odd. (A digit with an even count loses one, chosen by the same rule. It is impossible if a digit does not appear at all.)
- The smallest number, removing as few digits as possible. (Mirror the rule: the first `2` and the last `1`.)
- Digits 1 to 9. (Still one of each digit with an odd count, but the choices now affect each other. In `"122312"`, choosing the best `2` first and then the `3` leaves `1212`; the `3` first leaves `1221`.)
- Zeros are allowed too. (Leading zeros add length but no value, so the length argument breaks.)
