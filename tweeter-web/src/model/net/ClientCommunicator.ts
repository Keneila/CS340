// AI-assisted: see AI-ATTRIBUTION.md
import { TweeterRequest, TweeterResponse } from "tweeter-shared";

const UNREACHABLE_MESSAGE =
  "Could not reach the server. Please check your connection and try again.";
const GENERIC_ERROR_MESSAGE =
  "Something went wrong on our end. Please try again later.";

export class ClientCommunicator {
  private SERVER_URL: string;

  public constructor(SERVER_URL: string) {
    this.SERVER_URL = SERVER_URL;
  }

  public async doPost<REQ extends TweeterRequest, RES extends TweeterResponse>(
    req: REQ | undefined,
    endpoint: string,
    headers?: Headers,
  ): Promise<RES> {
    if (headers && req) {
      headers.append("Content-type", "application/json");
    } else if (req) {
      headers = new Headers({
        "Content-type": "application/json",
      });
    }

    // Request bodies are not logged: they can hold passwords and auth tokens.
    const url = this.getUrl(endpoint);
    const params = this.getParams(
      "POST",
      headers,
      req ? JSON.stringify(req) : req,
    );

    let resp: Response;
    try {
      resp = await fetch(url, params);
    } catch (error) {
      // fetch only throws when the server couldn't be reached at all.
      console.error(error);
      throw new Error(UNREACHABLE_MESSAGE);
    }

    if (resp.ok) {
      // Be careful with the return type here. resp.json() returns Promise<any> which means there is no type checking on response.
      const response: RES = await resp.json();
      return response;
    }

    // Error responses from our Lambdas are { "error": "[tag] message" }.
    // Others (e.g. API Gateway's own 403 or 502) may not be, so fall back to
    // a generic message.
    let serverMessage: unknown = undefined;
    try {
      const body: { error?: unknown } = await resp.json();
      serverMessage = body.error;
    } catch {
      // Not JSON; keep the generic message.
    }
    console.error(`Server responded ${resp.status}:`, serverMessage);
    throw new Error(this.toUserMessage(serverMessage));
  }

  // Removes the "[bad-request] "-style tag, which is only there so API
  // Gateway can pick the status code.
  private toUserMessage(serverMessage: unknown): string {
    if (typeof serverMessage !== "string" || serverMessage.trim() === "") {
      return GENERIC_ERROR_MESSAGE;
    }
    return serverMessage.replace(/^\[[a-z-]+\]\s*/, "");
  }

  private getUrl(endpoint: string): string {
    return this.SERVER_URL + endpoint;
  }

  private getParams(
    method: string,
    headers?: Headers,
    body?: BodyInit,
  ): RequestInit {
    const params: RequestInit = { method: method };

    if (headers) {
      params.headers = headers;
    }

    if (body) {
      params.body = body;
    }

    return params;
  }
}
