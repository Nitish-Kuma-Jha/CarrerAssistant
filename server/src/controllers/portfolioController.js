import { ZodError } from "zod";
import { getPortfolioData, updatePortfolioData } from "../services/portfolioService.js";
import { logError } from "../utils/safeLogger.js";

export const getPortfolio = async (req, res) => {
    try {
        const data = await getPortfolioData(req.user);
        res.json(data);
    } catch (error) {
        logError("portfolio.get", error, req.requestId);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const updatePortfolio = async (req, res) => {
    try {
        const portfolio = await updatePortfolioData(req.user, req.body);
        res.json(portfolio);
    } catch (error) {
        if (error instanceof ZodError) {
            return res.status(400).json({
                message: "Invalid portfolio data",
                errors: error.issues.map(({ code, path, message }) => ({
                    code,
                    path,
                    message,
                })),
            });
        }
        logError("portfolio.update", error, req.requestId);
        res.status(500).json({ message: "Internal Server Error" });
    }
};
