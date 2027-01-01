**Approaches**
- Do every walk: with 10^5 even tickets and 10^5 huts, the walks for 2 alone make 5 * 10^9 changes.
- Expected: two walks for the same prime cancel, and the order of walks does not matter. So for each prime only the parity of its number of walks counts. Find the parities, then do at most one walk per prime. The walks take `n/2 + n/3 + n/5 + ...` steps, which is O(n log log n).

**Finding the parities**
- Factor each ticket with a table of smallest prime factors up to 10^5: at most 16 divisions per ticket.
- Or without factoring: count how often each number was drawn, and for each prime `p` add up the counts of `p, 2p, 3p, ...`. This is the loop of the prime sieve, so the sieve and the sums can share it. The reference does this.
- Trial division up to the square root, at most 316 steps per ticket, is good enough in C++ and takes over a second in Python for 10^5 large primes.

**Common wrong turns**
- Changing a hut once per prime factor with repetition: 12 = 2 * 2 * 3 has one walk for 2, not two.
- Changing a hut once per ticket that shares a factor with it. Hut 6 is changed twice by ticket 12.
- Forgetting what is left after trial division: a prime above the square root.
- Mixing up hut numbers from 1 and string positions from 0.
- Sizing the sieve by the number of huts and then reading it at a larger ticket number.

**Hint ladder**
1. What is the effect of two walks for the same prime?
2. What do you need to know about each prime, then?
3. How many huts are visited in total if every prime gets one walk?

**Follow-ups**
- Tickets and questions about one hut arrive mixed. Keep the parity per prime: a ticket updates at most 6 of them, and a question adds up the parities of the primes of that hut, also at most 6.
- A walk for every divisor of the ticket instead of every prime. The same idea works with all numbers up to n, and the walks take O(n log n).
- Tickets up to 10^12. Only primes up to the number of huts matter, so dividing by those is enough, and the rest need not be factored.
- A walk for each prime factor with repetition. Now the parity of the exponents counts.
