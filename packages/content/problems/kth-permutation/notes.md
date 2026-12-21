**Approaches**
- Generating permutations one by one (or `next_permutation` k - 1 times): O(k · n), hopeless for k near 15!.
- Expected: the factorial number system. With `k0 = k - 1` (0-based), the first element is the `k0 / (n-1)!`-th smallest of the remaining numbers, because each choice of first element owns a block of `(n-1)!` permutations. Remove it, set `k0 %= (n-1)!`, repeat with `(n-2)!`, and so on. O(n²) with a list (fine for n ≤ 15), O(n log n) with a Fenwick tree.

**Common wrong turns**
- Off-by-one: forgetting to convert k to 0-based.
- Overflow: 15! ≈ 1.3·10^12 needs 64-bit k and factorials.
- Returning a string by concatenating digits (ambiguous once n ≥ 10).

**Hint ladder**
1. How many permutations start with 1? With 2?
2. So which block of permutations does k fall in, and what does that say about the first element?
3. Repeat on the remaining elements with what is left of k.

**Follow-ups**
- The inverse: given a permutation, return its rank (count smaller remaining elements, with a Fenwick tree for large n).
- Permutations of a multiset (repeated elements): block sizes become multinomial coefficients.
- n up to 10^5 with k small: only the last ~20 positions change.
