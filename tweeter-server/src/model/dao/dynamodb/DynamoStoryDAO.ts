// AI-assisted: see AI-ATTRIBUTION.md
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { StatusDto } from "tweeter-shared";
import { StoryDAO } from "../StoryDAO";
import { dynamoClient } from "./DynamoClient";
import { AUTHOR_ALIAS, DynamoStatusDAO, TIMESTAMP } from "./DynamoStatusDAO";

// Must match the story table in template.yaml. Its partition key is the
// author's alias and its sort key the timestamp, so an item is exactly the
// status's own fields.
const TABLE_NAME = "story";

export class DynamoStoryDAO extends DynamoStatusDAO implements StoryDAO {
  public async putStatus(status: StatusDto): Promise<void> {
    await dynamoClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: this.toStatusItem(status),
      }),
    );
  }

  public async getPageOfStory(
    authorAlias: string,
    pageSize: number,
    lastItem: StatusDto | null,
  ): Promise<[statuses: StatusDto[], hasMore: boolean]> {
    return this.getPageOfStatuses({
      tableName: TABLE_NAME,
      partitionKey: AUTHOR_ALIAS,
      partitionValue: authorAlias,
      pageSize,
      lastKey:
        lastItem === null
          ? null
          : { [AUTHOR_ALIAS]: authorAlias, [TIMESTAMP]: lastItem.timestamp },
    });
  }
}
