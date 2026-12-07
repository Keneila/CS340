// AI-assisted: see AI-ATTRIBUTION.md
//
// Adds the milestone 4b bulk test data: 10,000 generated users who all follow
// one "popular" user, so that user has exactly 10,000 followers. Posting as
// the popular user then puts exactly 10,000 new items in the feed table,
// which is what the performance test checks for.
//
// Run from the tweeter-server folder, after deploying the tables:
//   npm run build
//   node dist/scripts/BulkSeedData.js
// It uses your local AWS credentials (the same ones sam deploy uses).
//
// BEFORE RUNNING: raise the write capacity (WCU) of the user table, the
// follow table, AND the follow table's follow_index to about 200 (index
// writes count separately, and a throttled index throttles the table). At
// 1 WCU this script would take many hours. Lower them again afterwards.
//
// What it creates:
// - @popular ("Popular Person"), with 10,000 followers.
// - @seeduser00001 ... @seeduser10000, each following @popular (and so each
//   with 1 followee). They have no statuses and all share one profile image.
// All of them have the password "password".
//
// Safe to run again (e.g. after a failure partway through): every write
// either overwrites the same item or resets a count before setting it, so a
// rerun ends with the same data, not duplicates.
import bcrypt from "bcryptjs";
import { FakeData, UserDto } from "tweeter-shared";
import { DynamoDAOFactory } from "../model/dao/dynamodb/DynamoDAOFactory";
import { sleep } from "../model/dao/dynamodb/DynamoClient";

const PASSWORD = "password";
const FOLLOWER_COUNT = 10_000;
// How many generated users are written at once. Each user takes 3 writes
// (user, follow, followee count), plus 1 for the follow index, so 5 at a
// time stays near 200 WCU instead of flooding the tables with throttled
// requests.
const CONCURRENCY = 5;
const PROGRESS_EVERY = 500;
const MAX_RETRIES = 8;

// The same profile image for every generated user, as the spec allows.
const SHARED_IMAGE_URL = FakeData.instance.fakeUsers[0].dto.imageUrl;

const POPULAR_USER: UserDto = {
  alias: "@popular",
  firstName: "Popular",
  lastName: "Person",
  imageUrl: SHARED_IMAGE_URL,
};

// Retries a throttled write with a growing delay instead of failing the
// whole script, since the tables will still throttle bursts.
const withRetry = async (write: () => Promise<void>): Promise<void> => {
  for (let attempt = 0; ; attempt++) {
    try {
      await write();
      return;
    } catch (error) {
      const name = (error as Error).name;
      const throttled =
        name === "ProvisionedThroughputExceededException" ||
        name === "ThrottlingException";
      if (!throttled || attempt >= MAX_RETRIES) {
        throw error;
      }
      await sleep(200 * 2 ** attempt);
    }
  }
};

// @seeduser00001 for n = 1, so the aliases sort in number order.
const makeFollower = (n: number): UserDto => {
  const number = String(n).padStart(5, "0");
  return {
    alias: `@seeduser${number}`,
    firstName: "Seed",
    lastName: `User ${number}`,
    imageUrl: SHARED_IMAGE_URL,
  };
};

const main = async (): Promise<void> => {
  const factory = new DynamoDAOFactory();
  const userDAO = factory.getUserDAO();
  const followDAO = factory.getFollowDAO();

  console.log(
    "Make sure the user table, follow table, and follow_index have about " +
      "200 WCU, or this will be very slow.",
  );

  // One hash shared by all, since they share a password.
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  // putUser sets both counts to 0; the follower count is set at the end.
  console.log(`Adding ${POPULAR_USER.alias}...`);
  await withRetry(() => userDAO.putUser(POPULAR_USER, passwordHash));

  // Each follower: save the user (counts reset to 0), follow @popular, then
  // set their followee count to 1. Doing all three per user, in this order,
  // is what makes a rerun safe.
  const addFollower = async (n: number): Promise<void> => {
    const follower = makeFollower(n);
    await withRetry(() => userDAO.putUser(follower, passwordHash));
    await withRetry(() =>
      followDAO.putFollow(follower.alias, POPULAR_USER.alias),
    );
    await withRetry(() => userDAO.changeFolloweeCount(follower.alias, 1));
  };

  console.log(`Adding ${FOLLOWER_COUNT} followers of ${POPULAR_USER.alias}...`);
  const startTime = Date.now();
  for (let first = 1; first <= FOLLOWER_COUNT; first += CONCURRENCY) {
    const last = Math.min(first + CONCURRENCY - 1, FOLLOWER_COUNT);
    const group: Promise<void>[] = [];
    for (let n = first; n <= last; n++) {
      group.push(addFollower(n));
    }
    await Promise.all(group);

    if (last % PROGRESS_EVERY === 0 || last === FOLLOWER_COUNT) {
      const seconds = Math.round((Date.now() - startTime) / 1000);
      console.log(`  ${last} / ${FOLLOWER_COUNT} (${seconds}s)`);
    }
  }

  console.log(`Setting ${POPULAR_USER.alias}'s follower count...`);
  await withRetry(() =>
    userDAO.changeFollowerCount(POPULAR_USER.alias, FOLLOWER_COUNT),
  );

  console.log(
    `Done. Log in as ${POPULAR_USER.alias} with password "${PASSWORD}". ` +
      "Remember to lower the tables' WCU again.",
  );
};

main().catch((error) => {
  console.error("Bulk seeding failed:", error);
  process.exitCode = 1;
});
