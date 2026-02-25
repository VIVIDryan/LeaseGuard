import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { requestContext } from "./middleware/requestContext";
import { requestLogger } from "./middleware/requestLogger";
import { apiRateLimiter } from "./middleware/rateLimiter";
import { healthRouter } from "./routes/health";
import { analyzeLeaseRouter } from "./routes/analyzeLease";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { logger } from "./utils/logger";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(requestContext);
app.use(requestLogger);
app.use(apiRateLimiter);

app.use(healthRouter);
app.use(analyzeLeaseRouter);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.PORT, () => {
  logger.info("Server started", {
    port: env.PORT,
    mode: env.ANALYZE_MODE,
    model: env.LLM_MODEL
  });
});
