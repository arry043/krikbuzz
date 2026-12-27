# Catching up without a gap

Suppose a phone last applied sequence 120. It reconnects to the other hub with `/ws?matchId=demo&since=120`. The hub starts buffering new events before reading the high watermark. If the watermark is 126, it reads 121 through 126 from PostgreSQL, drains the buffer in order and suppresses overlap. A gap triggers a storage read.

Only a ball advances the cursor. Commentary arriving for 124 after 127 belongs beside 124. The browser restores saved score and sequence together. The public history route `/api/matches/demo/balls?since=120` provides an independent way to inspect the missing attempts.

A hub failure interrupts its sockets. Another hub can replay the ledger. A host failure affects both because the current deployment shares one machine.
