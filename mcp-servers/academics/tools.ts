import type { ToolDef } from "../../lib/mcp/types";
import data from "./data.json";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export const tools: ToolDef[] = [
  {
    name: "search_handbook",
    description:
      "Search the academic handbook / policy manual for a topic such as attendance, grading, plagiarism, re-evaluation, withdrawal, or library borrowing rules. Returns the relevant policy text.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Topic or keyword, e.g. 'attendance', 'plagiarism', 'GPA'." },
      },
      required: ["query"],
    },
    handler: ({ query }: { query: string }) => {
      const needle = query.toLowerCase();
      const matches = data.handbook.filter(
        (p) =>
          p.topic.toLowerCase().includes(needle) ||
          p.title.toLowerCase().includes(needle) ||
          p.body.toLowerCase().includes(needle),
      );
      return { query, matchCount: matches.length, sections: matches };
    },
  },
  {
    name: "get_academic_deadlines",
    description:
      "List important academic deadlines (registration, submissions, examinations, finance), optionally only those still upcoming. Sorted by date.",
    inputSchema: {
      type: "object",
      properties: {
        upcomingOnly: { type: "boolean", description: "If true, only return deadlines on/after today." },
        category: { type: "string", description: "Optional category filter, e.g. 'Examination'." },
      },
    },
    handler: ({ upcomingOnly, category }: { upcomingOnly?: boolean; category?: string }) => {
      const today = todayISO();
      let deadlines = [...data.deadlines];
      if (upcomingOnly) deadlines = deadlines.filter((d) => d.date >= today);
      if (category) deadlines = deadlines.filter((d) => d.category.toLowerCase() === category.toLowerCase());
      deadlines.sort((a, b) => a.date.localeCompare(b.date));
      return { asOf: today, count: deadlines.length, deadlines };
    },
  },
  {
    name: "get_exam_schedule",
    description: "Get the end-semester examination schedule, optionally filtered to a specific course.",
    inputSchema: {
      type: "object",
      properties: {
        course: { type: "string", description: "Optional course code or name fragment, e.g. 'CS301' or 'Algebra'." },
      },
    },
    handler: ({ course }: { course?: string }) => {
      let exams = [...data.examSchedule];
      if (course) {
        const needle = course.toLowerCase();
        exams = exams.filter((e) => e.course.toLowerCase().includes(needle));
      }
      exams.sort((a, b) => a.date.localeCompare(b.date));
      return { count: exams.length, exams };
    },
  },
];
