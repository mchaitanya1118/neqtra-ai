# Neqtra AI — Stage 3 Execution Modes & Approval Policies

## Execution Modes
1. **Suggest Only (`SUGGEST_ONLY`):** Classifies message, updates lead score, and saves `AIReplyDraft` without sending.
2. **Approval Required (`APPROVAL_REQUIRED`):** Creates a `PENDING` `ApprovalRequest` and moves conversation to `AWAITING_APPROVAL`. Reviewers approve, edit-and-approve, or reject in the Approval Center, recording an immutable `ApprovalDecision`.
3. **Autonomous (`AUTONOMOUS`):** Executes outbound reply ONLY when ALL conditions pass:
   - `safety.safeToAutoSend === true` (no prompt injection, opt-out, complaint, or low confidence)
   - `send_email` is explicitly listed in the agent's `AIExecutionPolicy.allowlistedTools`
   - Contact `optedOut === false`
   - Channel provider integration is `CONNECTED`
   Otherwise, safely downgrades to `ApprovalRequest` for human review.
