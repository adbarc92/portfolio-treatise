import { getCollection } from "astro:content";
import type { APIRoute } from "astro";

import { claims } from "../lib/claims";
import { buildLlmsTxt } from "../lib/discovery.mjs";
import { isPublished } from "../lib/drafts.mjs";

export const GET: APIRoute = async () => {
  const [posts, eidos] = await Promise.all([
    getCollection("blog", ({ data }) => isPublished(data, false)),
    getCollection("eidos"),
  ]);
  posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
  eidos.sort((a, b) => a.data.order - b.data.order);

  return new Response(buildLlmsTxt({ claims, posts, eidos }), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
