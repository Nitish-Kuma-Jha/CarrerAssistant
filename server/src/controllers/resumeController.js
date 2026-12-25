import { generateResumeData } from "../services/resumeService.js";
import Resume from "../models/Resume.js";
import { logError } from "../utils/safeLogger.js";

export const getResume = async (req, res) => {
    try {
        const resume = await Resume.findOne({ user: req.user._id });
        if (!resume) {
            return res.json(null);
        }
        res.json(resume);
    } catch (error) {
        logError("resume.get", error, req.requestId);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const generateResume = async (req, res) => {
    try {
        const resume = await generateResumeData(req.user, {
            requestId: req.requestId,
        });
        res.json(resume);
    } catch (error) {
        logError("resume.generate", error, req.requestId);
        res.status(500).json({
            message: error.isPublic ? error.message : "Internal Server Error",
        });
    }
};
