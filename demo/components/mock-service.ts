/** In-memory "API" for the scheduler demos (TASKS 6.17): the scheduler emits requests, the app persists. */
import type { CalendarEvent } from "../../src/lib/scheduler";

export interface Occasion {
  id: number;
  name: string;
  from: Date;
  to: Date;
  allDay?: boolean;
  place?: string;
  notes?: string;
  kind?: string;
  image?: string;
  files?: string[];
}

const day = (offset: number, h = 0, m = 0) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  d.setHours(h, m);
  return d;
};

export function seed(): Occasion[] {
  return [
    { id: 1, name: "Team standup", from: day(0, 9), to: day(0, 9, 30), place: "Room 1", kind: "work" },
    {
      id: 2,
      name: "Design review",
      from: day(0, 9, 15),
      to: day(0, 10, 30),
      kind: "work",
      notes: "Bring the new mockups",
    },
    {
      id: 3,
      name: "Field visit",
      from: day(1, 13),
      to: day(1, 16),
      place: "North plot",
      kind: "field",
      image: "https://picsum.photos/seed/field/96",
    },
    { id: 4, name: "Conference", from: day(2), to: day(4), allDay: true, kind: "travel" },
    { id: 5, name: "Night irrigation", from: day(-1, 22), to: day(0, 4), kind: "field" },
    { id: 6, name: "Planning", from: day(5, 14), to: day(5, 15), kind: "work" },
    { id: 7, name: "Holiday", from: day(-3), to: day(-3), allDay: true, kind: "personal" },
  ];
}

export const categories = [
  { id: "work", label: "Work", color: "#0969da" },
  { id: "field", label: "Field", color: "#1a7f37" },
  { id: "travel", label: "Travel", color: "#8250df" },
  { id: "personal", label: "Personal", color: "#bf3989" },
];

export const toEvent = (o: Occasion): CalendarEvent<Occasion> => ({
  id: o.id,
  title: o.name,
  start: o.from,
  end: o.to,
  allDay: o.allDay,
  location: o.place,
  description: o.notes,
  categoryId: o.kind,
  data: o,
});

export function apply(
  list: Occasion[],
  action: "create" | "update" | "delete",
  event: Partial<CalendarEvent<Occasion>>,
): Occasion[] {
  const fromEvent = (base: Partial<Occasion>): Occasion => ({
    ...base,
    id: base.id ?? Math.max(0, ...list.map((o) => o.id)) + 1,
    name: event.title ?? "",
    from: event.start!,
    to: event.end!,
    allDay: event.allDay,
    place: event.location,
    notes: event.description,
    files: (event.data as Occasion | undefined)?.files ?? base.files,
  });
  if (action === "create") return [...list, fromEvent({ kind: "work" })];
  if (action === "update") return list.map((o) => (o.id === event.id ? fromEvent(o) : o));
  return list.filter((o) => o.id !== event.id);
}
