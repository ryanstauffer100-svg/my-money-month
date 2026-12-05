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

## 6. Suggested amounts (`src/budget/suggest.ts`)
1. **Savings target** = your chosen 5%, 10% or 20% of (money in − bills), rounded down.
2. **Each jar's suggestion** = its average spending over the last 3 recorded months,
   rounded to the nearest cent. Jars are matched by a hidden id, so renaming a jar
   keeps its history. A jar only averages the months it existed in.
3. **Priority when money is short:** needs → savings → wants.
   - Needs (🏠) are never cut.
   - Wants (🎈) with history are all cut by the **same proportion**, each rounded down,
     so the total can never go over. The cents lost to rounding show as "left over".
   - Savings is cut only once wants reach $0.
   - If needs alone cost more than money after bills, the app warns by how much.
4. **No history:** the app says so. Food and gas get a labeled *starting guess*
   (see section 6b); every other jar keeps exactly what you typed. The app never
   makes up amounts for other jars.
5. **"Use these amounts"** copies the suggestion into the savings goal and jars.
   Using it twice gives the same result. A test checks this, because an early
   version had a feedback loop where using the suggestion changed the suggestion.

**Example:** $800 after bills, 10% savings = $80. Needs average $500. That leaves
$220 for wants, minus $30 you typed for a new Gym jar = $190 for Shopping and Fun,
which want $440. Each gets 190/440 of its average: Shopping $240 → $103.63,
Fun $200 → $86.36, and $0.01 is left over from rounding down.

## 6a. Saving up for goals (`src/budget/goals.ts`)
- **Saved** = amount already saved when the goal was made + every add − every take-out.
  The progress bar, months left and line graph all come from this one list, so they
  always agree.
- **Months left** = money still needed ÷ monthly amount, rounded **up** (a part-month
  still counts). Example: $2,000 left at $300/month = 6.67 → 7 months.
- **What-if slider** = the same formula with the extra amount added to the monthly.
- **Goals and "left to spend":** money added to goals this month first fills your
  monthly savings goal (already set aside). Only the part **above** it lowers left to
  spend. Example: $80 savings goal, $100 added to goals → $20 comes off left to spend.
- Taking money out never adds spending money back, and "already saved" doesn't count
  as this month's saving (you saved it before you used the app).

## 6b. Food and gas suggestions (`suggestEssentials` in `src/budget/suggest.ts`)
1. **Start:** average spending in the jar over up to 3 recorded months.
2. **Adjust for income:** compare money after bills now with the average of those
   same months. Move the suggestion by **half** that % change, capped at **±25%**.
   Half, because spending usually doesn't rise as fast as income.
   *Example:* average $400, money after bills up 10% → +5% → **$420**.
3. **Fit:** if all needs together cost more than money after bills, food and gas are
   lowered by the same proportion (rounded down) so needs fit.
4. **No history:** starting guess = 25% (food) or 10% (gas) of
   (money after bills − savings), rounded down, labeled "starting guess".
   *Example:* $880 after bills, 10% savings → $792 → food **$198**, gas **$79.20**.
5. Jars remember they are "food" or "gas" with a hidden tag, so renaming
   "Groceries" to "Food 🍕" keeps the suggestion. Only one food and one gas jar get one.

## 7. Upgrading saved data
Saved data has a version number. When the format changed (version 1 → 2), the app
converts old data on load instead of erasing it, and tests check the conversion.
If saved data can't be read at all, a copy is kept rather than overwritten.

## 8. Design choices worth mentioning in an interview
- **Pure functions:** each function takes the data and returns new data without
  changing anything else, which makes every rule easy to test.
- **Tests cover the edge cases:** leap years, the last day of the month, rounding,
  removed jars, the clock going backward, and months away from the app.
- **Privacy by design:** all data stays on the phone, with no accounts and no tracking.
