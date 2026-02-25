import morgan from "morgan";

morgan.token("req_id", (_req, res) => (res.locals.requestId as string) ?? "-");

export const requestLogger = morgan(":req_id :method :url :status :response-time ms");
