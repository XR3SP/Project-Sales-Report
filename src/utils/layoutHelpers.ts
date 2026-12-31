import { ColumnSpan, LayoutBandConfig, LayoutTableId } from '../types/settings';
import { generateId } from './salesStorage';

function cloneLayout(layout: LayoutBandConfig[]): LayoutBandConfig[] {
  return layout.map((b) => ({
    ...b,
    columns: b.columns.map((c) => ({
      ...c,
      tables: [...c.tables],
    })),
  }));
}

function pruneEmpty(layout: LayoutBandConfig[]): LayoutBandConfig[] {
  return layout
    .map((b) => ({
      ...b,
      columns: b.columns.filter((c) => c.tables.length > 0),
    }))
    .filter((b) => b.columns.length > 0);
}

function locateTable(
  layout: LayoutBandConfig[],
  tableId: LayoutTableId
): { bIdx: number; cIdx: number; tIdx: number } | null {
  for (let bIdx = 0; bIdx < layout.length; bIdx++) {
    const band = layout[bIdx];
    for (let cIdx = 0; cIdx < band.columns.length; cIdx++) {
      const tIdx = band.columns[cIdx].tables.indexOf(tableId);
      if (tIdx !== -1) return { bIdx, cIdx, tIdx };
    }
  }
  return null;
}

export function setTableColumnSpan(
  layout: LayoutBandConfig[],
  tableId: LayoutTableId,
  span: ColumnSpan
): LayoutBandConfig[] {
  const next = cloneLayout(layout);
  const pos = locateTable(next, tableId);
  if (!pos) return layout;
  next[pos.bIdx].columns[pos.cIdx].span = span;
  return next;
}

export function moveTableUp(
  layout: LayoutBandConfig[],
  tableId: LayoutTableId
): LayoutBandConfig[] {
  const next = cloneLayout(layout);
  const pos = locateTable(next, tableId);
  if (!pos) return layout;
  const col = next[pos.bIdx].columns[pos.cIdx];

  // Jika bukan tabel paling atas di kolom ini, tukar ke atas dalam kolom yang sama
  if (pos.tIdx > 0) {
    const tmp = col.tables[pos.tIdx - 1];
    col.tables[pos.tIdx - 1] = col.tables[pos.tIdx];
    col.tables[pos.tIdx] = tmp;
    return next;
  }

  // Jika di atas kolom dan masih ada baris (band) di atasnya, pindahkan ke baris atas
  if (pos.bIdx > 0) {
    col.tables.splice(pos.tIdx, 1);
    const targetBand = next[pos.bIdx - 1];
    const targetColIdx = Math.min(pos.cIdx, targetBand.columns.length - 1);
    targetBand.columns[targetColIdx].tables.push(tableId);
    return pruneEmpty(next);
  }

  return layout;
}

export function moveTableDown(
  layout: LayoutBandConfig[],
  tableId: LayoutTableId
): LayoutBandConfig[] {
  const next = cloneLayout(layout);
  const pos = locateTable(next, tableId);
  if (!pos) return layout;
  const col = next[pos.bIdx].columns[pos.cIdx];

  // Jika bukan tabel paling bawah di kolom ini, tukar ke bawah dalam kolom yang sama
  if (pos.tIdx < col.tables.length - 1) {
    const tmp = col.tables[pos.tIdx + 1];
    col.tables[pos.tIdx + 1] = col.tables[pos.tIdx];
    col.tables[pos.tIdx] = tmp;
    return next;
  }

  // Jika ada baris (band) di bawahnya, pindahkan ke baris bawah
  if (pos.bIdx < next.length - 1) {
    col.tables.splice(pos.tIdx, 1);
    const targetBand = next[pos.bIdx + 1];
    const targetColIdx = Math.min(pos.cIdx, targetBand.columns.length - 1);
    targetBand.columns[targetColIdx].tables.unshift(tableId);
    return pruneEmpty(next);
  }

  // Jika sudah di baris paling bawah dan masih ada tabel lain di baris/kolom yang sama, buat baris baru di bawah
  const band = next[pos.bIdx];
  if (band.columns.length > 1 || col.tables.length > 1) {
    col.tables.splice(pos.tIdx, 1);
    next.push({
      id: generateId('band'),
      columns: [{ id: generateId('col'), span: col.span, tables: [tableId] }],
    });
    return pruneEmpty(next);
  }

  return layout;
}

export function moveTableLeft(
  layout: LayoutBandConfig[],
  tableId: LayoutTableId
): LayoutBandConfig[] {
  const next = cloneLayout(layout);
  const pos = locateTable(next, tableId);
  if (!pos) return layout;
  const band = next[pos.bIdx];
  const col = band.columns[pos.cIdx];

  if (pos.cIdx > 0) {
    // Jika satu-satunya tabel di kolom ini, geser seluruh kolom ke kiri
    if (col.tables.length === 1) {
      const tmp = band.columns[pos.cIdx - 1];
      band.columns[pos.cIdx - 1] = band.columns[pos.cIdx];
      band.columns[pos.cIdx] = tmp;
      return next;
    }
    // Jika bertumpuk, pindahkan tabel ini ke kolom sebelah kiri
    col.tables.splice(pos.tIdx, 1);
    band.columns[pos.cIdx - 1].tables.push(tableId);
    return pruneEmpty(next);
  }

  // Jika di kolom paling kiri namun bertumpuk dengan tabel lain, pisahkan jadi kolom kiri tersendiri
  if (col.tables.length > 1) {
    col.tables.splice(pos.tIdx, 1);
    band.columns.unshift({
      id: generateId('col'),
      span: 4,
      tables: [tableId],
    });
    return pruneEmpty(next);
  }

  return layout;
}

export function moveTableRight(
  layout: LayoutBandConfig[],
  tableId: LayoutTableId
): LayoutBandConfig[] {
  const next = cloneLayout(layout);
  const pos = locateTable(next, tableId);
  if (!pos) return layout;
  const band = next[pos.bIdx];
  const col = band.columns[pos.cIdx];

  if (pos.cIdx < band.columns.length - 1) {
    // Jika satu-satunya tabel di kolom ini, geser seluruh kolom ke kanan
    if (col.tables.length === 1) {
      const tmp = band.columns[pos.cIdx + 1];
      band.columns[pos.cIdx + 1] = band.columns[pos.cIdx];
      band.columns[pos.cIdx] = tmp;
      return next;
    }
    // Jika bertumpuk, pindahkan tabel ini ke kolom sebelah kanan
    col.tables.splice(pos.tIdx, 1);
    band.columns[pos.cIdx + 1].tables.unshift(tableId);
    return pruneEmpty(next);
  }

  // Jika di kolom paling kanan namun bertumpuk, pisahkan jadi kolom kanan baru
  if (col.tables.length > 1) {
    col.tables.splice(pos.tIdx, 1);
    band.columns.push({
      id: generateId('col'),
      span: 4,
      tables: [tableId],
    });
    return pruneEmpty(next);
  }

  return layout;
}

export function dropTableOntoTable(
  layout: LayoutBandConfig[],
  draggedId: LayoutTableId,
  targetId: LayoutTableId
): LayoutBandConfig[] {
  if (draggedId === targetId) return layout;
  const next = cloneLayout(layout);
  const src = locateTable(next, draggedId);
  const dst = locateTable(next, targetId);
  if (!src || !dst) return layout;

  const srcCol = next[src.bIdx].columns[src.cIdx];
  const dstCol = next[dst.bIdx].columns[dst.cIdx];

  // Lepas dari posisi asal
  srcCol.tables.splice(src.tIdx, 1);

  // Masukkan tepat di posisi target (recompute indeks bila di kolom yang sama)
  const newDstIdx = dstCol.tables.indexOf(targetId);
  if (newDstIdx === -1) {
    dstCol.tables.push(draggedId);
  } else {
    dstCol.tables.splice(newDstIdx, 0, draggedId);
  }

  return pruneEmpty(next);
}

export function removeTableFromLayout(
  layout: LayoutBandConfig[],
  tableId: LayoutTableId
): LayoutBandConfig[] {
  const next = cloneLayout(layout);
  const pos = locateTable(next, tableId);
  if (!pos) return layout;
  next[pos.bIdx].columns[pos.cIdx].tables.splice(pos.tIdx, 1);
  return pruneEmpty(next);
}

export function addTableToLayout(
  layout: LayoutBandConfig[],
  tableId: LayoutTableId,
  span: ColumnSpan = 6
): LayoutBandConfig[] {
  const next = cloneLayout(layout);
  next.push({
    id: generateId('band'),
    columns: [{ id: generateId('col'), span, tables: [tableId] }],
  });
  return next;
}

export function reorderArray<T>(list: T[], fromIdx: number, toIdx: number): T[] {
  if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) return list;
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}
