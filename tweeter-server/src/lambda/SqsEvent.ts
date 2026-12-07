// AI-assisted: see AI-ATTRIBUTION.md

// The parts of the event Lambda passes to an SQS-triggered handler that our
// handlers use: each record's body is one message's text. Declared here so
// the server doesn't need the @types/aws-lambda package.
export interface SqsEvent {
  Records: { body: string }[];
}
