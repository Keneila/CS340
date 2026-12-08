// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto, UserDto } from "tweeter-shared";
import { UserDAO } from "../UserDAO";
import { DynamoPagedDAO, PageQuery } from "./DynamoPagedDAO";

// Attributes every status item has, in both the story and feed tables. These
// must match those tables in template.yaml.
export const AUTHOR_ALIAS = "author_alias";
export const POST = "post";
export const TIMESTAMP = "timestamp";

// A status as stored: only the author's alias, not their name or image.
interface StoredStatus {
  readonly authorAlias: string;
  readonly post: string;
  readonly timestamp: number;
}

// Base class for DAOs whose items are statuses (story and feed). Status items
// store only the author's alias, so authors are looked up through the UserDAO
// passed in, one batch lookup per page. Subclasses supply their table and
// keys; writing the status fields, paging newest first, and the author lookup
// live here once.
export abstract class DynamoStatusDAO extends DynamoPagedDAO {
  public constructor(private readonly userDAO: UserDAO) {
    super();
  }

  // The status's fields as item attributes. Subclasses add their own keys.
  protected toStatusItem(status: StatusDto): Record<string, unknown> {
    return {
      [AUTHOR_ALIAS]: status.user.alias,
      [POST]: status.post,
      [TIMESTAMP]: status.timestamp,
    };
  }

  // Returns one page of statuses, newest first, with their authors filled in,
  // plus whether more remain.
  protected async getPageOfStatuses(
    query: Omit<PageQuery, "descending">,
  ): Promise<[statuses: StatusDto[], hasMore: boolean]> {
    const [stored, hasMore] = await this.getPage(
      { ...query, descending: true },
      (item): StoredStatus => ({
        authorAlias: item[AUTHOR_ALIAS] as string,
        post: item[POST] as string,
        timestamp: Number(item[TIMESTAMP]),
      }),
    );
    return [await this.attachAuthors(stored), hasMore];
  }

  // Looks up every author on the page in one batch. A missing author means
  // the tables are inconsistent, so it throws (the error handler logs it and
  // sends the user a generic message).
  private async attachAuthors(stored: StoredStatus[]): Promise<StatusDto[]> {
    if (stored.length === 0) {
      return [];
    }

    const authors = await this.userDAO.getUsers(
      stored.map((status) => status.authorAlias),
    );
    const authorsByAlias = new Map<string, UserDto>(
      authors.map((author) => [author.alias, author]),
    );

    return stored.map((status) => {
      const author = authorsByAlias.get(status.authorAlias);
      if (author === undefined) {
        throw new Error(`Status author ${status.authorAlias} does not exist`);
      }
      return { post: status.post, user: author, timestamp: status.timestamp };
    });
  }
}
