/**
 * Hand-off between the review-media feed and the reviews list: when the feed
 * closes, the reviews page scrolls back to the review that owned the media.
 */
export const reviewMediaNav = {
  pendingReviewId: null as string | null,
};
