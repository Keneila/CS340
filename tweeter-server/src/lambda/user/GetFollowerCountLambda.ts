// AI-assisted: see AI-ATTRIBUTION.md
import { GetCountRequest, GetCountResponse } from "tweeter-shared";
import { UserService } from "../../model/service/UserService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createHandler } from "../Handler";

export const handler = createHandler<GetCountRequest, GetCountResponse>(
  async (request) => ({
    count: await new UserService(getDAOFactory()).getFollowerCount(
      request.token,
      request.userAlias,
    ),
  }),
);
