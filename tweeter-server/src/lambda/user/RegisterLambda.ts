// AI-assisted: see AI-ATTRIBUTION.md
import { LoginResponse, RegisterRequest } from "tweeter-shared";
import { UserService } from "../../model/service/UserService";
import { getDAOFactory } from "../DAOFactoryProvider";
import { createHandler } from "../Handler";

export const handler = createHandler<RegisterRequest, LoginResponse>(
  async (request) => {
    const [user, token] = await new UserService(getDAOFactory()).register(
      request.firstName,
      request.lastName,
      request.alias,
      request.password,
      request.userImageBytes,
      request.imageFileExtension,
    );
    return { user, token };
  },
);
