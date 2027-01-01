A chat app wants to know which of its users have the widest circle. Two users are **contacts** if at least one message has gone from one to the other, in either direction. A user's **circle** is the number of different contacts they have.

- `ChatStats()` starts with no messages.
- `send(sender, receivers)` records one message from `sender` to every user in `receivers`. The receivers of a message do not become contacts of each other.
- `widest()` returns the user with the largest circle, or `-1` if there are no messages yet.
- `top(k)` returns the `k` users with the largest circles, largest first. Only users with at least one contact are listed, so the answer is shorter if there are fewer than `k` of them.

Users are numbers. Of two users with equally large circles, the one with the **smaller number** comes first, in `widest` as well as in `top`.

**Example**

```
send(4, [7, 2])
send(7, [4])
widest()          -> 4             4 knows 2 and 7; the reply adds nothing
send(9, [7])
top(3)            -> [4, 7, 2]     circles of 2, 2 and 1
send(9, [2, 5])
widest()          -> 9             9 knows 2, 5 and 7
top(10)           -> [9, 2, 4, 7, 5]
```

**Constraints**

- `0 <= sender, receivers[i] <= 10^9`
- `1 <= receivers.length <= 100`; the receivers of a message are all different, and the sender is not one of them
- `1 <= k <= 100`
- At most `5000` calls; all messages together have at most `2 * 10^4` receivers
