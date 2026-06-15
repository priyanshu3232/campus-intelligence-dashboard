import type { ToolDef } from "../../lib/mcp/types";
import data from "./data.json";

type Book = (typeof data.books)[number];

function matchesQuery(book: Book, q: string): boolean {
  const needle = q.toLowerCase().trim();
  return (
    book.title.toLowerCase().includes(needle) ||
    book.author.toLowerCase().includes(needle) ||
    book.subject.toLowerCase().includes(needle) ||
    book.isbn.includes(needle) ||
    book.id.toLowerCase() === needle
  );
}

function describeAvailability(book: Book) {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    subject: book.subject,
    location: book.location,
    copiesAvailable: book.copiesAvailable,
    copiesTotal: book.copiesTotal,
    status: book.copiesAvailable > 0 ? "Available" : "All copies checked out",
    nextReturnDate: book.copiesAvailable > 0 ? null : book.dueIfBorrowed,
  };
}

export const tools: ToolDef[] = [
  {
    name: "search_books",
    description:
      "Search the campus library catalogue by title, author, subject, or ISBN. Returns matching books with their real-time availability and shelf location.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search text: a title, author, subject, or ISBN." },
      },
      required: ["query"],
    },
    handler: ({ query }: { query: string }) => {
      const results = data.books.filter((b) => matchesQuery(b, query)).map(describeAvailability);
      return { query, matchCount: results.length, results };
    },
  },
  {
    name: "get_book_availability",
    description:
      "Check whether a specific book is available right now, how many copies are free, and when the next copy is due back if none are available.",
    inputSchema: {
      type: "object",
      properties: {
        titleOrId: { type: "string", description: "The exact-ish title or the book id (e.g. BK-1002)." },
      },
      required: ["titleOrId"],
    },
    handler: ({ titleOrId }: { titleOrId: string }) => {
      const book = data.books.find((b) => matchesQuery(b, titleOrId));
      if (!book) return { found: false, message: `No catalogue entry matched "${titleOrId}".` };
      return { found: true, ...describeAvailability(book) };
    },
  },
  {
    name: "get_library_hours",
    description: "Get the library opening hours for the week, or for a specific day of the week.",
    inputSchema: {
      type: "object",
      properties: {
        day: {
          type: "string",
          description: "Optional day of week, e.g. 'Friday'. Omit to get the full week.",
        },
      },
    },
    handler: ({ day }: { day?: string }) => {
      if (day) {
        const key = Object.keys(data.hours).find((d) => d.toLowerCase() === day.toLowerCase());
        if (!key) return { error: `Unknown day "${day}".` };
        return { day: key, hours: (data.hours as Record<string, string>)[key] };
      }
      return { week: data.hours };
    },
  },
  {
    name: "list_available_study_rooms",
    description:
      "List bookable study rooms that currently have free time slots, optionally filtered by minimum capacity or whether a whiteboard is required.",
    inputSchema: {
      type: "object",
      properties: {
        minCapacity: { type: "number", description: "Only return rooms that seat at least this many people." },
        needsWhiteboard: { type: "boolean", description: "If true, only return rooms with a whiteboard." },
      },
    },
    handler: ({ minCapacity, needsWhiteboard }: { minCapacity?: number; needsWhiteboard?: boolean }) => {
      const rooms = data.studyRooms.filter((r) => {
        if (minCapacity != null && r.capacity < minCapacity) return false;
        if (needsWhiteboard && !r.hasWhiteboard) return false;
        return r.freeSlots.length > 0;
      });
      return { availableRooms: rooms.length, rooms };
    },
  },
];
