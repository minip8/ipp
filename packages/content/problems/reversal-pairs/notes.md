**Approaches**
- Brute force: test every pair, O(n² · d). Too slow at n = 10^5.
- Expected: rearrange the condition to `nums[i] - rev(nums[i]) == nums[j] - rev(nums[j])`. Every number maps to a key `x - rev(x)`; a pair is balanced exactly when the keys match. Count keys in a hash map: each new number forms a balanced pair with every earlier number of the same key (add the count before incrementing), or sum `c·(c-1)/2` per key. O(n · d) time, O(n) space, with d ≤ 10 digits.

**Common wrong turns**
- Not spotting the rearrangement and trying something cleverer with the original equation.
- Overflow: `x - rev(x)` is fine in 64 bits, but `rev(10^9)` is 1 and `rev(999999999)` fits in 32 bits; still, use 64-bit for the key in C++ and Java to be safe. The pair count itself reaches ~5·10^9: take the modulus as you go or accumulate in 64-bit.
- Taking `c·(c-1)/2` modulo before the division (divide first, or use the running-count method).
- Reversing via strings is fine but slower; arithmetic reversal is a nice touch.

**Hint ladder**
1. The condition mixes i and j on both sides. Can you separate them?
2. Move everything about i to one side and everything about j to the other.
3. Now two indices pair up when they share a value. How do you count pairs that share a value?

**Follow-ups**
- Count pairs where `nums[i] + rev(nums[j])` is divisible by some m. (Key by residues instead.)
- The same idea is "canonicalise, then hash-count": where else does it apply? (Anagram groups, rectangles with equal ratios, equivalent dominoes.)
- Return the pairs themselves rather than their count: what does that cost?
