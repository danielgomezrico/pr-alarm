# Calibration, December 2026

**Result: the alarms do not predict which PRs get reverted.** They state a policy (what we choose to have a human look at), not a probability of failure.

## Method

- 132 merged PRs later undone with GitHub's revert button, 180 ordinary merged PRs from the same nine public repos and period.
- PRs over 300 files are missing (API limit). Search order makes the sample recent, not random.
- Rules were scored as written first; repos were split into a tuning half and a holdout half.

## Numbers

- Threshold 6: 15% of reverted PRs alarmed, 16% of ordinary ones.
- Threshold 3 looked good on the tuning half (24% vs 12%) and failed on the holdout (30% vs 35%). So nothing was tuned.
- AUC within a repo (0.5 = coin flip): raw lines 0.55, production lines 0.56, soft score 0.54, hard alarm 0.49.
- Median PR: 22% of changed lines are effective production code. 65 of 312 PRs have none.

## Reading it

- Every PR here had already passed human review, and risky-looking ones probably got more of it. Reverts measure what reviewers missed, not what needed review.
- `No alarm` must never be worded as "safe": 85% of reverted PRs had no alarm.
- The production-only count is the part the data supports, so the UI leads with it.

## Reproduce

```bash
node scripts/calibrate-fetch.ts        # needs `gh` signed in
node scripts/calibrate.ts all --misses --false
```
