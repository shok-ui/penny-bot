/** Data access for user profiles and settings. */

const SETTINGS_FIELDS = ['currency', 'timezone', 'digestEnabled'];

export function createUserRepo(collections) {
  const { users } = collections;

  /**
   * Return the user document for a Telegram profile, creating it on first
   * contact with sensible defaults. Concurrent calls are safe (upsert).
   */
  async function findOrCreate(profile) {
    const now = new Date();
    return users.findOneAndUpdate(
      { telegramId: profile.telegramId },
      {
        $set: {
          username: profile.username ?? null,
          firstName: profile.firstName ?? null,
          updatedAt: now,
        },
        $setOnInsert: {
          telegramId: profile.telegramId,
          currency: 'USD',
          timezone: 'UTC',
          digestEnabled: false,
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
  }

  /** Apply a partial settings update; unknown fields are ignored. */
  async function updateSettings(telegramId, patch) {
    const allowed = {};
    for (const key of SETTINGS_FIELDS) {
      if (patch[key] !== undefined) allowed[key] = patch[key];
    }
    return users.findOneAndUpdate(
      { telegramId },
      { $set: { ...allowed, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
  }

  /** All users that opted in to the daily digest. */
  async function findDigestUsers() {
    return users.find({ digestEnabled: true }).toArray();
  }

  return { findOrCreate, updateSettings, findDigestUsers };
}
