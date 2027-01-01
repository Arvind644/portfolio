import { defineCollection, z } from "astro:content";

const postsCollection = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    publishedAt: z.date(),
    description: z.string(),
    isPublish: z.boolean(),
    isDraft: z.boolean().default(false),
    tags: z.array(z.string()).optional(),
  }),
});

// The file name is the address: shotly-ai.md becomes /projects/shotly-ai
const caseStudiesCollection = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    results: z.array(z.object({ value: z.string(), label: z.string() })),
  }),
});

export const collections = {
  posts: postsCollection,
  caseStudies: caseStudiesCollection,
};
