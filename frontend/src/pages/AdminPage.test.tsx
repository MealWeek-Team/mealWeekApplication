import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import AdminPage from './AdminPage'
import {
  getIngredientCatalog,
  createIngredient,
  renameIngredient,
  mergeIngredient,
  deleteIngredient,
} from '../api/ingredients'

vi.mock('../api/ingredients', () => ({
  getIngredientCatalog: vi.fn(),
  createIngredient: vi.fn(),
  renameIngredient: vi.fn(),
  mergeIngredient: vi.fn(),
  deleteIngredient: vi.fn(),
}))

const tomato = {
  id: '1',
  name: 'Tomato',
  unit: 'g',
  category: 'Vegetables',
}

const tomatoes = {
  id: '2',
  name: 'Tomatoes',
  unit: 'g',
}

const oil = {
  id: '3',
  name: 'Olive oil',
  unit: 'ml',
}

const catalog = [tomato, tomatoes, oil]

async function renderAdmin() {
  render(<AdminPage />)

  await screen.findByRole('heading', {
    name: 'Tomato',
  })
}

function ingredientRow(name: string) {
  const heading = screen.getByRole('heading', {
    name,
  })

  return within(heading.closest('tr')!)
}

beforeEach(() => {
  vi.resetAllMocks()

  vi.mocked(getIngredientCatalog)
    .mockResolvedValue(catalog)

  vi.spyOn(window, 'confirm')
    .mockReturnValue(true)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Ingredient administration', () => {
  it('displays the ingredient catalog', async () => {
    await renderAdmin()

    expect(screen.getByRole('heading', {
      name: 'Tomato',
    })).toBeInTheDocument()

    expect(screen.getByRole('heading', {
      name: 'Olive oil',
    })).toBeInTheDocument()
  })

  it('adds a new ingredient', async () => {
    const carrot = {
      id: '4',
      name: 'Carrot',
      unit: 'g',
      category: 'Vegetables',
    }

    vi.mocked(createIngredient)
      .mockResolvedValue(carrot)

    vi.mocked(getIngredientCatalog)
      .mockResolvedValueOnce(catalog)
      .mockResolvedValueOnce([...catalog, carrot])

    await renderAdmin()

    fireEvent.change(
      screen.getByLabelText('Ingredient name'),
      { target: { value: 'Carrot' } }
    )

    fireEvent.change(
      screen.getByLabelText('Unit', { exact: true }),
      { target: { value: 'g' } }
    )

    fireEvent.change(
      screen.getByLabelText('Category (optional)'),
      { target: { value: 'Vegetables' } }
    )

    fireEvent.click(screen.getByRole('button', {
      name: 'Add ingredient',
    }))

    expect(createIngredient).toHaveBeenCalledWith({
      name: 'Carrot',
      unit: 'g',
      category: 'Vegetables',
    })

    expect(await screen.findByRole('heading', {
      name: 'Carrot',
    })).toBeInTheDocument()
  })

  it('renames an ingredient', async () => {
    vi.spyOn(window, 'prompt')
      .mockReturnValue('Cherry tomato')

    vi.mocked(renameIngredient)
      .mockResolvedValue({})

    vi.mocked(getIngredientCatalog)
      .mockResolvedValueOnce(catalog)
      .mockResolvedValueOnce([
        { ...tomato, name: 'Cherry tomato' },
        tomatoes,
        oil,
      ])

    await renderAdmin()

    fireEvent.click(
      ingredientRow('Tomato').getByRole('button', {
        name: 'Rename',
      })
    )

    expect(renameIngredient)
      .toHaveBeenCalledWith('1', 'Cherry tomato')

    expect(await screen.findByRole('heading', {
      name: 'Cherry tomato',
    })).toBeInTheDocument()
  })

  it('removes an unused ingredient', async () => {
    vi.mocked(deleteIngredient)
      .mockResolvedValue({ message: 'Deleted' })

    vi.mocked(getIngredientCatalog)
      .mockResolvedValueOnce(catalog)
      .mockResolvedValueOnce([tomatoes, oil])

    await renderAdmin()

    fireEvent.click(
      ingredientRow('Tomato').getByRole('button', {
        name: 'Remove',
      })
    )

    expect(deleteIngredient)
      .toHaveBeenCalledWith('1')

    expect(await screen.findByRole('status'))
      .toHaveTextContent('Ingredient removed successfully.')

    await screen.findByRole('row', { name: /Tomatoes/ })

    expect(screen.queryByRole('heading', {
      name: 'Tomato',
    })).not.toBeInTheDocument()
  })

  it('preserves a used ingredient when deletion is rejected', async () => {
    vi.mocked(deleteIngredient).mockRejectedValue(
      new Error('Ingredient is used in recipes.')
    )

    await renderAdmin()

    fireEvent.click(
      ingredientRow('Tomato').getByRole('button', {
        name: 'Remove',
      })
    )

    expect(await screen.findByRole('alert'))
      .toHaveTextContent('Ingredient is used in recipes.')

    expect(screen.getByRole('heading', {
      name: 'Tomato',
    })).toBeInTheDocument()
  })

  it('merges two ingredients with the same unit', async () => {
    vi.mocked(mergeIngredient).mockResolvedValue({
      message: 'Merged',
      mergedIngredient: '1',
      targetIngredient: '2',
      updatedRecipes: 1,
    })

    vi.mocked(getIngredientCatalog)
      .mockResolvedValueOnce(catalog)
      .mockResolvedValueOnce([tomatoes, oil])

    await renderAdmin()

    fireEvent.change(
      screen.getByLabelText('Ingredient to merge'),
      { target: { value: '1' } }
    )

    fireEvent.change(
      screen.getByLabelText('Ingredient to keep'),
      { target: { value: '2' } }
    )

    fireEvent.click(screen.getByRole('button', {
      name: 'Merge ingredients',
    }))

    expect(mergeIngredient)
      .toHaveBeenCalledWith('1', '2')

    expect(await screen.findByRole('status'))
      .toHaveTextContent('Ingredients merged successfully.')
  })

  it('excludes the source and different-unit merge targets', async () => {
    await renderAdmin()

    fireEvent.change(
      screen.getByLabelText('Ingredient to merge'),
      { target: { value: '1' } }
    )

    const target = within(
      screen.getByLabelText('Ingredient to keep')
    )

    expect(target.getByRole('option', {
      name: 'Tomatoes (g)',
    })).toBeInTheDocument()

    expect(target.queryByRole('option', {
      name: 'Olive oil (ml)',
    })).not.toBeInTheDocument()

    expect(target.queryByRole('option', {
      name: 'Tomato (g)',
    })).not.toBeInTheDocument()
  })

  it('filters ingredients by search', async () => {
    await renderAdmin()

    fireEvent.change(
      screen.getByRole('searchbox'),
      { target: { value: 'olive' } }
    )

    expect(screen.getByRole('heading', {
      name: 'Olive oil',
    })).toBeInTheDocument()

    expect(screen.queryByRole('heading', {
      name: 'Tomato',
    })).not.toBeInTheDocument()
  })

  it('displays an error when loading fails', async () => {
    vi.mocked(getIngredientCatalog).mockRejectedValue(
      new Error('Failed to load ingredients.')
    )

    render(<AdminPage />)

    expect(await screen.findByRole('alert'))
      .toHaveTextContent('Failed to load ingredients.')
  })
})
