# Release checklist

Derived from [PHASE-17](../IMPLEMENTATION.md#phase-17--final-verification-and-submission). Arif owns final approval.

| Gate            | Evidence and remaining work                                                                                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository      | Anonymous clone and dated commits on 23–27 December verified. Pattern scans are partial. Review screenshots and recordings for private content.                                                                       |
| Reproducibility | Frozen install, empty database migration, two seeds and build in a clean checkout. [Setup](../README.md), [private administrator procedure](../docs/setup/ADMIN_PROVISIONING.md) and [schema](../DATABASE_SCHEMA.md). |
| Public journey  | Check the [release report](../KRikbuzz-Final-Release-Report.md) for production versus local coverage. Confirm any evaluator-specific tool identifiers from the form.                                                  |
| T1–T10          | Review the report, test inventory and measurement limitations. Keep AWS credits and provider quotas under observation through judging.                                                                                |
| Submission      | Confirm form, team fields, recording rules and limits. Capture the [walkthrough](DEMO_SCRIPT.md), review [copy](SUBMISSION_CONTENT.md) and links signed out. Submit only with Arif’s approval and save the receipt.   |

## Physical checks for Arif

Record OS, browser, time, match cycle, sequence and a short recording without credentials.

1. Install the app from HTTPS. Open the scorecard online. Close it, enable airplane mode and cold-open from its icon. Check the saved timestamp and stale score. Reconnect across a cycle change and verify catch-up. Sign out and check private state clears. Repeat across a service worker upgrade when one is available.
2. Allow wicket push on a supported device. Background the app. Wait for a real simulated wicket. Tap the OS alert and verify the match and original delivery, including after a cycle change. Check no alert for a different match, then opt out and verify silence at the next wicket.
3. In Ask, deny microphone access and check typing works. Allow it, test silence and cancellation, then speak a question. Edit one word before sending and verify only the edited question appears. Start and stop spoken playback.
4. With VoiceOver or TalkBack, navigate the score, scorecard, prediction and chat. Check focus, table labels, live updates and error feedback. Repeat with reduced motion and keyboard navigation.

## Account checks

Complete root MFA privately. Confirm Free Plan, remaining credit, alerts and the seven-day cost forecast in Billing. Keep hosting active. [Cleanup](DEPLOYMENT.md) requires a separate decision after evaluation.
