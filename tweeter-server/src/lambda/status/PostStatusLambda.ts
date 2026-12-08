// AI-assisted: see AI-ATTRIBUTION.md
import { PostStatusRequest, TweeterResponse } from "tweeter-shared";
import { StatusService } from "../../model/service/StatusService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createHandler } from "../Handler";

export const handler = createHandler<PostStatusRequest, TweeterResponse>(
  async (request) => {
    await new StatusService(getDAOFactory()).postStatus(
      request.token,
      request.newStatus,
    );
    return {};
  },
);
