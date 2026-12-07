// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { StatusService } from "../../model/service/StatusService";
import { getDAOFactory } from "../DAOFactoryProvider";

// The parts of the SQS event Lambda passes in that this handler uses.
// Declared here so the server doesn't need the @types/aws-lambda package.
interface SqsEvent {
  Records: { body: string }[];
}

// Triggered by the Post Status Queue. Each message is one newly posted
// status (as JSON). For each, pages through the author's followers and sends
// one message per page to the Update Feed Queue, for the UpdateFeeds Lambda.
//
// Errors are not caught: throwing tells SQS the batch failed, so its messages
// become visible again and are retried.
export const handler = async (event: SqsEvent): Promise<void> => {
  const statusService = new StatusService(getDAOFactory());

  // SQS can deliver several messages per invocation, so handle every record.
  for (const record of event.Records) {
    const status = JSON.parse(record.body) as StatusDto;
    await statusService.queueFeedUpdates(status);
  }
};
