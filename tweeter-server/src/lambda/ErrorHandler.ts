// AI-assisted: see AI-ATTRIBUTION.md

// Errors whose message starts with one of these tags were written for the
// user (e.g. "[bad-request] Invalid alias or password"), so they are sent to
// the client as-is. The tags must match the selection patterns in
// template.yaml's error responses.
const USER_FACING_TAG = /^\[(bad-request|unauthorized)\]/;

// What the user sees for every other error. Internal details (AWS SDK
// errors, table or bucket names, data problems) stay in the CloudWatch log.
// The tag makes API Gateway return a 500.
const INTERNAL_ERROR_MESSAGE =
  "[internal-server-error] Something went wrong on our end. Please try again later.";

// Wraps a Lambda handler so every error it throws reaches the client with a
// tag and without internal details. User-facing errors pass through
// unchanged. Any other error (including ones tagged
// "[internal-server-error]" and untagged ones like DynamoDB throttling) is
// logged in full and replaced with a generic message. Without a tag, API
// Gateway would fall back to its 200 response and the client would treat
// the error as a success.
export const withErrorHandling = <REQ, RES>(
  handler: (request: REQ) => Promise<RES>,
): ((request: REQ) => Promise<RES>) => {
  return async (request: REQ): Promise<RES> => {
    try {
      return await handler(request);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (USER_FACING_TAG.test(message)) {
        throw error;
      }

      console.error("Internal server error:", error);
      throw new Error(INTERNAL_ERROR_MESSAGE);
    }
  };
};
