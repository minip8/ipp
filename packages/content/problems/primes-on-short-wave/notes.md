**Approaches** (`n` digits)
- Try every cut recursively: right, but the number of messages grows exponentially.
- Expected: dynamic programming over prefixes. `ways[i]` is the number of messages that give the first `i` digits, with `ways[0] = 1`. A number has at most six digits, so `ways[i]` is a sum of at most six earlier values: `ways[j]` for every prime `digits[j..i-1]` that does not start with `0`. O(6n), after a sieve up to 10^6.
- Without the sieve, trial division by the 168 primes below 1000 costs up to 50 million divisions for the longest input. The sieve costs about 2 million steps once, whatever `n` is. Ask the candidate to compare the two.

**Common wrong turns**
- Looking at all earlier positions instead of the last six. This makes it O(n^2) pieces and the pieces long numbers.
- A piece `07`: its value 7 is prime, but it has a leading zero. A piece that starts with `0` is never allowed, as `0` itself is not a prime either.
- Counting 1 as a prime.
- Stopping at the first prime that fits. `13` and `137` may both lead to messages.
- Top-down recursion with a memo is fine in principle, but 5 * 10^4 levels are too deep for the call stack in Python.
- Taking the answer modulo only at the end: slow in Python, overflow in C++.

**Hint ladder**
1. How long can the last number of the message be?
2. If you know the last number, what is left to count?
3. You will ask "is this prime?" up to 300,000 times, always below a million. What can you prepare?

**Follow-ups**
- The digits arrive one at a time and the count is wanted after each. (Keep the last six counts and the last six digits.)
- Return the message with the fewest numbers, or the number of messages with exactly `k` numbers. (Minimum instead of sum; a second index for `k`.)
- Return one message, not the count. (Remember for each prefix one prime that ends it, and walk back.)
- Primes up to 10^12. (A sieve is too big. Look back 12 digits and test each piece with Miller-Rabin; fixed bases make it exact in this range.)
- When is the answer `0`? (For example when the last digit is 0, 4, 6 or 8, as no prime ends in it. The digits 1 and 9 at the end need a longer last number.)
