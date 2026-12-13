// Lesson links for an example. The catalog is a local fixture and there is no public lesson repository to link to,
// so `pin` is null and every example gets no link. Nothing imports this module yet.
import catalog from '../data/lessons.fixture.json';

export type Pin = { repo: string; commit: string };

const pin: Pin | null = null;

export function lessonLinks(example: string, at: Pin | null = pin, lessons = catalog) {
  if (!at) return [];
  return lessons
    .filter((l) => l.example === example)
    .map((l) => ({ title: l.title, href: `${at.repo}/tree/${at.commit}/lessons/${l.id}` }));
}
