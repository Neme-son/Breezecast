export interface Slide { label: string; text: string }

export interface Song {
  id: string;
  book?: string;
  number?: number;
  title: string;
  author?: string;
  copyright?: string;
  slides: Slide[];
  updated: number;
}

export interface MediaItem { id: string; name: string; kind: 'image' | 'video'; blob: Blob }

export type Background =
  | { kind: 'color'; color: string }
  | { kind: 'gradient'; from: string; to: string; angle: number }
  | { kind: 'media'; mediaId: string };

export interface Theme {
  id: string;
  name: string;
  bg: Background;
  font: string;
  color: string;
  maxSize: number; // max text height, % of output height
  shadow: boolean;
  align: 'center' | 'left';
  dim: number; // 0–0.8 darkening over image/video backgrounds
}

export type ItemRef =
  | { kind: 'song'; songId: string }
  | { kind: 'text'; title: string; text: string }
  | { kind: 'scripture'; book: number; chapter: number; verse?: number; endChapter?: number; endVerse?: number; perSlide: number }
  | { kind: 'media'; mediaId: string };

export const SEGMENTS = ['Opening', 'Worship', 'The Word', 'Response', 'Closing'] as const;

export interface ScheduleItem {
  id: string;
  ref: ItemRef;
  themeId?: string;
  segment?: string; // one of SEGMENTS
  lead?: string;
  notes?: string;
  length?: number; // seconds; a default by type is used when missing
}

export interface Service {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  status: 'draft' | 'ready';
  items: ScheduleItem[];
}

export interface LowerThird {
  template: 'split' | 'band' | 'line' | 'pill' | 'tag';
  bg: string; box: string; accent: string; text: string;
  position: 'left' | 'center' | 'right';
  margin: number; // % of height from the bottom
}

export interface NameTag { line1: string; line2: string }

export interface Ticker {
  messages: string[];
  label: string;
  speed: number; // px per second at 720p
  bg: string; text: string; labelBg: string;
  position: 'bottom' | 'top';
  onProjector: boolean;
  onStream: boolean;
  separator: string;
}

/** What a background layer shows: a live input, a stored image/video, or nothing (= theme background). */
export type BgSource = { kind: 'input'; id: string } | { kind: 'media'; id: string } | null;

export interface Scene {
  bg: BgSource;
  text: { title: string; body: string; label: string } | null;
  themeId: string;
  style: 'full' | 'lower';
  ref: { itemId: string; index: number } | null;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
