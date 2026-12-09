/** State shape for the `bars` view: an array of values, with everything from `sortedFrom` on in its final place. */
export type BarsState = {
  values: number[]
  sortedFrom: number
  /**
   * Optional stable identity for each value (parallel to `values`). When set, the view
   * keys bars by id, so a bar that changes position slides there instead of jumping.
   */
  ids?: number[]
  /**
   * Optional named markers drawn under the bars, mapping a name to an index, for
   * example { low: 0, mid: 3, high: 7 } in binary search. Indexes outside the array are ignored.
   */
  pointers?: Record<string, number>
  /**
   * Optional visible range, inclusive. Only bars from..to are laid out, spread over the
   * full width (so the view zooms in as the range shrinks); bars before it slide out to
   * the left and bars after it to the right. from > to means nothing is left.
   */
  window?: { from: number; to: number }
  /** Optional index to set apart with a dashed line on each side, for example the middle in binary search. */
  split?: number
}

/**
 * State shape for the `cells` view: one or more labelled rows of boxes, drawn top to
 * bottom, for example the input, count and output arrays of counting sort.
 */
export type CellsState = {
  rows: {
    id: string
    label: string
    /** One value per box; null draws an empty box. */
    cells: (number | null)[]
    /** Text under each box. Defaults to the box's index. */
    indexLabels?: string[]
    /** Mark name per box index, coloured like Step.marks (see visualizer/marks.ts). */
    marks?: Record<number, string>
  }[]
}

/** One node of a binary tree. Ids are stable for the node's lifetime, so the view can animate it. */
export type TreeNode = { id: number; value: number; left: number | null; right: number | null }

/**
 * State shape for the `tree` view: a binary tree given as nodes and a root id.
 * Step.marks hold node ids. The view lays nodes out by inorder rank (x) and depth (y).
 */
export type TreeState = {
  nodes: TreeNode[]
  root: number | null
  /**
   * Number of levels to make room for. Set it to the deepest the tree gets during the
   * whole run, so the drawing doesn't rescale as the tree grows.
   */
  levels: number
  /** A value travelling down the tree, drawn as a tag beside node `at` (or above the root slot when null). */
  probe?: { value: number; at: number | null }
  /** Values written out so far, for example a traversal's output. Drawn under the tree. */
  output?: { label: string; values: number[] }
}
