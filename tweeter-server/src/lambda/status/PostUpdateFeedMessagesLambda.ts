// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { StatusService } from "../../model/service/StatusService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createSqsHandler } from "../SqsHandler";

// Triggered by the Post Status Queue. Each message is one newly posted
// status. For each, pages through the author's followers and sends one
// message per page to the Update Feed Queue, for the UpdateFeeds Lambda.
export const handler = createSqsHandler<StatusDto>((status) =>
  new StatusService(getDAOFactory()).queueFeedUpdates(status),
);
