Members of a shared workshop pay each other in credits. Write the book that keeps their accounts. It is built in four parts; finish and test each part before the next.

`time` is the first argument of every call, and every call has a **later** time than the one before. A call that fails changes nothing.

**Part 1: accounts**

- `CreditBook(hold)` starts with no accounts. `hold` is used in part 3.
- `open(time, id)` opens account `id` with 0 credits and returns `true`. It returns `false` if `id` was ever opened before.
- `deposit(time, id, amount)` adds `amount` and returns the new balance, or `-1` if there is no account `id`.

**Part 2: activity**

- `mostActive(time, k)` returns the ids of the `k` accounts with the most **activity**, highest first and equal ones by smaller id. If there are fewer than `k` accounts, it returns all of them. A deposit adds its amount to the activity of its account. Part 3 adds to it too.

**Part 3: offers**

- `offer(time, sender, receiver, amount)` takes `amount` out of the sender's balance and holds it until the receiver accepts. It returns the offer's number: successful offers are numbered `1, 2, 3, ...`. It returns `-1` if either account does not exist, if they are the same account, or if the sender's balance is less than `amount`.
- `accept(time, id, number)` pays offer `number` to its receiver and returns `true`. It adds the amount to the activity of the sender **and** of the receiver. It returns `false` if `id` is not the receiver of that offer, or if the offer does not exist, was already accepted or has expired.
- An offer made at time `t` **expires** at time `t + hold` if it was not accepted before. At exactly that time the amount goes back to the sender. Expired offers add no activity.

**Part 4: merging and looking back**

- `merge(time, keep, gone)` merges account `gone` into account `keep` and returns `true`, or returns `false` if either does not exist or they are the same. `keep` gets the balance and the activity of `gone`, and takes its place as sender or receiver in every open offer. An offer between the two stays open, with `keep` on both sides. Account `gone` no longer exists afterwards.
- `balanceAt(time, id, at)` returns the balance of account `id` at the earlier or present time `at`, with everything that happened at `at` itself included, or `-1` if there is no account `id` now. Before it was opened, an account's balance was 0. An account that others were merged into also takes over their **past**: for a time before a merge, the answer is the sum of their balances at that time.

**Example**

```
CreditBook(10)
open(1, 5)            -> true
open(2, 8)            -> true
deposit(3, 5, 100)    -> 100
offer(4, 5, 8, 60)    -> 1
deposit(5, 5, 1)      -> 41
accept(7, 8, 1)       -> true
mostActive(8, 2)      -> [5, 8]    161 and 60
offer(9, 5, 8, 30)    -> 2
accept(19, 8, 2)      -> false     expired at 19
balanceAt(20, 5, 18)  -> 11
balanceAt(21, 5, 19)  -> 41        the 30 came back at 19
merge(22, 8, 5)       -> true
balanceAt(23, 8, 22)  -> 101
balanceAt(24, 8, 6)   -> 41        account 8 had 0 and account 5 had 41
deposit(25, 5, 10)    -> -1
```

**Constraints**

- `1 <= hold <= 10^9`, `1 <= time <= 10^9`, `0 <= at <= time`
- `1 <= id, amount, k <= 10^9`; `1 <= number <= 10^9`
- At most `3000` calls
