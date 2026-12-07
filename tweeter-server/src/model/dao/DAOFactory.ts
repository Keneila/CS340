// AI-assisted: see AI-ATTRIBUTION.md
import { AuthTokenDAO } from "./AuthTokenDAO";
import { FeedDAO } from "./FeedDAO";
import { FollowDAO } from "./FollowDAO";
import { ImageDAO } from "./ImageDAO";
import { QueueDAO } from "./QueueDAO";
import { StoryDAO } from "./StoryDAO";
import { UserDAO } from "./UserDAO";

// Abstract factory: services ask this for DAOs instead of calling `new`, so
// they never know which database backs them.
export interface DAOFactory {
  getUserDAO(): UserDAO;
  getAuthTokenDAO(): AuthTokenDAO;
  getFollowDAO(): FollowDAO;
  getStoryDAO(): StoryDAO;
  getFeedDAO(): FeedDAO;
  getImageDAO(): ImageDAO;
  // The queue PostStatus sends each new status to, so followers' feeds can
  // be updated asynchronously.
  getPostStatusQueueDAO(): QueueDAO;
  // The queue of feed-update jobs (a status plus a page of followers) for
  // the UpdateFeeds Lambda.
  getUpdateFeedQueueDAO(): QueueDAO;
}
