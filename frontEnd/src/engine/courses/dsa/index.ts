import { binarySearch } from './binarySearch.ts'
import { binarySearchTree } from './binarySearchTree.ts'
import { bubbleSort } from './bubbleSort.ts'
import { cocktailSort } from './cocktailSort.ts'
import { countingSort } from './countingSort.ts'
import { heapSort } from './heapSort.ts'
import { insertionSort } from './insertionSort.ts'
import { mergeSort } from './mergeSort.ts'
import { quickSort } from './quickSort.ts'
import { selectionSort } from './selectionSort.ts'

/** Every Data Structures & Algorithms module, by slug. Loaded lazily by the registry. */
export const modules = {
  [selectionSort.meta.slug]: selectionSort,
  [bubbleSort.meta.slug]: bubbleSort,
  [insertionSort.meta.slug]: insertionSort,
  [mergeSort.meta.slug]: mergeSort,
  [quickSort.meta.slug]: quickSort,
  [heapSort.meta.slug]: heapSort,
  [cocktailSort.meta.slug]: cocktailSort,
  [countingSort.meta.slug]: countingSort,
  [binarySearch.meta.slug]: binarySearch,
  [binarySearchTree.meta.slug]: binarySearchTree,
}
