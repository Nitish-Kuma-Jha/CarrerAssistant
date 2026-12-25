import { randomUUID } from "node:crypto";

const requestIdMiddleware = (req, res, next) => {
    req.requestId = randomUUID();
    res.set("X-Request-ID", req.requestId);
    next();
};

export default requestIdMiddleware;
