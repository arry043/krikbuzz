# What judges can try

| Area                    | Observable behavior                                                                                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1 Accounts             | Sign up as a fan, reload the profile and sign out. Administration remains private.                                                                                    |
| M2 Scoring              | Compare runs, legal balls, extras, wickets and partnerships in the scorecard.                                                                                         |
| M3 and G1 Live delivery | Watch a single simulation on two native WebSocket hubs. Rejoin after a gap.                                                                                           |
| M4 Predictions          | Choose 0–5, 6–10 or 11+ before the first attempt. Exact, adjacent and opposite picks earn 10, 3 and 0. Incomplete overs are void.                                     |
| M5 Chat                 | Only approved messages appear. Spam and abuse can return 422, a sixth attempt in ten seconds 429, and an unavailable moderator 503.                                   |
| M6 and G2 AI            | Ask for the current pair, last six attempts or leading scorer. Inspect three highlights after an innings and check delivery links. Provider output varies with quota. |
| M7 Product              | Try keyboard navigation, scorecard tables, commentary, insights and historical replay.                                                                                |
| B1–B3                   | Wicket push, installed offline viewing and editable speech input require compatible devices. See [verification steps](FINAL_CHECKLIST.md).                            |

See [test results](TEST_RESULTS.md) for the distinction between implemented behavior and verified results.
