// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { DAOFactory } from "../dao/DAOFactory";
import { FeedDAO } from "../dao/FeedDAO";
import { FollowDAO } from "../dao/FollowDAO";
import { QueueDAO } from "../dao/QueueDAO";
import { StoryDAO } from "../dao/StoryDAO";
import { AuthorizationService } from "./AuthorizationService";
import { Service } from "./Service";

// How many followers each Update Feed Queue message holds. The M4B tips
// recommend 100: four batch writes of 25 per message.
const FOLLOWERS_PER_UPDATE_FEED_MESSAGE = 100;

// The body of each Update Feed Queue message: a status, and the followers
// whose feeds it should be added to.
export interface UpdateFeedMessage {
  status: StatusDto;
  followerAliases: string[];
}

export class StatusService extends Service {
  private readonly storyDAO: StoryDAO;
  private readonly feedDAO: FeedDAO;
  private readonly followDAO: FollowDAO;
  private readonly postStatusQueueDAO: QueueDAO;
  private readonly updateFeedQueueDAO: QueueDAO;
  private readonly authorizationService: AuthorizationService;

  public constructor(daoFactory: DAOFactory) {
    super(daoFactory);
    this.storyDAO = daoFactory.getStoryDAO();
    this.feedDAO = daoFactory.getFeedDAO();
    this.followDAO = daoFactory.getFollowDAO();
    this.postStatusQueueDAO = daoFactory.getPostStatusQueueDAO();
    this.updateFeedQueueDAO = daoFactory.getUpdateFeedQueueDAO();
    this.authorizationService = new AuthorizationService(daoFactory);
  }

  public async loadMoreFeedItems(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: StatusDto | null,
  ): Promise<[StatusDto[], boolean]> {
    await this.authorizationService.authenticate(token);
    return this.feedDAO.getPageOfFeed(userAlias, pageSize, lastItem);
  }

  public async loadMoreStoryItems(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: StatusDto | null,
  ): Promise<[StatusDto[], boolean]> {
    await this.authorizationService.authenticate(token);
    return this.storyDAO.getPageOfStory(userAlias, pageSize, lastItem);
  }

  public async postStatus(token: string, newStatus: StatusDto): Promise<void> {
    // Users may only post as themselves: the status's author must be the
    // user the token belongs to.
    const currentAlias = await this.authorizationService.authenticate(token);
    if (newStatus.user.alias !== currentAlias) {
      throw new Error("[unauthorized] You can only post statuses as yourself");
    }
    if (!newStatus.post || newStatus.post.trim() === "") {
      throw new Error("[bad-request] Status text cannot be empty");
    }

    await this.storyDAO.putStatus(newStatus);

    // Queue the status and return right away. Followers' feeds are updated
    // later, asynchronously, by the PostUpdateFeedMessages and UpdateFeeds
    // Lambdas, so posting stays fast however many followers the author has.
    await this.postStatusQueueDAO.sendMessage(JSON.stringify(newStatus));
  }

  // Called by the PostUpdateFeedMessages Lambda for each status taken off the
  // Post Status Queue. Pages through the author's followers and sends one
  // Update Feed Queue message per page, so the UpdateFeeds Lambda can write
  // each page of followers' feeds separately.
  public async queueFeedUpdates(status: StatusDto): Promise<void> {
    let lastFollowerAlias: string | null = null;
    let hasMore = true;

    while (hasMore) {
      const [followerAliases, morePages]: [string[], boolean] =
        await this.followDAO.getPageOfFollowerAliases(
          status.user.alias,
          FOLLOWERS_PER_UPDATE_FEED_MESSAGE,
          lastFollowerAlias,
        );

      if (followerAliases.length > 0) {
        const message: UpdateFeedMessage = { status, followerAliases };
        await this.updateFeedQueueDAO.sendMessage(JSON.stringify(message));
        lastFollowerAlias = followerAliases[followerAliases.length - 1];
      }

      // Also stop on an empty page so a bad hasMore flag can't loop forever.
      hasMore = morePages && followerAliases.length > 0;
    }
  }

  // Called by the UpdateFeeds Lambda for each Update Feed Queue message: adds
  // the message's status to the feed of each of its followers.
  public async updateFeeds(message: UpdateFeedMessage): Promise<void> {
    await this.feedDAO.putFeedItems(message.followerAliases, message.status);
  }
}
