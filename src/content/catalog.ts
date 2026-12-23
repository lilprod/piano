import type { ContentCatalog } from '../contracts';
import { contentData } from './data';
import type { ContentData } from './types';

export function createContentCatalog(data: ContentData = contentData): ContentCatalog {
  const lessons = new Map(data.lessons.map((lesson) => [lesson.id, lesson]));
  const charts = new Map(data.charts.map((chart) => [chart.id, chart]));
  const shapes = new Map(data.chordShapes.map((shape) => [shape.name, shape]));
  return {
    worlds: (instrument) =>
      data.worlds.filter((world) => world.instrument === instrument).sort((a, b) => a.order - b.order),
    lesson: (id) => lessons.get(id),
    chart: (id) => charts.get(id),
    songs: (instrument) =>
      data.charts.filter((chart) => chart.kind === 'song' && chart.instrument === instrument),
    chordShape: (name) => shapes.get(name),
  };
}
