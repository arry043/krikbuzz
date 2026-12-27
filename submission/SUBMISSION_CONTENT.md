# Submission copy

**Krikbuzz Live** by Mohd Arif Ansari

[Live application](https://krikbuzz.arrry.in) · [Source repository](https://github.com/arry043/krikbuzz)

## One line

Follow a simulated T20 together, make predictions and ask questions that the delivery record can answer.

## 50 words

Krikbuzz Live lets fans follow a simulated cricket match together. Watch each delivery, predict the next over, compare rankings and ask questions about the score. If you lose your connection, the match keeps running. When you return, the app retrieves missed deliveries and restores the live score in order automatically.

## 100 words

Krikbuzz Live lets fans follow a simulated cricket match together. Watch each delivery, predict the next over, compare rankings and ask questions about the score. If you lose your connection, the match keeps running. When you return, the app retrieves missed deliveries and restores the live score in order automatically.

The simulator records each simulated delivery in PostgreSQL before either WebSocket server sends it to viewers. This history also powers scorecards, predictions and answers. A language model can interpret questions, but the application calculates statistics from recorded events. When providers are unavailable, scoring continues and factual templates keep commentary available.

## 250 words

Krikbuzz Live lets fans follow a simulated cricket match together. Watch each delivery, predict the next over, compare rankings and ask questions about the score. If you lose your connection, the match keeps running. When you return, the app retrieves missed deliveries and restores the live score in order automatically.

The simulator records each simulated delivery in PostgreSQL before either WebSocket server sends it to viewers. This history also powers scorecards, predictions and answers. A language model can interpret questions, but the application calculates statistics from recorded events. When providers are unavailable, scoring continues and factual templates keep commentary available.

A wide illustrates why the design matters. It adds a run, closes the prediction window and reaches every connected viewer, yet it does not advance the legal ball count. A fan reconnecting after that wide must see it exactly once. To make this possible, each attempt receives an increasing sequence number that survives innings changes and match restarts.

The same separation protects the experience when external services slow down. Background workers prepare commentary and innings summaries. Each highlight refers to recorded deliveries. Chat follows a stricter rule because an unchecked message can reach other fans. If neither moderation provider supplies a valid decision, the message stays unpublished.

Judges can compare two browser windows, disconnect one, then watch the scores converge. A separate public measurement compared fifty connections against the database for ten minutes. Larger audiences would require more infrastructure and separate testing. The current deployment runs on one AWS instance.

For a technical field, use the [system description](ARCHITECTURE.md) and [recovery example](REALTIME_ARCHITECTURE.md).
