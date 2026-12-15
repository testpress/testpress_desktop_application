# Review Verdict

Every review must begin its top-level summary with exactly
one of the following Markdown headings:

## 🟢 Ready to merge
## 🟡 Review recommended
## 🔴 Merge blocked — Changes required

### Verdict selection

- Green: No merge blockers, non-blocking findings, or
  unresolved concerns exist within the review scope.

- Yellow: No confirmed merge blockers exist, but there
  are non-blocking findings or concerns requiring manual
  verification.

- Red: At least one confirmed merge blocker exists.

Red takes precedence over yellow, and yellow takes
precedence over green.

### Merge blockers

Classify the following as merge blockers:

- Violations of explicit merge-blocking repository rules.
- Confirmed functional regressions or correctness bugs
  with material impact.
- Confirmed security vulnerabilities with material impact.
- Significant performance or scalability regressions.
- Data corruption or data loss.

Do not classify speculative concerns, stylistic preferences,
or minor maintainability improvements as merge blockers.

### Review summary

Immediately below the verdict, report:

- Merge blockers: <count>
- Non-blocking findings: <count>
- Needs manual verification: <count>

Explicitly list every merge blocker in the top-level
summary, even when it has already been reported inline.

Label every blocking inline comment as "MERGE BLOCKER".

For manual verification items, explain what remains
uncertain and what the reviewer must verify.

Do not use a green verdict when material uncertainty
remains within the review scope.

Limit the verdict to the scope of this review.
