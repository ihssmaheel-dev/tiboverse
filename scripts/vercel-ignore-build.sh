#!/bin/sh
# Vercel Ignored Build Step:
#   exit 0 -> skip build
#   exit 1 -> proceed with build
#
# Only build production (`main`) so staging merges and `tibo/*` PRs
# do not consume daily Vercel Hobby deployments.
if [ "$VERCEL_GIT_COMMIT_REF" = "main" ]; then
  exit 1
fi

exit 0
