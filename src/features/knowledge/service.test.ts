import { describe, expect, it } from "vitest";
import { updateArticleWithRevision } from "./service";
import { seedKnowledgeArticles } from "@/data/mock/phase3-seed";

describe("knowledge service", () => {
  it("appends revision history without overwriting previous revisions", () => {
    const orig = seedKnowledgeArticles[0];
    const updated = updateArticleWithRevision(
      orig,
      {
        title: "Updated ROS 2 Guide",
        summary: orig.summary,
        content: "# Updated content\nNew steps",
        category: orig.category,
        divisionId: orig.divisionId ?? "",
        projectId: orig.projectId ?? "",
        tagsText: "ros2, updated",
        status: "published",
        revisionNote: "Added troubleshooting",
      },
      "Software",
      "Raka Pratama",
    );
    expect(updated.revisions).toHaveLength(orig.revisions.length + 1);
    expect(updated.revisions[0].summary).toBe("Added troubleshooting");
    expect(updated.revisions[0].previousTitle).toBe(orig.title);
  });
});
