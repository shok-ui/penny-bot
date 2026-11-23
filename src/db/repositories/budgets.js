/** Data access for monthly category budgets. */

export function createBudgetRepo(collections) {
  const { budgets } = collections;

  /** Create or replace the monthly limit for one category. */
  async function set(userId, category, limitMinor) {
    const now = new Date();
    await budgets.updateOne(
      { userId, category },
      {
        $set: { limitMinor, updatedAt: now },
        $setOnInsert: { userId, category, createdAt: now },
      },
      { upsert: true }
    );
  }

  /** All budgets of a user, sorted by category name. */
  async function list(userId) {
    return budgets.find({ userId }).sort({ category: 1 }).toArray();
  }

  /** Remove a budget; returns true when a document was deleted. */
  async function remove(userId, category) {
    const result = await budgets.deleteOne({ userId, category });
    return result.deletedCount > 0;
  }

  return { set, list, remove };
}
