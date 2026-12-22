/** Postgres throws on a malformed uuid, so ids from a URL are checked first. */
export const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
