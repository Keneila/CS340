// AI-assisted: see AI-ATTRIBUTION.md

// Sends messages to one message queue, so the work they describe is done
// later, asynchronously, by whatever reads that queue.
export interface QueueDAO {
  // Adds a message with the given body (e.g. a JSON string) to the queue.
  sendMessage(messageBody: string): Promise<void>;
}
