// AI-assisted: see AI-ATTRIBUTION.md
import { GetUserRequest, GetUserResponse } from "tweeter-shared";
import { UserService } from "../../model/service/UserService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createHandler } from "../Handler";

export const handler = createHandler<GetUserRequest, GetUserResponse>(
  async (request) => ({
    user: await new UserService(getDAOFactory()).getUser(
      request.token,
      request.alias,
    ),
  }),
);
