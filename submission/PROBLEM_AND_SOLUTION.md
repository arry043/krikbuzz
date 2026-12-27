# Why an extra ball matters

A fan goes offline at 145/4 after 15.5 overs. The bowler delivers a wide, then the batter hits six. An app that tracks position by overs alone cannot distinguish the wide from the preceding score.

Krikbuzz gives each attempt a separate sequence number. The wide makes it 146/4 at 15.5. The six makes it 152/4 at 16.0. Both attempts count towards the over prediction. The same ordered history lets the phone catch up and lets a judge verify the arithmetic.

The engineering challenge is keeping this order across two servers while predictions close and commentary arrives late. One database transaction decides the result. Distribution and language generation follow independently. See [recovery](REALTIME_ARCHITECTURE.md).
