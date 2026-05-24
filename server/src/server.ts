import { env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { createApp } from "./app.js";
import { startAutoCleanerScheduler } from "./services/cleaner.service.js";
import { startDailyWorkflowScheduler } from "./services/daily-workflow.service.js";

async function bootstrap() {
  await connectDatabase();
  const app = createApp();

  app.listen(env.PORT, () => {
    console.log(`Server listening on ${env.SERVER_URL}`);
  });

  startAutoCleanerScheduler();
  startDailyWorkflowScheduler();
}

void bootstrap().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
