"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against walking every chain from every date with calendar arithmetic."""
import calendar, json, random, re, importlib.util, pathlib
from datetime import date, timedelta

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def nth(start, step, k):
    """The date k steps after the first one."""
    if step != "monthly": return start + timedelta(days=k * (7 if step == "weekly" else 1))
    year, month = start.year, start.month
    for _ in range(k): year, month = (year + 1, 1) if month == 12 else (year, month + 1)
    return date(year, month, min(start.day, calendar.monthrange(year, month)[1]))


def brute(charges):
    rows = []
    for what in {tuple(c[1:]) for c in charges}:
        dates = sorted({date.fromisoformat(c[0]) for c in charges if tuple(c[1:]) == what})
        best = None
        for step in ("daily", "weekly", "monthly"):
            for start in dates:
                count = next(k for k in range(1, len(dates) + 2) if nth(start, step, k) not in dates)
                if count >= 3 and (best is None or count > best[2]): best = (step, start.isoformat(), count)
        if best: rows.append([*what, best[0], best[1], str(best[2])])
    return sorted(rows, key=lambda r: (r[0], int(r[1]), r[2]))


def check_input(charges):
    assert len(charges) <= 10**4
    for day, merchant, amount, currency in charges:
        assert re.fullmatch(r"\d{4}-\d\d-\d\d", day) and 2000 <= date.fromisoformat(day).year <= 2099
        assert re.fullmatch("[a-z-]{1,20}", merchant) and re.fullmatch("[A-Z]{3}", currency)
        assert re.fullmatch("[1-9][0-9]*", amount) and int(amount) <= 10**9


def case(id, hidden, charges, explanation=None):
    check_input(charges)
    got = mod.Solution().findRecurring([list(c) for c in charges])
    if len(charges) <= 400: assert got == brute(charges), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "findRecurring", "args": [charges]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def on(days, merchant="gym", amount="2500", currency="EUR"):
    return [[d if isinstance(d, str) else d.isoformat(), merchant, amount, currency] for d in days]


def chain(start, step, n):
    return [nth(date.fromisoformat(start), step, k) for k in range(n)]


def rand(rng, subscriptions, noise, longest, first_year, years):
    """Chains with a few dates missing, plus one-off charges that use the same keys."""
    start, span = date(first_year, 1, 1), 365 * years
    keys = [(rng.choice(["gym", "gas", "tea-bar", "tv"]), rng.choice(["90", "250", "1100"]), rng.choice(["EUR", "GBP"]))
            for _ in range(subscriptions)]
    out = []
    for key in keys:
        begin = start + timedelta(days=rng.randrange(span))
        if rng.random() < 0.4: begin = begin.replace(day=calendar.monthrange(begin.year, begin.month)[1])
        days = chain(begin.isoformat(), rng.choice(["daily", "weekly", "monthly", "monthly"]), rng.randint(2, longest))
        out += on([d for d in days if d.year <= 2099 and rng.random() > 0.05], *key)
    for _ in range(noise if keys else 0):
        out += on([start + timedelta(days=rng.randrange(span))], *rng.choice(keys))
    rng.shuffle(out)
    return out


rng = random.Random(12)
for i in range(1500):
    charges = rand(rng, rng.randint(1, 5), rng.randint(0, 40), 9, 2023, 1)
    check_input(charges)
    assert mod.Solution().findRecurring([list(c) for c in charges]) == brute(charges), charges
for i in range(300):  # dense dates, so that chains of all steps compete
    first = date(rng.choice([2023, 2024, 2027]), rng.choice([1, 11]), 1)
    charges = on([first + timedelta(days=d) for d in range(130) if rng.random() < 0.75])
    assert mod.Solution().findRecurring([list(c) for c in charges]) == brute(charges), charges

big = on(chain("2031-01-01", "daily", 2400), "gas", "90") + on(chain("2003-05-31", "monthly", 900), "tv", "1100") + rand(rng, 60, 700, 30, 2040, 4)
rng.shuffle(big)
tests = [
    case("s1", False, on(["2026-03-31", "2026-01-31", "2026-02-10", "2026-02-28"]) + on(["2026-02-28", "2026-03-28"], "gym", "900")
         + on(["2026-03-02", "2026-03-16", "2026-03-09"], "baker", "320"),
         "The baker's dates are seven days apart. The gym's 2500 came on 31 January, on the last day of February, which has no 31st, and on 31 March."),
    case("s2", False, on(["2027-05-01", "2027-05-02", "2027-05-03", "2027-05-08", "2027-05-15"], "kiosk", "150"),
         "Daily from 1 to 3 May and weekly on 1, 8 and 15 May both have three dates. Daily comes first."),
    case("s3", False, on(["2024-02-28", "2024-03-28", "2024-03-31"], "tv", "999") + on(["2024-06-01", "2024-06-02", "2024-06-02"], "tv", "50")
         + on(["2024-07-05"], "tv", "70") + on(["2024-07-06"], "tv", "70", "GBP") + on(["2024-07-07"], "tv", "70"),
         "From 28 February the next date is 28 March, and 28 April is missing. The charges of 50 fall on only two different dates. The charges of 70 are not all in one currency."),
    case("h-empty", True, []),
    case("h-leap", True, on(["2024-04-30", "2024-01-31", "2024-03-31", "2024-02-29"]) + on(["2023-01-30", "2023-02-28", "2023-03-30"], "tv")),
    case("h-year-end", True, on(chain("2026-11-30", "monthly", 5)) + on(chain("2026-12-30", "daily", 4), "tv") + on(chain("2026-12-20", "weekly", 4), "gas")),
    case("h-amount-order", True, on(chain("2026-01-05", "weekly", 3), "gym", "900") + on(chain("2026-01-05", "weekly", 3), "gym", "2500")
         + on(chain("2026-01-06", "weekly", 3), "gym", "900", "CHF") + on(chain("2026-01-06", "weekly", 3), "gym-bar", "1000000000")),
    case("h-thirtieth-before", True, on(["2026-05-31", "2026-04-30", "2026-06-30", "2026-07-31", "2026-08-31", "2026-07-30"])),
    case("h-two-same-price", True, on(chain("2026-02-17", "monthly", 4)) + on(chain("2026-02-03", "monthly", 4)) + on(chain("2026-01-09", "monthly", 3))),
    case("h-long-daily", True, on(chain("2026-01-01", "daily", 100))),
    case("h-last-days", True, on(["2099-10-31", "2099-11-30", "2099-12-31", "2099-12-30", "2099-12-29"]) + on(["2000-01-01", "2000-02-01", "2000-03-01"], "tv")),
]
for i, args in enumerate([(4, 10, 6, 2024, 1), (12, 60, 12, 2027, 2), (15, 200, 20, 2099, 1), (20, 150, 15, 2023, 3)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *args)[:400]))
tests.append(case("h-large", True, big))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", len(big))
