// AI-assisted: see AI-ATTRIBUTION.md
import { SqsEvent } from "./SqsEvent";

export interface SqsHandlerOptions {
  // Each message takes at least this long; if processing finishes sooner,
  // the handler waits out the rest. Used to cap throughput (e.g. writes per
  // second). Defaults to 0: no waiting.
  readonly minMsPerMessage?: number;
}

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Builds an SQS-triggered Lambda handler. Each Lambda only supplies what to
// do with one message (processMessage) and, optionally, how to pace
// messages; this handles every record in the event (SQS can deliver several
// per invocation) and parses each body as JSON into a MESSAGE.
//
// Errors are not caught: throwing tells SQS the batch failed, so its
// messages become visible again and are retried.
export const createSqsHandler =
  <MESSAGE>(
    processMessage: (message: MESSAGE) => Promise<void>,
    options: SqsHandlerOptions = {},
  ) =>
  async (event: SqsEvent): Promise<void> => {
    const minMsPerMessage = options.minMsPerMessage ?? 0;

    for (const record of event.Records) {
      const startTime = Date.now();

      await processMessage(JSON.parse(record.body) as MESSAGE);

      const remaining = minMsPerMessage - (Date.now() - startTime);
      if (remaining > 0) {
        await wait(remaining);
      }
    }
  };
