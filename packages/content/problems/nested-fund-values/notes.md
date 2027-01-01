**Approaches**
- Recursion without a memo: right on small inputs, but a fund shared by many others is valued again on every path to it, which is exponential in the depth.
- Expected: depth-first with a memo and three states (not seen, in progress, done). Reaching a fund in progress is a cycle. O(funds + holdings).
- Equally good: topological order. Count the holdings of each fund that are not valued yet, start from the stocks, and value a fund when its count reaches zero. Funds in or above a cycle, or above an unknown name, never reach zero and stay at -1.

**Common wrong turns**
- Valuing funds in input order, so a sub-fund listed later is missing or zero.
- Flattening each fund to stock weights first. That rounds once instead of once per fund and gives 1826 in the example.
- Floats, or rounding each holding instead of the sum.
- 32-bit overflow: `weight * price` reaches 10^13, although every value fits in 32 bits.
- Returning -1 for a fund on a cycle but not for the funds that hold it, or adding the -1 into the sum.
- Treating any fund met twice as a cycle. Two funds may share a sub-fund.

**Hint ladder**
1. What must be known before a fund can be valued?
2. Two funds hold the same third fund. How often do you value it?
3. While valuing a fund you meet it again. How do you tell that from a fund you have already finished?

**Follow-ups**
- One stock price changes. Which funds need a new value, and in what order?
- Prices tick thousands of times a second. What would you precompute, and what does rounding per fund do to that?
- Report the cycle itself, not only that there is one.
- The fund trades away from its fair value. What would you need to know before calling that an arbitrage?
