export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try {
      const { initDatabase } = await import('./lib/initDb.js');
      await initDatabase();
      console.log('[Instrumentation] Database initialization triggered successfully.');

      // Prevent multiple parallel intervals during Next.js Dev/HMR reload cycles
      if (!globalThis.syncIntervalStarted) {
        globalThis.syncIntervalStarted = true;

        const { runSync } = await import('./lib/sync.js');
        
        // Run initial synchronization immediately on server boot
        runSync().catch(err => console.error('[Instrumentation Sync Error]', err));

        // State trackers for dynamic polling
        let lastRunTimestamp = Date.now();
        let isSyncing = false;
        let lastKnownInterval = null;

        // Run a frequent, lightweight check (every 5 seconds) to check for interval changes in .env
        setInterval(() => {
          const currentIntervalMs = process.env.SYNC_INTERVAL_MS 
            ? parseInt(process.env.SYNC_INTERVAL_MS, 10) 
            : 15 * 60 * 1000; // default to 15 minutes

          // Log when interval changes in .env
          if (currentIntervalMs !== lastKnownInterval) {
            console.log(`[Instrumentation Sync] Sync interval set/adjusted to ${currentIntervalMs}ms`);
            lastKnownInterval = currentIntervalMs;
          }

          const now = Date.now();
          if (now - lastRunTimestamp >= currentIntervalMs) {
            if (!isSyncing) {
              isSyncing = true;
              lastRunTimestamp = now;
              
              runSync()
                .catch(err => console.error('[Instrumentation Sync Error]', err))
                .finally(() => {
                  isSyncing = false;
                });
            }
          }
        }, 5000); // 5-second tick check
      }
    } catch (err) {
      console.error('[Instrumentation Error] Failed to bootstrap database or cron sync:', err);
    }
  }
}
