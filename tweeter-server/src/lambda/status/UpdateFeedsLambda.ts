// AI-assisted: see AI-ATTRIBUTION.md
import {
  StatusService,
  UpdateFeedMessage,
} from "../../model/service/StatusService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createSqsHandler } from "../SqsHandler";

// Each message takes at least this long. With one instance running (reserved
// concurrency 1) and 100 followers per message, that paces feed writes at
// about the feed table's 100 WCU. It is under 1 second because the gaps
// between invocations otherwise left the real rate below 100 per second (a
// 10K-follower post finished about 5 seconds late at 1000 ms, and about 1
// second late at 900 ms). The table's 100 WCU still caps the actual write
// rate; throttled writes are retried by the feed DAO.
const MIN_MS_PER_MESSAGE = 850;

// Triggered by the Update Feed Queue. Each message holds a status and a page
// of followers; adds the status to each of those followers' feeds. Feed
// writes are plain puts, so a retried message just rewrites the same items.
export const handler = createSqsHandler<UpdateFeedMessage>(
  (message) => new StatusService(getDAOFactory()).updateFeeds(message),
  { minMsPerMessage: MIN_MS_PER_MESSAGE },
);
