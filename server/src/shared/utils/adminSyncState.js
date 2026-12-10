let syncVersion = Date.now();

/**
 * Returns the monotonically increasing version counter for teacher/admin data mutations.
 */
export function getAdminSyncVersion() {
  return syncVersion;
}

/**
 * Increments the sync version so connected Admin portals immediately refresh changed data.
 */
export function bumpAdminSyncVersion() {
  syncVersion += 1;
  return syncVersion;
}

/**
 * Express middleware that bumps the Admin sync version after successful state-changing requests.
 */
export function trackAdminMutations(req, res, next) {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    res.on("finish", () => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        bumpAdminSyncVersion();
      }
    });
  }
  next();
}
