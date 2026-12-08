// AI-assisted: see AI-ATTRIBUTION.md
import {
  StatusService,
  UpdateFeedMessage,
} from "../../model/service/StatusService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createSqsHandler } from "../SqsHandler";

// Each message takes at least this long. With one instance running (reserved
// concurrency 1) and 100 followers per message, that caps feed writes at
// about 100 per second, the feed table's 100 WCU, as the M4B tips recommend.
const MIN_MS_PER_MESSAGE = 1000;

// Triggered by the Update Feed Queue. Each message holds a status and a page
// of followers; adds the status to each of those followers' feeds. Feed
// writes are plain puts, so a retried message just rewrites the same items.
export const handler = createSqsHandler<UpdateFeedMessage>(
  (message) => new StatusService(getDAOFactory()).updateFeeds(message),
  { minMsPerMessage: MIN_MS_PER_MESSAGE },
);
