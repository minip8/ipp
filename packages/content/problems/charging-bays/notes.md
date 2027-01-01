**What this tests**
No trick: a long specification with a fixed order of steps, turned into code that stays readable. Good candidates write one short method per step and keep the state of a bay in one place (temperature, power, waiting request, on or off, fan, cooling).

**Expected solution**
Store for each bay the `cooling` chosen at the last tick. Then step 1 is `max(0, temperature + seconds * (power - cooling))`: power and cooling do not change between ticks, so the temperature moves in one direction and the whole gap can be taken in one go. Steps 2 and 3 are one pass each. Step 4 is a loop that computes the free air and the sum, collects every bay that needs a fan, and stops when there are none. Each round takes O(bays), and there are at most `bays + 1` rounds.

**Common wrong turns**
- Taking a request at once in `setPower`, or before the temperatures are settled: the past seconds ran on the old power.
- Recomputing the shares in step 1 from the new temperatures. They were fixed at the previous tick.
- Giving out fans one by one while walking over the bays. Later bays then see less air and other shares than earlier ones, and the result depends on the numbering.
- Stopping after one round. A new fan takes away air, so another bay may now need one. (It also takes a bay out of the sharing, so the others can just as well get more.)
- Leaving bays that are off out of the sharing. They are often the hottest ones and take most of the air.
- Dropping the waiting request of a bay that is switched off, or that is still too hot.
- Comparing the status with the one in the middle of the tick. Fans are given out afresh, so a bay that keeps its fan must not be reported.
- 32-bit overflow in `air * temperature`: a bay can heat up for 10^6 seconds at 1000 degrees each before the next tick looks at it.
- Floating-point shares. Multiply first, then divide whole numbers.

**Hint ladder**
1. What do you have to remember about a bay from one tick to the next?
2. Which power and which cooling were in force during the seconds that just passed?
3. In step 4, what changes for the other bays when one bay gets a fan?

**Follow-ups**
- A bay near the limit switches its fan on and off at every tick. Use two limits, as for switching off (90) and on again (40).
- A bay crosses 90 long before the next tick. Compute when: the first whole second with `temperature + s * (power - cooling) >= 90`, and have the controller ask to be woken then.
- Only a limited number of fans: who gets them? Hottest forecast first is natural; each fan then changes the forecasts of the rest.
- Thousands of bays, few of them changing. The sharing depends on all temperatures, so each tick still has to look at every bay.
- How would you test this? One test per step, then invariants: after a tick no bay that is on is at 90 or more, and no bay without a fan still needs one.
