// AI-assisted: see AI-ATTRIBUTION.md
import { TweeterRequest, TweeterResponse } from "tweeter-shared";
import { withErrorHandling } from "./ErrorHandler";

// The fields a response type adds beyond TweeterResponse's success and
// message, e.g. { count: number } for GetCountResponse.
export type ResponseBody<RES extends TweeterResponse> = Omit<
  RES,
  "success" | "message"
>;

// Builds an API Lambda handler. Each Lambda only supplies how to turn its
// request into the rest of its response (handle); this adds success: true
// and message: null, and wraps everything in withErrorHandling. A failed
// request throws instead of returning success: false, so success is always
// true here.
export const createHandler = <
  REQ extends TweeterRequest,
  RES extends TweeterResponse,
>(
  handle: (request: REQ) => Promise<ResponseBody<RES>>,
): ((request: REQ) => Promise<TweeterResponse & ResponseBody<RES>>) =>
  withErrorHandling(
    async (request: REQ): Promise<TweeterResponse & ResponseBody<RES>> => {
      const body = await handle(request);
      return { success: true, message: null, ...body };
    },
  );
