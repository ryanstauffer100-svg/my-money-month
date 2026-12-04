# How the budget math works

All of the math lives in `src/budget/`. It has no screen code, and every rule
below has an automatic test in `src/budget/__tests__/` (run `npm test`).

## 1. Money is stored in whole cents
$4.99 is stored as the integer `499`. Computers store decimals like 0.1 slightly
inaccurately (in JavaScript, 0.1 + 0.2 = 0.30000000000000004), so small errors can
build up over many purchases. Integers add and subtract exactly. Typed amounts are
turned into cents straight from the text ("12.5" → 1250), so they're never a
decimal number at any point. This is the same approach banks and payment companies use.

## 2. The main numbers
| Name | Formula |
|---|---|
| Money in | sum of paychecks, allowance and other income |
| Bills | sum of this month's bills |
| **Spendable** | money in − bills − savings goal |
| **Left to spend** (the big number) | spendable − everything spent this month |
| **Per day** | left to spend ÷ days left in the month (counting today), rounded **down** to the cent |
| Free to put in a jar | spendable − total planned in jars |

The savings goal comes out *before* spending ("pay yourself first"), so the big
number already protects your savings.

Per day is rounded down so the app never says you can spend more than you have.
If you're over for the month, per day shows $0.

**Example (December 4, 28 days left):** $1,200 in − $450 bills − $100 goal = $650
spendable. After spending $79.99, $570.01 is left, which is about $20.35 a day
(570.01 ÷ 28 = 20.3575, rounded down).

## 3. Jars
- Each jar has a **planned** amount (carries over) and a **spent** amount (resets monthly).
- Left in jar = planned − spent. The jar is **over** (red bar) only when spent is
  *more than* planned; landing exactly on the limit is fine.
- The bar's fill is spent ÷ planned, capped at full.
- **Warning:** if the jars' planned amounts add up to more than spendable, the app
  says by how much.
- Removing a jar mid-month keeps its spending counted until the month ends, so
  "left to spend" can't jump up just because a jar was deleted.

## 4. Undo
The app remembers only the last "Spent" tap (jar + amount). Undo subtracts it and
forgets it, so the same tap can't be undone twice.

## 5. The new-month reset
Each time the app opens, it compares the phone's current month ("2027-01") with
the month the data belongs to ("2026-12"). If the calendar has moved forward:
1. A snapshot of the old month goes into History.
2. Each jar's *spent* goes back to $0, and jars removed during the month disappear.
3. Undo is cleared.

Income, bills, the savings goal and the jars' planned amounts carry over. If the
phone's date moves *backward* (for example, the clock was changed), nothing is reset,
so data can't be lost.

**History snapshot:** saved = money in − bills − spent (what really stayed in your
pocket). Goal met = saved ≥ savings goal. Extra saved = saved − goal (never below $0).

## 6. Design choices worth mentioning in an interview
- **Pure functions:** each function takes the data and returns new data without
  changing anything else, which makes every rule easy to test.
- **Tests cover the edge cases:** leap years, the last day of the month, rounding,
  removed jars, the clock going backward, and months away from the app.
- **Privacy by design:** all data stays on the phone, with no accounts and no tracking.
