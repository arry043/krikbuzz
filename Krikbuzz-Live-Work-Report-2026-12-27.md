# Krikbuzz Live - Detailed Work Report - 27 December 2026

Prepared: 27 December 2026, Asia/Kolkata
Owner: Mohd Arif Ansari
Public URL: https://krikbuzz.arrry.in
Repository: https://github.com/arry043/krikbuzz
Mac workspace: ~/Desktop/ARRRY/Krikbuzz-Live

> Security note: This report contains no API key values, passwords, OTPs, private keys, or payment details. Provider keys are referenced only by name, presence, model, and verification status.

## 1. Executive Summary

Krikbuzz Live was moved to a single production Docker Compose deployment on AWS EC2 on 27 December 2026 and verified live at https://krikbuzz.arrry.in.

The production stack is running in AWS Asia Pacific Mumbai, region ap-south-1, on a new AWS Free Plan account with USD 100 credits verified at signup. The site returned HTTP 200, health returned ok, readiness returned ready, the India vs Australia simulator was advancing, and the WebSocket endpoint returned 101 Switching Protocols.

Fan chat initially failed because AI moderation was fail-closed and Gemini and Groq keys were empty. Local-rules fallback was enabled first so clean messages could post even if an AI provider failed. A Gemini Free-tier key was then created and installed, a model availability catch was found and fixed, and real Gemini commentary was proven in the database. A Groq key was then created and installed as second provider for the case where Gemini quota is reached. Groq direct chat test returned HTTP 200 after its model default was corrected.

Current AI provider chain:

1. Gemini - model gemini-3.5-flash-lite
2. Groq - model openai/gpt-oss-20b
3. Local deterministic rules - moderation fallback enabled

The site is live. The remaining work is not basic deployment. It is repo persistence of server-only fixes, final acceptance checks, hackathon submission package, AWS hardening, and cleanup planning after the evaluation week.

## 2. Goal, Deadline, and Constraints

### Goal

Switch Krikbuzz Live production deployment to AWS EC2 immediately, keep it public for hackathon judging and demonstration, and preserve local Docker as an emergency fallback.

### Deadline

- Hackathon submission deadline: 27 December 2026, 18:00 IST
- Internal target: submit before 17:00 IST
- Intended public hosting period: 3 to 5 days, approximately one week

### Hard constraints followed

- Free only. No Paid plan upgrade, no charge beyond verified credits or refundable verification, and stop if a paid path is required.
- Single production deployment on AWS. Local Docker was not used as a second production deployment and was left untouched as emergency fallback.
- Do not retry Oracle Cloud or Google Cloud during the AWS operation.
- No public PostgreSQL, Redis, internal API, Nginx 8080, Docker socket, simulator, relay, or worker ports.
- SSH restricted to one Mac public IP /32 only. Never open SSH publicly.
- Arif personally completed account verification, password, payment, identity, and SMS steps where required. Those values are not recorded here.
- Cloudflare work was done in Arif's Chrome only, as instructed.

## 3. Timeline

| Time IST, 27 Dec 2026 | Work                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Morning               | Existing AWS account inspected. It had USD 0 credits and no EC2 Free Tier offer shown, so launch was stopped under the free-only rule.           |
| Late morning          | New AWS Free Plan account created by Arif's chosen email path. USD 100 credits verified.                                                         |
| 11:47:35              | EC2 instance launched in Mumbai.                                                                                                                 |
| Around midday         | Cloudflare DNS A record added for krikbuzz.arrry.in.                                                                                             |
| 12:15:38              | AWS Docker deployment completed and verified.                                                                                                    |
| 12:32                 | Fan chat retest showed messages posting after local-rules fallback, with a separate session revoked or expired error on an additional test send. |
| Afternoon             | Gemini key created in Google AI Studio and installed on AWS.                                                                                     |
| Afternoon             | AI Ask investigated. Answer was deterministic by design. Gemini model catch found.                                                               |
| Afternoon             | Gemini model fixed to gemini-3.5-flash-lite. Real Gemini commentary proven, 35 rows.                                                             |
| 14:02 to 14:06        | Groq sign-in with Google completed in Arif's Chrome. Groq key created and copied.                                                                |
| 14:07 to 14:09        | AWS security group SSH source updated after Mac public IP changed.                                                                               |
| 14:09 to 14:13        | Groq key installed, model corrected, direct Groq test returned 200, health ready, simulator advancing.                                           |
| 14:14                 | Detailed report requested.                                                                                                                       |

## 4. Infrastructure Attempts Before AWS

### 4.1 Oracle Cloud

Oracle Cloud was attempted before AWS and remains blocked by capacity.

- Subscribed region: Mumbai, ap-mumbai-1
- Hyderabad was not available as a subscribed region.
- A1 attempts at 2 OCPU / 12 GB and 1 OCPU / 6 GB failed with out-of-capacity and rate limiting.
- No instance, VCN, public IP, charge, or Pay As You Go upgrade persisted from those attempts.
- Oracle private key material was not reused for AWS.
- Decision: do not retry Oracle during the AWS operation.

### 4.2 Google Cloud

Google Cloud was attempted and blocked at billing verification.

- Account shown with USD 300 / 90-day trial.
- UPI AutoPay was approved by Arif three times on 27 December 2026.
- Each attempt failed with OR_BACR2_32.
- Clearing cookie and site data for Google Cloud domains did not fix it.
- Trial was not started. No credit, project, VM, firewall, IP, or cost was created.
- Decision: do not retry Google Cloud during the AWS operation.

### 4.3 HostPeppy

HostPeppy was kept as a fallback application only.

- Application submitted 27 December 2026 for a 3-day free VPS trial.
- No card or payment was given.
- Terms shown: 2 vCPU, 2 GB RAM, 10 GB SSD, 1 TB bandwidth, dedicated IPv4, root SSH.
- Confirmation said manual review, with credentials by email within 24 hours if approved.
- Status at report time: not provisioned. AWS is primary. Monitor inbox and spam if this fallback is still wanted.

## 5. AWS Account

### 5.1 Existing account checked and not used

An existing AWS account was inspected first and deliberately not used for launch.

- Account name: Arry
- Account ID: 050752606017
- Billing and credits at check: USD 0.00
- No EC2 Free Tier offer was shown.
- m7i-flex.large in Mumbai was shown at USD 0.10075 per hour.
- Launch was stopped because that would not satisfy the free-only rule.

### 5.2 New Free Plan account used

Arif chose a new Free Plan account and selected the email arifansari45378@gmail.com.

- Account name: krikbuzz-production
- Account ID: 447377216147
- Root email: arifansari45378@gmail.com
- Billing banner confirmed: You are currently on the Free plan.
- Credits verified after signup: USD 100.00 available, USD 0.00 used at that check.
- Credit expiry shown: 27 December 2027.
- Browser warning noted: Free Plan closes after 6 months or when credits run out unless upgraded.
- No Paid plan or upgrade was accepted.

Important reconciliation item: the credit expiry date shown and the Free Plan 6-month close warning should be reconciled in Billing before relying on either beyond the hackathon week. For the intended one-week judging period, the verified USD 100 credit is the operative protection, provided usage is monitored.

### 5.3 Cost estimate explained

- Instance-only rate used for estimate: USD 0.10075 per hour.
- One week instance-only estimate: USD 16.93.
- USD 100 covers about 41 days of instance-only cost at that rate, less after EBS, public IPv4, and data transfer.
- Actual cost must be checked in Billing and Cost Explorer. This report does not claim a final billed amount.

## 6. EC2 Instance

- Instance ID: i-0408a6d2c4b69ddf5
- Name: krikbuzz-production
- Launch time: 27 December 2026, 11:47:35 IST
- Region: Asia Pacific Mumbai, ap-south-1
- Availability Zone: ap-south-1a
- Subnet: subnet-00b0c1a5662763ea3
- State verified: Running
- Status checks verified: 3/3 passed
- Public IPv4: 43.205.138.171
- Public DNS: ec2-43-205-138-171.ap-south-1.compute.amazonaws.com
- Private IPv4: 172.31.39.214
- AMI: ami-01545e17d67f713fd
- Operating system: Ubuntu Server 24.04 LTS amd64
- Instance type: m7i-flex.large
- Compute: 2 vCPU, 8 GiB RAM
- Tenancy and purchase: On-Demand, marked Free tier eligible in the new-account wizard
- Root storage: 80 GiB gp3, encrypted
- IMDSv2: Required
- Detailed paid monitoring: disabled
- Termination protection: Enabled
- Key pair name: krikbuzz-aws-production
- Key file location on Mac: ~/Downloads/krikbuzz-aws-production.pem
- Key file permissions verified: owner read and write only
- Private key contents were never read or printed.

## 7. Security Group and Network Exposure

Security group:

- ID: sg-03161f10d1f4ecb83
- Name: launch-wizard-1
- Inbound rules: 3

Current inbound rules after the afternoon IP update:

| Service | Protocol | Port | Source           | Purpose                         |
| ------- | -------- | ---: | ---------------- | ------------------------------- |
| SSH     | TCP      |   22 | 157.49.36.249/32 | Mac administration only         |
| HTTP    | TCP      |   80 | 0.0.0.0/0        | Public web and certificate flow |
| HTTPS   | TCP      |  443 | 0.0.0.0/0        | Public production site          |

SSH history:

- Initial Mac public IP observed: 157.49.35.76/32
- Mac public IP later changed to 157.49.36.249
- First Groq install SSH attempt timed out because the security group still allowed only the old /32.
- Security group was updated in Arif's Chrome AWS console. SSH source was replaced with 157.49.36.249/32 only. HTTP and HTTPS were unchanged.
- AWS success message confirmed inbound rules were modified on sg-03161f10d1f4ecb83.
- SSH was not opened publicly.

Not exposed publicly:

- PostgreSQL
- Redis
- Internal API ports
- Nginx proxy 8080, bound to 127.0.0.1 only
- Docker socket
- Simulator
- Relay
- Worker

Verified listeners after deployment were SSH 22, Caddy 80 and 443, and proxy 127.0.0.1:8080.

## 8. Cloudflare DNS

Cloudflare work was completed in Arif's Chrome on Mac, signed in as arifquerry@gmail.com.

- Domain: arrry.in
- Record added: A
- Host: krikbuzz.arrry.in
- Value: 43.205.138.171
- Proxy status: DNS only
- TTL: Auto
- Public DNS verified through Cloudflare DNS over HTTPS, TTL 300
- Unrelated ARRRY records were untouched.
- Proxy status should not be changed without checking Caddy and HTTPS needs first.

## 9. Deployment

### 9.1 Release deployed

- Release SHA: 33f9b543efefb046d0d3ee74e55749f7b94359a5
- Short SHA: 33f9b54
- Commit subject: docs(deploy): add Google Cloud AMD64 deployment runbook
- Previous release commit: b615524, fix(deploy): bake production NEXT_PUBLIC urls into web build

Mac git reflog verification for this report confirmed HEAD history ending at 33f9b543efefb046d0d3ee74e55749f7b94359a5 with that commit subject.

### 9.2 Deployment result

Deploy worker completed 27 December 2026 at 06:45:38 UTC, 12:15:38 IST.

Verified:

- Single Docker Compose production deployment on EC2
- Local Docker untouched
- Native build completed
- Database migration applied
- Seed completed with teams=2, players=22, demoInitialized=true
- Containers healthy: postgres, redis, api-a, api-b, web, proxy
- Containers running: relay, worker, simulator
- Migrate container exited 0
- https://krikbuzz.arrry.in/ returned 200
- /api/health returned status ok
- /api/health/ready returned status ready
- Simulator interval 2500 ms, India vs Australia progressing
- WebSocket wss://krikbuzz.arrry.in/ws?matchId=demo&since=0 returned 101 Switching Protocols

### 9.3 Deployment issue found and repaired

The original deploy script exited after migrate and seed because docker compose run consumed the SSH heredoc stdin. Remaining steps were rerun with stdin redirected from /dev/null through tmp/aws-finish2.sh, then Caddy was restarted. After that, public HTTPS, health, simulator, and WebSocket checks passed.

### 9.4 Scripts and logs

Mac scripts:

- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-deploy.sh
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-finish2.sh
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-moderation-fallback.sh
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-moderation-fallback2.sh
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-install-gemini.sh
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-ask-check scripts
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-gemini-gen-test.sh
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-gemini-model-fix.sh
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-gemini-model-fix2.sh
- ~/Desktop/ARRRY/Krikbuzz-Live/tmp/aws-install-groq.sh

Mac logs verified present for this report: 15 krikbuzz log files in the home folder, including aws-deploy, finish2, moderation, moderation2, gemini-install, ask-check series, gemini-gen-test, gemini-model-fix, gemini-model-fix2, ip-check, and groq-install.

## 10. Fan Chat Moderation Failure

Arif reported that Live Fan Chat showed:

> moderation service temporarily unavailable. Please retry shortly.

The error was reproduced live in Arif's Chrome at https://krikbuzz.arrry.in/matches/demo/chat while signed in as Mohd Arif Ansari. A test message did not send.

Cause at that time:

- Gemini key was empty.
- Groq key was empty.
- Moderation was fail-closed.
- With no provider available, clean messages were blocked instead of falling back.

Arif said he would add Gemini or Groq soon, but first wanted local-rules moderation tested so fallback works if an API fails. That order was followed.

## 11. Local-Rules Moderation Fallback

Local-rules fallback was enabled on AWS production.

Changes:

- Server .env.production: MODERATION_ALLOW_LOCAL_RULES was absent, then set to true.
- .env.production permissions: 600.
- Backup created: .env.production.bak-20261227-070011.
- Blocker found: production compose hardcoded MODERATION_ALLOW_LOCAL_RULES to false in x-prod-api-env.
- Server-only compose change: value changed to use the environment variable with false as default.
- Compose backup created: compose.prod.yaml.bak-20261227-070111.
- No local repo code was changed for this fix at that time. Nothing was committed or pushed for this fix.

Services recreated:

- api-a
- api-b
- worker
- relay
- proxy restarted after stale API IPs caused 502 responses

Untouched:

- postgres
- redis
- simulator
- web

Verification:

- api-a and api-b environment showed local-rules fallback true.
- Health ok and ready.
- Simulator advancing.
- Code path verified in packages/ai/src/moderation/moderation.service.ts.
- With no provider or provider failure and fallback true, clean messages are approved by local_rules.
- Deterministic English, Hinglish, and Devanagari abuse wordlists still block.

Retest at 12:32 IST:

- Fan-chat log contained 7 messages from Mohd Arif Ansari at 12:32, proving messages were posting after fallback.
- An additional test message did not post and showed a different error: Session has been revoked or expired.
- Arif was asked to refresh or sign in again and send once to confirm his session.
- That confirmation is still pending. This report does not claim the session issue is fixed.

## 12. Gemini Key Creation and Installation

### 12.1 Provider choice

Arif asked whether to use Gemini or Groq. Code was checked before answering.

Findings:

- Provider order is Gemini first, then Groq, then local or deterministic fallback.
- Gemini is better for Hinglish and Devanagari moderation, commentary, and summaries.
- Groq is useful as a fast second provider if Gemini rate-limits or quota is reached.
- Recommendation given: both if possible, Gemini first if only one.

Arif then instructed setup of the Gemini API key using his Chrome browser.

### 12.2 Key creation

In Arif's Chrome, Google AI Studio showed 7 existing Free-tier keys across projects AI Proj and Default Gemini Project. None was named for Krikbuzz.

Action taken:

- Default Free-tier project AI Proj was chosen.
- New key created with name Krikbuzz production.
- Tier: Free tier.
- No billing was enabled.
- No payment, password, OTP, or extra verification was required.
- UI copy button was used.
- Key value was never printed in chat or reports.

### 12.3 Installation on AWS

The key was transferred from Mac clipboard through SSH stdin directly into server .env.production. Clipboard was then cleared and verified empty.

Verified:

- GEMINI_API_KEY set.
- Length bucket: 30 to 60.
- .env.production permissions: 600.
- Backup: .env.production.bak-20261227-071350.
- MODERATION_ALLOW_LOCAL_RULES=true preserved.
- Recreated: api-a, api-b, worker, relay.
- Untouched: postgres, redis, simulator, web.
- api-a, api-b, and worker had Gemini configured.
- Relay did not have Gemini configured, by existing compose design.
- Initial Google model endpoint check returned HTTP 200.
- Health ok and ready.
- Simulator advancing.
- Groq remained empty at that stage.

## 13. AI Ask Investigation

Arif asked whether AI Ask would work. It was live-tested in his Chrome at https://krikbuzz.arrry.in/matches/demo/ask.

Question tested:

> What is the current score and who is batting?

Answer returned:

> India are 151/1 after 15.1 overs (CRR 9.96).

Additional UI facts:

- Category: MATCH_SCORE
- Based on delivery number 775
- Live sequence number 776
- It used live simulated match data.
- It did not name the batters.

Arif then asked whether it was actually working through APIs on the server and where the catch was.

Server and code investigation found:

- That Ask answer was deterministic, not Gemini-generated.
- Ask uses Gemini or Groq only for intent classification.
- Answer text is always a deterministic grounded database template in executeGroundedAskQuery.
- MATCH_SCORE template has no striker or non-striker names.
- There is no current-batters intent, which explains why the batting part was not answered.
- This is a product and template limitation, not proof that the Gemini key was missing.

## 14. Gemini Model Catch and Fix

### 14.1 Catch found

The Gemini key was valid, but real generation was still falling back.

Two layers were found:

1. Default model gemini-2.5-flash returned HTTP 404 for the new key. Google message said that model is no longer available to new users and suggested gemini-3.5-flash-lite.
2. Production compose never passed GEMINI_MODEL into containers. Setting .env.production alone left containers empty, so code fell back to the unavailable default. Worker AI_MODEL also defaulted to gemini-2.5-flash.

Mac log verification for this report confirmed the generation test result: model gemini-2.5-flash, status 404, errorStatus NOT_FOUND, with Google recommending gemini-3.5-flash-lite.

Effect before fix:

- Commentary fell back to deterministic rows.
- Summaries fell back to deterministic rows.
- Moderation fell back to local rules.
- Redis AI budget counters showed provider calls were attempted and budgeted.
- Database since key install showed commentary and summaries all deterministic at that check.

### 14.2 Fix applied on AWS

Server .env.production:

- GEMINI_MODEL set to gemini-3.5-flash-lite.
- AI_MODEL set to gemini-3.5-flash-lite.
- Permissions: 600.
- Backups: .env.production.bak-20261227-072134 and .env.production.bak-20261227-072334.

Server compose:

- Backup created with timestamp suffix 072334.
- GEMINI_MODEL passthrough inserted after both GEMINI_API_KEY lines for API and worker.
- Default set to gemini-3.5-flash-lite.
- AI_MODEL default updated.
- Compose config check passed.

Services recreated:

- api-a
- api-b
- worker
- proxy restarted once for stale IPs

Untouched:

- relay
- postgres
- redis
- simulator
- web

### 14.3 Verification after Gemini fix

- Direct Gemini generateContent from api-a returned status 200.
- Model returned: gemini-3.5-flash-lite.
- Candidate present.
- finishReason: STOP.
- Public health ok and ready.
- Simulator advancing.
- Real AI commentary proven: since marker 2026-12-27T07:23:34Z, 35 commentaries were ready with model gemini:gemini-3.5-flash-lite.
- 12 deterministic fallback rows were also present, mostly around recreation.
- Ask retest returned HTTP 200, X-Ask-Intent MATCH_SCORE, answer India 124/0 after 10.0 overs.
- Ask answer remains deterministic by design. No provider header proves which provider classified intent.
- Summaries had no new rows in the 75-second verification window. Gemini summaries are therefore not yet verified.

## 15. Groq Key Creation and Installation

### 15.1 Reason

Arif asked whether Groq was still needed. Answer given: no, not needed immediately because Gemini was working and local-rules fallback was behind it. Groq would only be extra safety if Gemini quota or rate limit was reached during judging.

Arif then instructed to create and add Groq also, for the case where Gemini quota reaches.

### 15.2 Sign-in

Groq console was opened in Arif's Chrome at https://console.groq.com/keys.

Initial state:

- Not signed in.
- Page offered Continue with Google, Continue with GitHub, Continue with SSO, or Continue with email.
- No sign-in was attempted until Arif instructed it.

Arif instructed:

- Click Sign in with Google.
- Process all steps.
- Google account is already signed in in the browser.
- Choose arifquerry@gmail.com from the profiles.

Result:

- Signed in to Groq via Continue with Google.
- Account chosen: arifquerry@gmail.com.
- Account menu showed Arif Ansari, arifquerry@gmail.com.
- No password, OTP, passkey, billing, payment, or extra verification was required.

### 15.3 Key creation

- Key name: Krikbuzz production
- Project: Personal / Default Project
- Created: 27/12/2026
- Expires: Never
- Masked ending shown by Groq: grHw
- Copy button only was clicked. It changed to a checkmark.
- Key value went to Mac clipboard.
- Key value was not reported.

### 15.4 First install attempt blocked by SSH IP

First Groq install attempt failed at SSH:

- SSH to 43.205.138.171 port 22 timed out.
- Cause: Mac public IP had changed from 157.49.35.76 to 157.49.36.249.
- Security group still allowed SSH only from the old /32.
- Clipboard remained intact at 56 bytes. Key was not printed and not cleared.
- Script tmp/aws-install-groq.sh was ready to rerun unchanged after the security group fix.

Security group was then updated as described in Section 7.

### 15.5 Installation after SSH fix

Groq install script was rerun visibly in VS Code terminal.

Verified from Mac groq install log:

- groq_install=ok
- Prefix check true for expected Groq prefix, value not printed
- Length bucket: 40 to 70
- .env.production permissions: 0o600
- Backups: .env.production.bak-20261227-083929 and .env.production.bak-20261227-084056
- Gemini key present preserved
- GEMINI_MODEL present with value gemini-3.5-flash-lite
- AI_MODEL present with value gemini-3.5-flash-lite
- MODERATION_ALLOW_LOCAL_RULES present with value true
- Clipboard cleared after transfer, clipboard_bytes=0
- Compose config ok
- api-a, api-b, and worker recreated
- postgres and redis remained running and healthy
- proxy restart was not needed in the first Groq recreation
- Container list showed api-a healthy, api-b healthy, postgres healthy, proxy healthy on 127.0.0.1:8080, redis healthy, relay running, simulator running, web healthy, worker running, migrate exited 0

### 15.6 Groq model catch and fix

First Groq model default was llama-3.1-8b-instant.

Result:

- Direct Groq chat test returned status 404.
- Candidate present: false.
- Model was not in the current Groq models list returned for the account.

Groq models endpoint returned status 200 and listed available models including openai/gpt-oss-20b.

Fix:

- GROQ_MODEL set to openai/gpt-oss-20b in .env.production.
- Server compose lines for GROQ_MODEL were replaced with environment passthrough and default openai/gpt-oss-20b.
- Compose backup: infrastructure/production/compose.prod.yaml.bak-20261227-084216.
- Compose config ok.
- api-a, api-b, and worker recreated again.

Final verification from log:

- api-a: groq=true, gemini=true, groq_model=openai/gpt-oss-20b, gemini_model=gemini-3.5-flash-lite
- api-b: groq=true, gemini=true, groq_model=openai/gpt-oss-20b, gemini_model=gemini-3.5-flash-lite
- worker: groq=true, gemini=true, groq_model=openai/gpt-oss-20b, gemini_model=gemini-3.5-flash-lite
- Direct Groq chat status: 200
- Model: openai/gpt-oss-20b
- Candidate present: true
- Health ok
- Readiness ready
- Simulator sequence advanced from 2840 to 2843 in final check

## 16. Current Production State at Report Time

Public health check for this report:

- URL checked: https://krikbuzz.arrry.in/api/health/ready
- Result: status ready
- Note: the fetch result was a copy crawled at 08:28 UTC on 27 December 2026, so it confirms readiness at that crawl time. The Groq install log after that also showed local and public health ok and ready, with simulator advancing.

Current provider chain:

1. Gemini, gemini-3.5-flash-lite, key present in api-a, api-b, worker
2. Groq, openai/gpt-oss-20b, key present in api-a, api-b, worker
3. Local deterministic rules, moderation fallback true

Current deployment shape:

- One AWS EC2 instance in Mumbai
- One Docker Compose production stack
- Caddy public HTTPS
- Nginx proxy bound to localhost 8080
- PostgreSQL and Redis internal only
- Two API hubs, api-a and api-b
- Web, worker, relay, simulator running
- Local Docker preserved as fallback, not a second production deployment

## 17. What Is Proven and What Is Not

### Proven

- Public site reachable over HTTPS.
- Health ok and readiness ready.
- Simulator advancing.
- WebSocket upgrade returned 101 Switching Protocols at deployment verification.
- Database migration and seed completed.
- Fan chat messages posted after local-rules fallback, 7 messages at 12:32 IST.
- Gemini key installed without printing value.
- Gemini direct generation returned 200 with gemini-3.5-flash-lite.
- Real Gemini commentary rows existed, 35 ready rows with Gemini model label.
- Groq key created, installed without printing value, clipboard cleared.
- Groq direct chat returned 200 with openai/gpt-oss-20b.
- SSH restricted to one /32 after IP update.
- Internal services not publicly exposed in the verified listener and security group checks.

### Not yet proven

- Arif refreshed fan-chat session and one successful send after the session revoked or expired error.
- Gemini summaries generation in production.
- Gemini moderation provider path in a live fan-chat send, separate from local-rules fallback.
- Groq moderation or commentary path under a forced Gemini failure.
- Provider-failure fallback end to end after both Gemini and Groq were installed.
- AI Ask intent provider attribution.
- AI Ask current batters answer, because no such intent or template exists.
- VAPID push in production.
- Physical PWA install and cold-open.
- Physical microphone voice flow.
- Screen-reader accessibility pass.
- Final GitHub Actions CI result for the deployed SHA and any new fix commit.
- Public 50-client 10-minute WebSocket acceptance on AWS.
- Cross-hub reconnect in both directions on AWS.
- Independent ledger comparison on AWS.
- Host CPU, RAM, disk, and network telemetry report.

No unexecuted test is marked PASS in this report.

## 18. Risks and Pending Work

### 18.1 Repo commit required for server-only fixes

Server-only fixes are live on AWS but not yet committed or pushed to the repo.

Repo still needs:

- MODERATION_ALLOW_LOCAL_RULES passthrough instead of hardcoded false.
- GEMINI_MODEL passthrough in compose API and worker.
- Default Gemini model changed from gemini-2.5-flash to gemini-3.5-flash-lite in provider, compose, and env example.
- GROQ_MODEL passthrough in compose API and worker.
- Default Groq model changed from llama-3.1-8b-instant to openai/gpt-oss-20b in provider, compose, and env example.
- Env example and deployment docs updated to match production.

Risk: a redeploy from repo without these commits would revert moderation and model fixes and return AI paths to fallback or 404 model defaults.

### 18.2 Hackathon submission package

Still required before final submission:

- Public URL: https://krikbuzz.arrry.in
- GitHub repo link
- Final README check
- Demo recording
- Architecture docs
- Test inventory with truthful states
- Public performance report
- Known limitations
- AWS deployment docs, final file should be docs/AWS_DEPLOYMENT.md after verification
- Backup and rollback procedures
- Phase-17 requirements read from IMPLEMENTATION.md
- Reconcile 43 previously blocked test IDs from earlier phases

Existing draft noted: workspace/krikbuzz-aws/AWS_DEPLOYMENT.draft.md in the VM workspace, not committed. It should be read in original before reusing wording or layout.

### 18.3 Acceptance checks still required

Required acceptance target from earlier work:

- Zero missing WebSocket events
- Zero duplicates
- Zero reversed events
- Required cadence maintained
- Conservative latency upper bound below 1000 ms

Earlier local phase notes:

- Phase-15 exit noted 510 test IDs with truthful states.
- Phase-16 noted 50 clients, 10 minutes, zero missing, duplicate, or reversed.

Those local results do not replace public AWS acceptance. Public preflight, 50-client 10-minute WebSocket acceptance, cross-hub reconnect both directions, independent ledger comparison, and public browser walkthrough still need to be run or explicitly waived with limitations recorded.

### 18.4 CI

GitHub Actions run noted:

- https://github.com/arry043/krikbuzz/actions/runs/52063591546
- At approximately 11:08 IST it was in progress, with 3 pre-existing console warnings and no failures shown.
- Final CI result still needs live or authenticated recheck.
- Do not claim CI PASS until finished and verified.

### 18.5 AWS hardening and cost control

Still pending:

- Root MFA with Arif.
- Billing and credit alerts.
- Daily credit monitoring.
- Reconcile Free Plan close warning versus credit expiry shown.
- Backup procedure before any termination.
- Cleanup documentation before termination.
- Public IPv4 release plan.
- Keep instance running approximately one week subject to credits.
- Do not auto-terminate before evaluation finishes.
- Do not upgrade to Paid plan without explicit approval.

Cleanup after evaluation week should include, only after Arif confirms evaluation is finished:

- Export or archive needed database and logs.
- Record final credit balance and cost.
- Terminate EC2 instance i-0408a6d2c4b69ddf5.
- Delete or retain EBS volume according to backup decision.
- Release public IPv4 if it becomes detached.
- Remove Cloudflare A record for krikbuzz.arrry.in or point it to the next host.
- Revoke or rotate Gemini and Groq keys if they will not be reused.
- Remove security group if no longer needed.
- Confirm no Paid plan upgrade was accepted.

## 19. Files and Evidence Index

Mac workspace:

- ~/Desktop/ARRRY/Krikbuzz-Live
- README.md modified 27 December 2026
- CHANGELOG.md modified 27 December 2026
- docs folder modified 27 December 2026
- infrastructure folder present
- compose.yaml, compose.dev.yaml, compose.test.yaml present

Mac logs verified present:

- ~/krikbuzz-aws-deploy.log
- ~/krikbuzz-finish.log
- ~/krikbuzz-finish2.log
- ~/krikbuzz-moderation.log
- ~/krikbuzz-moderation2.log
- ~/krikbuzz-gemini-install.log
- ~/krikbuzz-ask-check.log
- ~/krikbuzz-ask-check2.log
- ~/krikbuzz-ask-check3.log
- ~/krikbuzz-ask-check4.log
- ~/krikbuzz-gemini-gen-test.log
- ~/krikbuzz-gemini-model-fix.log
- ~/krikbuzz-gemini-model-fix2.log
- ~/krikbuzz-ip-check.log
- ~/krikbuzz-groq-install.log

Key evidence read for this report:

- Groq install log showed install ok, Gemini preserved, local-rules true, clipboard cleared, llama model 404, models endpoint 200, openai/gpt-oss-20b chat 200, health ok and ready, simulator sequence 2840 to 2843.
- Gemini generation test log showed gemini-2.5-flash status 404 and Google recommendation to use gemini-3.5-flash-lite.
- Mac git reflog confirmed deployed HEAD 33f9b543efefb046d0d3ee74e55749f7b94359a5.
- Public readiness fetch returned status ready, crawled 08:28 UTC on 27 December 2026.

## 20. Final Status

Krikbuzz Live is live on AWS at https://krikbuzz.arrry.in.

Deployment, DNS, HTTPS, health, simulator, WebSocket, fan-chat fallback, Gemini generation, Gemini commentary, and Groq direct generation are verified as described above.

The work is not fully closed until repo defaults are committed, session retest is confirmed, summaries and provider-failure paths are verified, CI final result is checked, public acceptance is run or limitations are recorded, hackathon submission is completed before 18:00 IST, and AWS MFA, billing alerts, and cleanup plan are finished.
