// AI-assisted: see AI-ATTRIBUTION.md
import { LogoutRequest, TweeterResponse } from "tweeter-shared";
import { UserService } from "../../model/service/UserService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createHandler } from "../Handler";

export const handler = createHandler<LogoutRequest, TweeterResponse>(
  async (request) => {
    await new UserService(getDAOFactory()).logout(request.token);
    return {};
  },
);
