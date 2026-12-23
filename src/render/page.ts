/** Mise en page fixe (partition et tablature) : des lignes de mesures, tournées page par page. */

const MIN_MEASURE_WIDTH = 140;
const MAX_MEASURES_PER_ROW = 4;
const MAX_ROWS = 3;
export const PAGE_MARGIN = 8;
/** Décalage des notes après la barre de mesure. */
const NOTE_INSET = 16;

export interface Row {
  fromBeat: number;
  toBeat: number;
  top: number;
}

export interface Page {
  rows: Row[];
  left: number;
  measureWidth: number;
  barBeats: number;
  xOfBar(row: Row, beat: number): number;
  xOfNote(row: Row, beat: number): number;
  rowAt(beat: number): Row | undefined;
}

export function layoutPage(options: {
  beat: number;
  endBeat: number;
  barBeats: number;
  width: number;
  height: number;
  header: number;
  rowHeight: number;
}): Page {
  const { beat, endBeat, barBeats, width, height, header, rowHeight } = options;
  const left = PAGE_MARGIN + header;
  const usable = Math.max(1, width - left - PAGE_MARGIN);
  const perRow = Math.max(1, Math.min(MAX_MEASURES_PER_ROW, Math.floor(usable / MIN_MEASURE_WIDTH)));
  const rowCount = Math.max(1, Math.min(MAX_ROWS, Math.floor(height / rowHeight)));
  const measures = Math.max(1, Math.ceil(endBeat / barBeats - 1e-6));
  const perPage = perRow * rowCount;
  const measure = Math.min(measures - 1, Math.max(0, Math.floor(beat / barBeats + 1e-6)));
  const first = Math.floor(measure / perPage) * perPage;
  const measureWidth = usable / perRow;
  const used = Math.min(rowCount, Math.ceil((measures - first) / perRow));
  const offset = Math.max(0, (height - used * rowHeight) / 2);

  const rows: Row[] = [];
  for (let i = 0; i < used; i += 1) {
    const from = first + i * perRow;
    rows.push({
      fromBeat: from * barBeats,
      toBeat: Math.min(measures, from + perRow) * barBeats,
      top: offset + i * rowHeight,
    });
  }
  const xOfBar = (row: Row, at: number) => left + ((at - row.fromBeat) / barBeats) * measureWidth;
  return {
    rows,
    left,
    measureWidth,
    barBeats,
    xOfBar,
    xOfNote: (row, at) => xOfBar(row, at) + NOTE_INSET,
    rowAt: (at) => rows.find((row) => at >= row.fromBeat && at < row.toBeat),
  };
}
