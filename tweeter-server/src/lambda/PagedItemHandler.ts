// AI-assisted: see AI-ATTRIBUTION.md
import { PagedItemRequest, PagedItemResponse } from "tweeter-shared";
import { createHandler } from "./Handler";

export type LoadMoreItems<T> = (
  token: string,
  userAlias: string,
  pageSize: number,
  lastItem: T | null,
) => Promise<[T[], boolean]>;

// Builds a Lambda handler that loads one page of items and wraps it in a
// successful paged response. Each paged lambda only supplies how to load.
export const createPagedItemHandler = <T>(loadMore: LoadMoreItems<T>) =>
  createHandler<PagedItemRequest<T>, PagedItemResponse<T>>(async (request) => {
    const [items, hasMore] = await loadMore(
      request.token,
      request.userAlias,
      request.pageSize,
      request.lastItem,
    );
    return { items, hasMore };
  });
