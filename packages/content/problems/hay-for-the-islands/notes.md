**What this is testing**
Writing one method with an all-or-nothing rule inside somebody else's code, and reviewing that code while using it. A good candidate reads the helpers before relying on them.

**The missing method**
Plan first, then change. Check the order, get the boats in question, and compare their total room with the order. Only then load them, one after another. The sum must be wider than 32 bits in C++.

**The faults in the rest**
| where | what is wrong | effect |
|---|---|---|
| `between` | `<=` at the first time | a boat that leaves exactly at `ready` is not used |
| `is_before` | compares departures only | boats with the same departure are filled in the order in which they were added |
| `is_valid` | lets 0 bales through | an empty order is booked, and `cancel` returns `true` for it |
| `cancel` | the booking is not removed | the order is still listed, and a second cancel frees the same room again, so the boat is overbooked later |

**What is right**
- `add` looks for the place from the back. With a comparison that sees the numbers too, the list stays sorted.
- `between` stops at the first boat that leaves too late, because the list is sorted.
- `unload` needs no check as long as each booking is undone once.

**Common wrong turns**
- Loading boats while going along, and returning when the hay does not fit. Undoing it is possible, but easier to get wrong.
- Listing boats that are full already with 0 bales.
- Writing around a fault, for example asking `between` for `ready - 1`, and leaving the helper wrong for the next user.

**Hint ladder**
1. When do you know that an order fits? What must not have happened before that?
2. Try an order that is ready at the very minute a boat leaves.
3. What does the program still know about an order after `cancel`?
4. Two boats leave at the same time. Who decides which comes first?

**Follow-ups**
- 100,000 boats and as many orders, no cancels. What is slow? (Going through boats that are full. Each boat fills up once, so a structure that skips full boats makes the filling cheap: each order uses boats that it fills completely, and at most one more.)
- How do you find the total room between two times quickly? (A Fenwick or segment tree over the boats in order of departure; if boats are added later too, a balanced tree, or collect all departures first.)
- Two threads process orders at the same time. What goes wrong? (Both see the same room, and both load. The check and the loading must be one step: one lock, one thread that does all bookings, or a reservation that is confirmed later.)
- A boat is cancelled. What should happen to its orders? (Take each of them off completely and process it again, in a fixed order; some may no longer fit.)
- Would filling the latest boat first be better? (It keeps early boats free for urgent orders, but hay arrives later. That is a question for the customer.)
