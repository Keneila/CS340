// AI-assisted: see AI-ATTRIBUTION.md
import { LoginRequest, LoginResponse } from "tweeter-shared";
import { UserService } from "../../model/service/UserService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createHandler } from "../Handler";

export const handler = createHandler<LoginRequest, LoginResponse>(
  async (request) => {
    const [user, token] = await new UserService(getDAOFactory()).login(
      request.alias,
      request.password,
    );
    return { user, token };
  },
);
