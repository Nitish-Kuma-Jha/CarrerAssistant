import { z } from "zod";

const optionalString = z.string().optional();

export const portfolioUpdateSchema = z.object({
    bio: optionalString,
    headline: optionalString,
    socialLinks: z.object({
        github: optionalString,
        linkedin: optionalString,
        twitter: optionalString,
        external: optionalString,
    }).strict().optional(),
    layoutConfig: z.object({
        theme: optionalString,
        bentoOrder: z.array(z.string()).optional(),
    }).strict().optional(),
    showRoadmap: z.boolean().optional(),
    showSkills: z.boolean().optional(),
    featuredProjects: z.array(z.string().regex(/^[a-f\d]{24}$/i)).optional(),
    customSections: z.array(z.object({
        title: optionalString,
        content: optionalString,
    }).strict()).optional(),
}).strict();
