// AI-assisted: see AI-ATTRIBUTION.md
import { FollowResponse, GetCountRequest } from "tweeter-shared";
import { UserService } from "../../model/service/UserService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createHandler } from "../Handler";

export const handler = createHandler<GetCountRequest, FollowResponse>(
  async (request) => {
    const [followerCount, followeeCount] = await new UserService(
      getDAOFactory(),
    ).unfollow(request.token, request.userAlias);
    return { followerCount, followeeCount };
  },
);
