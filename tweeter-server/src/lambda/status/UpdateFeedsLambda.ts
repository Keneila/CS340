// AI-assisted: see AI-ATTRIBUTION.md
import {
  StatusService,
  UpdateFeedMessage,
} from "../../model/service/StatusService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { SqsEvent } from "../SqsEvent";

// Each message takes at least this long. With one instance running (reserved
// concurrency 1) and 100 followers per message, that caps feed writes at
// about 100 per second, the feed table's 100 WCU, as the M4B tips recommend.
const MIN_MS_PER_MESSAGE = 1000;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Triggered by the Update Feed Queue. Each message holds a status and a page
// of followers; adds the status to each of those followers' feeds.
//
// Errors are not caught: throwing tells SQS the batch failed, so its messages
// become visible again and are retried. Feed writes are plain puts, so a
// retried message just rewrites the same feed items.
export const handler = async (event: SqsEvent): Promise<void> => {
  const statusService = new StatusService(getDAOFactory());

  // SQS can deliver several messages per invocation, so handle every record.
  for (const record of event.Records) {
    const startTime = Date.now();

    const message = JSON.parse(record.body) as UpdateFeedMessage;
    await statusService.updateFeeds(message);

    const elapsed = Date.now() - startTime;
    if (elapsed < MIN_MS_PER_MESSAGE) {
      await wait(MIN_MS_PER_MESSAGE - elapsed);
    }
  }
};
