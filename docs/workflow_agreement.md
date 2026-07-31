# nco-dashboard Verification Workflow Agreement

## Team Responsibilities
1. **UI/Visual Systems Design**: Convert features to consistent components with responsive rules, typography, color, spacing, and states.
2. **Feature/Information Architecture**: Design flows (normal/empty/loading/error/recovery) pre-implementation.
3. **AI Interaction Design**: Define AI prompts, outputs, reasoning, uncertainty, safety boundaries, and human approval flows.
4. **AX/Agent Experience**: Ensure user understanding of agent inputs, tool permissions, progress, failure handling, and human handover.
5. **UX/Usability**: Design low-cognitive-load navigation, microcopy, feedback, error prevention/recovery.
6. **E2E Verification**: Execute browser flows, capture traces/snapshots/logs (no self-approval).
7. **UI Independent Audit**: Cross-verify all evidence; require Nova-AX 6/6 receipts for approval.
8. **Readability/Design Inspection**: Compare desktop/mobile viewport for text clipping/overflow/contrast.
9. **Accessibility/Usability**: Validate keyboard navigation, semantic structure, focus, color contrast.

## Verification Process
- **Evidence Submission**: All teams submit screenshots, logs, test reports to `./evidence` directory.
- **Cross-Validation**: Audit team checks all evidence; requires 6/6 Nova-AX passes (see `nova-ax-rules.md`).
- **Dispute Resolution**: Counter-arguments must include risk assessment; resolved via weekly syncs.

## Success Criteria
✅ **AI**: Safety boundaries visible in all generated content (AX audit).
✅ **Visual**: No regressions in desktop/mobile (Readability team verification).
✅ **Accessibility**: 100% Lighthouse score (keyboard navigation + contrast).
✅ **E2E**: 90% user flows executed with zero console errors.

## Risks & Mitigation
⚠️ **Risk**: Evidence gaps. *Mitigation*: Mandatory template for all evidence (see `evidence-template.md`).
⚠️ **Risk**: Audit delays. *Mitigation*: Weekly checkpoint with all teams by 9:00 AM every Monday.

## Final Approval
All teams must provide signed ✅ on `workflow_agreement.md` before deployment to production.