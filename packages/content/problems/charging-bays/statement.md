Electric bikes charge in a hall with bays `0` to `bays - 1`. Charging heats a bay up. All temperatures are whole degrees above room temperature and never fall below `0`. Write the controller that decides which bays get a fan and which are switched off.

At time 0 every bay is on, without a fan, at temperature 0 and power 0.

- `setPower(bay, power)` asks for a new power. Nothing happens until a later tick; if a bay already has a waiting request, the new one **replaces** it.
- `tick(time)` does the four steps below, in this order. It returns `[bay, status]` for every bay whose status differs from the one after the previous tick, in increasing order of `bay`. The status is `0` for on without a fan, `1` for on with a fan, `2` for off.
- `temperature(bay)` returns the temperature of the bay after the last tick.

**1. Temperatures.** In every second since the previous tick, a bay got warmer by `power - cooling` degrees (colder if that is negative, but not below 0), with the power and the cooling that the **previous** tick left it with.

**2. Switching off.** Every bay that is on and at **90 or more** is switched off. Its power becomes 0.

**3. Requests.** Every bay that is on takes the power it was asked for. A bay that is off does so only if it is **below 40**, and is then on again; otherwise its request keeps waiting. A bay that is off without a request stays off.

**4. Cooling.** Fans are given out afresh at each tick, beginning with none:

- The hall's air can carry away `air - loss * f` degrees per second, but never less than 0, where `f` is the number of fans given out so far. The bays **without** a fan, including those that are off, share it in proportion to their temperatures: a bay at `t` gets `t / sum` of it, rounded **down**, where `sum` adds up the temperatures of all bays without a fan. If `sum` is 0, everybody gets 0.
- A bay **needs a fan** if it is on, has none, and `temperature + 10 * (power - share)` is 90 or more. All bays that need one get it at the same moment.
- Then the shares are worked out again, and so on until no bay needs a fan.

A bay with a fan has a cooling of `fan` and no share of the air. The cooling of any other bay is its final share.

**Example**

```
ChargingHall(2, 6, 2, 8)
setPower(0, 10)
setPower(1, 3)
tick(0)          -> [[0, 1]]   bay 0 would reach 100 in ten seconds
tick(10)         -> []         bay 0 is at 20, bay 1 at 30
setPower(1, 20)
tick(13)         -> [[1, 1]]
temperature(1)   -> 27         its power was still 3, and the air carried away 4
tick(19)         -> [[1, 2]]   27 + 6 * (20 - 8) = 99
setPower(1, 2)
tick(29)         -> []         bay 1 is at 59, so its request waits
tick(35)         -> [[1, 0]]   bay 1 is at 35 and takes the power of 2
```

**Constraints**

- `1 <= bays <= 200`, `0 <= air, loss, fan <= 1000`, `0 <= power <= 1000`
- `0 <= time <= 10^6`, and every tick is later than the one before it
- At most `2000` calls
