export const SESSION_COOKIE_NAME = "__session";

/** Firebase session cookies are valid for at most 14 days. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5;

/** Reject ID tokens whose sign-in happened longer ago than this. */
export const SESSION_AUTH_MAX_AGE_MS = 5 * 60 * 1000;

export const USERS_COLLECTION = "users";
