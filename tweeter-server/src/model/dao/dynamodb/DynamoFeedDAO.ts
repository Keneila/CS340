// AI-assisted: see AI-ATTRIBUTION.md
import {
  BatchWriteCommand,
  BatchWriteWriteRequest,
} from "@aws-sdk/lib-dynamodb";
import { StatusDto } from "tweeter-shared";
import { FeedDAO } from "../FeedDAO";
import { dynamoClient, sendInChunksWithRetry } from "./DynamoClient";
import { DynamoStatusDAO } from "./DynamoStatusDAO";

// Table and key names; these must match the feed table in template.yaml.
const TABLE_NAME = "feed";
const RECEIVER_ALIAS = "receiver_alias";
// Sort key "<timestamp>#<author_alias>": unique even if two followees post in
// the same millisecond, and sorts in time order because millisecond
// timestamps are all 13 digits.
const TIME_AUTHOR = "time_author";

// DynamoDB allows at most 25 items in one BatchWrite request.
const BATCH_WRITE_LIMIT = 25;

// Errors DynamoDB gives when write capacity is exceeded for a whole request.
const THROTTLING_ERRORS = new Set([
  "ProvisionedThroughputExceededException",
  "ThrottlingException",
]);

const toTimeAuthor = (timestamp: number, authorAlias: string): string =>
  `${timestamp}#${authorAlias}`;

export class DynamoFeedDAO extends DynamoStatusDAO implements FeedDAO {
  // Writes one feed item per receiver, 25 per BatchWrite request. Items
  // DynamoDB leaves unprocessed (e.g. when write capacity is exceeded) are
  // retried with a growing delay until all are written. If every item in a
  // request is throttled, DynamoDB throws instead (after the SDK's own few
  // retries); that is treated the same way, as all items unprocessed, so one
  // throttled request can't fail the whole SQS batch and force a redelivery.
  public async putFeedItems(
    receiverAliases: string[],
    status: StatusDto,
  ): Promise<void> {
    const timeAuthor = toTimeAuthor(status.timestamp, status.user.alias);
    const statusItem = this.toStatusItem(status);
    // BatchWrite rejects two writes to the same key in one request.
    const requests: BatchWriteWriteRequest[] = [
      ...new Set(receiverAliases),
    ].map((receiverAlias) => ({
      PutRequest: {
        Item: {
          [RECEIVER_ALIAS]: receiverAlias,
          [TIME_AUTHOR]: timeAuthor,
          ...statusItem,
        },
      },
    }));

    await sendInChunksWithRetry(
      requests,
      BATCH_WRITE_LIMIT,
      async (chunk): Promise<BatchWriteWriteRequest[]> => {
        try {
          const response = await dynamoClient.send(
            new BatchWriteCommand({ RequestItems: { [TABLE_NAME]: chunk } }),
          );
          return response.UnprocessedItems?.[TABLE_NAME] ?? [];
        } catch (error) {
          if (THROTTLING_ERRORS.has((error as Error).name)) {
            return chunk;
          }
          throw error;
        }
      },
    );
  }

  public async getPageOfFeed(
    receiverAlias: string,
    pageSize: number,
    lastItem: StatusDto | null,
  ): Promise<[statuses: StatusDto[], hasMore: boolean]> {
    return this.getPageOfStatuses({
      tableName: TABLE_NAME,
      partitionKey: RECEIVER_ALIAS,
      partitionValue: receiverAlias,
      pageSize,
      lastKey:
        lastItem === null
          ? null
          : {
              [RECEIVER_ALIAS]: receiverAlias,
              [TIME_AUTHOR]: toTimeAuthor(lastItem.timestamp, lastItem.user.alias),
            },
    });
  }
}
