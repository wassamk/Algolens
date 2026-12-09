import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { collect } from '../engine/collect'
import { binarySearchTree } from '../engine/courses/dsa/binarySearchTree'
import { bubbleSort } from '../engine/courses/dsa/bubbleSort'
import { countingSort } from '../engine/courses/dsa/countingSort'
import { AlgorithmPlayer } from './AlgorithmPlayer'

describe('AlgorithmPlayer view kinds', () => {
  it('draws bars', () => {
    const trace = collect(bubbleSort, [3, 1, 2])
    render(<AlgorithmPlayer meta={bubbleSort.meta} view="bars" steps={trace.steps} />)
    expect(screen.getByRole('img', { name: /Bars showing the values 3, 1, 2/ })).toBeTruthy()
  })

  it('draws cells', () => {
    const trace = collect(countingSort, [2, 0, 1])
    render(<AlgorithmPlayer meta={countingSort.meta} view="cells" steps={trace.steps} />)
    expect(screen.getByRole('list', { name: 'Input A: 2, 0, 1' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Output B: empty, empty, empty' })).toBeTruthy()
  })

  it('draws a tree', () => {
    const trace = collect(binarySearchTree, { values: [5, 3, 8], op: 'inorder' })
    render(<AlgorithmPlayer meta={binarySearchTree.meta} view="tree" steps={trace.steps} />)
    expect(screen.getByRole('img', { name: 'Binary search tree with 3 nodes: 3, 5, 8' })).toBeTruthy()
    expect(screen.getByText(/Here is the tree/)).toBeTruthy()
  })
})
