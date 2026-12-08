// AI-assisted: see AI-ATTRIBUTION.md
import { IsFollowerRequest, IsFollowerResponse } from "tweeter-shared";
import { UserService } from "../../model/service/UserService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createHandler } from "../Handler";

export const handler = createHandler<IsFollowerRequest, IsFollowerResponse>(
  async (request) => ({
    isFollower: await new UserService(getDAOFactory()).getIsFollowerStatus(
      request.token,
      request.userAlias,
      request.selectedUserAlias,
    ),
  }),
);
