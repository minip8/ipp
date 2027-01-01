**Approaches**
- Go through the days one by one and look at every subscription: right, but one call can jump 10^9 days.
- Jump to the earliest due day by scanning all subscriptions: no longer depends on the days, but costs O(subscriptions) for every `advance`, even one that charges nothing.
- Expected: a heap of `(due day, house, box, subscription id)`. `advance` takes entries while the due day is not after the new day, makes the charge, and puts the next one in. The heap order is exactly the order asked for. `cancel` only forgets the subscription, and an entry whose id is not the current one is skipped when it comes out. O(log n) for each charge and call.

**Common wrong turns**
- Cancel, then subscribe again before the old due day: the old entry is still in the heap and charges the house twice. Checking "is the house subscribed?" is not enough. Give every subscription its own id, or keep its next due day and skip entries with another day.
- Taking one charge per subscription in `advance`. A long jump can contain many, and they mix with those of other houses.
- Collecting all charges house by house and forgetting to sort by day first.
- Storing the price in the heap entry or in the subscription, so that a changed offer has no effect.
- Moving dates that are already due when the offer changes.
- Setting the calendar to the new day first and counting the next due day from there instead of from the due day.
- Leaving out charges due exactly on the new day.
- 32-bit totals: 3 * 10^4 charges of 10^6 cents are 3 * 10^10.

**Hint ladder**
1. Where is the next day on which anything happens? What do you need in order to find it quickly?
2. What happens to the next charge of a subscription once this one is made?
3. A house cancels and subscribes again on the same day. What is now in your data, and how do you tell old from new?

**Follow-ups**
- Somebody calls `advance(10^9)` with a box that comes every day, and only the totals matter. Count instead of stepping: from the next due day `d` to the new day `t` there are `(t - d) / every + 1` charges, rounded down, if `t >= d`. Nothing can change within one `advance`, so this is exact.
- Cancelled entries stay in the heap until they are due. If people cancel far more than they stay, rebuild the heap when more than half of it is dead.
- Houses that subscribed earlier should keep their old price: store a version of the offer with the subscription.
- A charge fails because the card was refused. When is it tried again, and does the next due day move?
- Bill by calendar month: what is one month after 31 January?
- The program crashes in the middle of `advance`. How do you make sure that no charge is made twice? Give each charge a key made of the subscription and the due day.
