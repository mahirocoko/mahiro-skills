# Task and recovery review

Start with one concrete goal and a realistic starting state. Trace what the
person knows before acting, what the action actually does, and what they can
do next. Use the product’s own vocabulary and expected behavior.

- Can someone discover the next step and understand its prerequisites and cost?
- Can they complete it with the supported input methods? Check keyboard access,
  focus return and announcements where relevant.
- Distinguish pending, empty, failed and completed states. Check whether retrying
  can repeat a consequential action or silently discard work.
- Check cancellation, back navigation and recovery where the flow supports them.
  Do not run a real transaction or destructive action to make a point.

For example, if saving fails, check whether the draft survives and retry works.
If it does, explain that recovery in the message. If it does not, report the
behavioral gap instead of promising that the draft is safe.

Report the observed step, expected outcome, actual result and user impact.
If only a screenshot or source is available, label behavioral hypotheses as
unverified. Recommend a change to the interaction only when evidence supports
it; obtain authorization before changing behavior. Recheck the original failure
and the successful path after an authorized fix.
