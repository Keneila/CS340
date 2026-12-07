/**
 * @jest-environment node
 */
// AI-assisted: see AI-ATTRIBUTION.md
// The docblock above must be the first thing in the file or Jest ignores it.
//
// Milestone 4b integration test: posts a status through the real
// PostStatusPresenter, all the way to the deployed server, then reads the
// author's story back from the server. Only the view is mocked. The node
// environment is used because jsdom has no fetch.
//
// It expects the tables to hold the data from tweeter-server's SeedData
// script: @allen with the password "password". Each run adds one status to
// @allen's story (and queues it for his followers' feeds).
import { anything, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { AuthToken, User } from "tweeter-shared";
import { StatusService } from "../../src/model/service/StatusService";
import { UserService } from "../../src/model/service/UserService";
import {
  PostStatusPresenter,
  PostStatusView,
} from "../../src/presenter/PostStatusPresenter";

// Real server calls (cold starts, password hashing) can exceed Jest's 5s default.
jest.setTimeout(30_000);

const SEEDED_ALIAS = "@allen";
const SEEDED_PASSWORD = "password";
const PAGE_SIZE = 10;

describe("PostStatus integration", () => {
  const userService = new UserService();
  const statusService = new StatusService();
  let user: User;
  let authToken: AuthToken;

  beforeAll(async () => {
    // 1. Log in a user.
    [user, authToken] = await userService.login(SEEDED_ALIAS, SEEDED_PASSWORD);
  });

  afterAll(async () => {
    await userService.logout(authToken);
  });

  it("posts a status through the presenter and appends it to the user's story", async () => {
    // Unique text, so this run's status can't be confused with an earlier one.
    const postText = `Integration test post ${Date.now()}`;

    const mockView = mock<PostStatusView>();
    when(mockView.post).thenReturn(postText);
    when(mockView.displayInfoMessage(anything(), anything())).thenReturn(
      "toast-id",
    );
    const presenter = new PostStatusPresenter(instance(mockView));

    // 2. Post a status through the presenter, as the UI does. The presenter
    // sets the status's timestamp itself, so it must fall in this window.
    const timeBeforePost = Date.now();
    await presenter.submitPostCode(authToken, user);
    const timeAfterPost = Date.now();

    // 3. The user was told the post succeeded, and no error was shown.
    verify(mockView.displayInfoMessage("Status posted!", 2000)).once();
    verify(mockView.displayErrorMessage(anything())).never();

    // 4. The new status is now the newest in the user's story, with the
    // right details. (The story is written before PostStatus returns;
    // followers' feeds update later, asynchronously, so they aren't checked.)
    const [statuses] = await statusService.loadMoreStoryItems(
      authToken,
      SEEDED_ALIAS,
      PAGE_SIZE,
      null,
    );

    expect(statuses.length).toBeGreaterThan(0);
    const newest = statuses[0];
    expect(newest.post).toBe(postText);
    expect(newest.user.dto).toEqual(user.dto);
    expect(newest.timestamp).toBeGreaterThanOrEqual(timeBeforePost);
    expect(newest.timestamp).toBeLessThanOrEqual(timeAfterPost);
  });
});
