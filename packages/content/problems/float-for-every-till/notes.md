In the reported version the accounts have names and any plan that works is accepted. The fixed order here only gives each test one answer. Most of the interview is the discussion afterwards, so the code should take 15 minutes at most.

**Approaches**
- Follow the rule literally and search for both tills again before every move: O(n^2).
- Expected: two pointers, one to the next short till and one to the next till with spare money. Move `min(need, spare)`, which settles at least one of the two, and advance. O(n).

**Why two pointers are enough**
A till never changes sides: a short till is filled to at most `minimum`, and a till with spare money is emptied to at least `minimum`. So neither pointer ever has to go back.

**Common wrong turns**
- Advancing both pointers after every move although only one till is settled.
- Producing moves of `0`, for tills that hold exactly `minimum`.
- Running past the end when the money is too little in total, or when no till is short.
- Working out the needs from the old balances after some moves have been made.

**Hint ladder**
1. For one short till and one till with spare money, how much should move?
2. After that move, what is certain about at least one of the two?
3. Can a till that has been settled become short again?

**Follow-ups**
- *How do you check somebody else's plan?* Replay it on a copy of the balances. Amounts are positive, tills exist, no till pays out more than it holds, the total is unchanged, and at the end every till has the minimum if there is enough money for that. This accepts every valid plan, so it is the right test when the order is free, as in the reported version.
- *How many moves can this plan have?* At most (short tills + tills with spare money - 1), because every move settles a till, and if all of them get settled, the last move settles two.
- *As few moves as possible.* Every short till needs at least one move. Whether one each is enough means packing the needs into the spare amounts, which is bin packing and hard in general. Use a heuristic (largest need first, from the till whose spare money fits most closely) or a search for small inputs.
- *There is too little money. What is the best plan?* Agree on a goal first. To get the most tills to the minimum without making any till shorter, fill the smallest needs first. If short tills may be emptied as well, `total / minimum` tills, rounded down, can be filled.
- *These are real bank accounts.* Give every transfer an id so that a retry cannot pay twice, book both sides in one transaction, record each state change, and check the balance again just before moving. After a failure, work out a new plan from the current balances instead of continuing the old one blindly.
- *Bring all balances to exactly zero, some of them negative.* The same two pointers work if the sum is zero. To audit it, keep an append-only list of entries that must add up to zero, and recompute every balance from it.
