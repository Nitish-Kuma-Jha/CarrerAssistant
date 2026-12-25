import assert from "node:assert/strict";
import test from "node:test";
import { updatePortfolio } from "../src/controllers/portfolioController.js";
import Portfolio from "../src/models/Portfolio.js";
import { updatePortfolioData } from "../src/services/portfolioService.js";

test("updates validated portfolio fields only for the authenticated user", async (t) => {
    const user = { _id: "0123456789abcdef01234567" };
    const projectId = "abcdef0123456789abcdef01";
    let updateCall;

    t.mock.method(Portfolio, "findOneAndUpdate", async (...args) => {
        updateCall = args;
        return { user: user._id };
    });

    await updatePortfolioData(user, {
        bio: "About me",
        headline: "Engineer",
        socialLinks: { github: "https://github.com/example" },
        layoutConfig: { theme: "light", bentoOrder: ["profile"] },
        showRoadmap: false,
        showSkills: true,
        featuredProjects: [projectId],
        customSections: [{ title: "Work", content: "Details" }],
    });

    assert.deepEqual(updateCall, [
        { user: user._id },
        {
            $set: {
                bio: "About me",
                headline: "Engineer",
                socialLinks: { github: "https://github.com/example" },
                layoutConfig: { theme: "light", bentoOrder: ["profile"] },
                showRoadmap: false,
                showSkills: true,
                featuredProjects: [projectId],
                customSections: [{ title: "Work", content: "Details" }],
            },
            $setOnInsert: { user: user._id },
        },
        { new: true, upsert: true, runValidators: true },
    ]);
});

test("rejects owner, protected, unknown, and malformed values before updating", async (t) => {
    let updateCalls = 0;
    t.mock.method(Portfolio, "findOneAndUpdate", async () => {
        updateCalls += 1;
    });

    const user = { _id: "0123456789abcdef01234567" };
    const invalidUpdates = [
        { user: "abcdef0123456789abcdef01" },
        { _id: "abcdef0123456789abcdef01" },
        { createdAt: "2026-01-01" },
        { $set: { bio: "injected" } },
        { showSkills: "false" },
        { socialLinks: { admin: "unexpected" } },
        { featuredProjects: ["not-an-object-id"] },
    ];

    for (const update of invalidUpdates) {
        await assert.rejects(updatePortfolioData(user, update), { name: "ZodError" });
    }

    assert.equal(updateCalls, 0);
});

test("returns a client error for invalid portfolio updates", async () => {
    const response = {
        statusCode: 200,
        body: null,
        status(statusCode) {
            this.statusCode = statusCode;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };

    await updatePortfolio({
        user: { _id: "0123456789abcdef01234567" },
        body: { user: "abcdef0123456789abcdef01" },
    }, response);

    assert.equal(response.statusCode, 400);
    assert.equal(response.body.message, "Invalid portfolio data");
});
