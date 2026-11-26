// Runs async jobs for the SAME key one after another. Used so a double-clicked
// "Place order" button can't create two orders: the second request waits for the
// first to finish, then sees the order it created and reuses it.
// (This lock lives in this server's memory. That is correct while the API runs as ONE
// instance. If you ever scale to several instances, move the lock into the database.)
const tails = new Map();

export async function withUserLock(key, job) {
  const previous = tails.get(key) ?? Promise.resolve();
  let release;
  const mine = new Promise((resolve) => { release = resolve; });
  const tail = previous.then(() => mine);
  tails.set(key, tail);

  await previous;
  try {
    return await job();
  } finally {
    release();
    if (tails.get(key) === tail) tails.delete(key); // don't leak memory for idle users
  }
}
