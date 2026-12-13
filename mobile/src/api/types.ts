/** Shapes returned by the FastAPI backend. */

export type DaySummary = {
  id: number;
  name: string;
  date_key: string;
  month: number;
  day: number;
  source: string;
  official: boolean;
  url: string | null;
  summary: string | null;
};

export type DayDetail = DaySummary & {
  slug: string;
  why: string | null;
  curiosities: string[] | null;
  proclaimed_by: string | null;
  since: number | null;
  tags: string[] | null;
};

export type DayList = {
  count: number;
  items: DaySummary[];
};

export type DateNames = {
  count: number;
  items: Record<string, string[]>;
};
