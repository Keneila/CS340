// AI-assisted: see AI-ATTRIBUTION.md
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { QueueDAO } from "../QueueDAO";

// Lambda sets AWS_REGION automatically; the fallback matches samconfig.toml.
const REGION = process.env.AWS_REGION ?? "us-east-2";

// One SQS client per Lambda container, reused across warm invocations.
const sqsClient = new SQSClient({ region: REGION });

// Sends messages to one SQS queue, identified by its URL.
export class SqsQueueDAO implements QueueDAO {
  // queueUrl may be undefined where the queue's environment variable isn't
  // set (e.g. scripts run from your machine). That only fails if something
  // actually tries to send a message.
  public constructor(private readonly queueUrl: string | undefined) {}

  public async sendMessage(messageBody: string): Promise<void> {
    if (!this.queueUrl) {
      throw new Error(
        "[internal-server-error] sqs send message failed: queue URL is not configured",
      );
    }

    try {
      await sqsClient.send(
        new SendMessageCommand({
          QueueUrl: this.queueUrl,
          MessageBody: messageBody,
        }),
      );
    } catch (error) {
      // Tagged so API Gateway returns a 500 with this message.
      throw new Error(
        `[internal-server-error] sqs send message failed with: ${(error as Error).message}`,
      );
    }
  }
}
