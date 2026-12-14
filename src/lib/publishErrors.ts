// A publish error that retrying won't fix (missing permission, revoked
// token, account gone): lib/jobs/publishJobs.ts fails the job right away.
export class PermanentPublishError extends Error {}
