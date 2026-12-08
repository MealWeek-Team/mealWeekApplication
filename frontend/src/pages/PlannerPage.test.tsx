import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter } from 'react-router-dom'
import PlannerPage from './PlannerPage'
import { startOfWeek, toIsoDate } from '../utils/week'
import {
  listMealPlans,
  updateMealPlanServings,
} from '../api/mealPlans'

vi.mock('../auth/useAuth', () => {
  const user = { id: 'user-1' }
  return {
    useAuth: () => ({ user }),
  }
})

vi.mock('../api/mealPlans', () => ({
  listMealPlans: vi.fn(),
  createMealPlan: vi.fn(),
  deleteMealPlan: vi.fn(),
  updateMealPlanServings: vi.fn(),
}))

vi.mock('../api/recipes', () => ({
  listMyRecipes: vi.fn().mockResolvedValue([]),
}))

const entry = {
  id: 'meal-1',
  date: toIsoDate(startOfWeek(new Date())),
  mealSlot: 'lunch',
  servings: 2,
  recipe: {
    id: 'recipe-1',
    name: 'Pasta',
    servings: 2,
  },
} as Awaited<ReturnType<typeof listMealPlans>>[number]

function renderPlanner() {
  render(
    <MemoryRouter>
      <PlannerPage />
    </MemoryRouter>
  )
}

async function openMeal() {
  const button = await screen.findByRole('button', {
    name: /Edit Pasta/,
  })
  fireEvent.click(button)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listMealPlans).mockResolvedValue([entry])
})

afterEach(() => {
  cleanup()
})

describe('PlannerPage meal servings', () => {
  it('displays the planned meal and its servings', async () => {
    renderPlanner()

    expect(await screen.findByText('Pasta')).toBeInTheDocument()
    expect(screen.getByText('2 servings')).toBeInTheDocument()
  })

  it('increases servings and saves the change', async () => {
    vi.mocked(updateMealPlanServings).mockResolvedValue({
      ...entry,
      servings: 3,
    })

    renderPlanner()
    await openMeal()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase servings for Pasta',
      })
    )

    expect(updateMealPlanServings).toHaveBeenCalledWith(
      'meal-1', 3
    )

    expect(await screen.findByText('3 servings'))
      .toBeInTheDocument()
  })

  it('decreases servings and saves the change', async () => {
    vi.mocked(updateMealPlanServings).mockResolvedValue({
      ...entry,
      servings: 1,
    })

    renderPlanner()
    await openMeal()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Decrease servings for Pasta',
      })
    )

    expect(updateMealPlanServings).toHaveBeenCalledWith(
      'meal-1', 1
    )

    expect(await screen.findByText('1 serving'))
      .toBeInTheDocument()
  })

  it('prevents servings from going below one', async () => {
    vi.mocked(listMealPlans).mockResolvedValue([
      { ...entry, servings: 1 },
    ])

    renderPlanner()
    await openMeal()

    const button = screen.getByRole('button', {
      name: 'Decrease servings for Pasta',
    })

    expect(button).toBeDisabled()
    fireEvent.click(button)

    expect(updateMealPlanServings).not.toHaveBeenCalled()
  })

  it('shows an error when saving servings fails', async () => {
    vi.mocked(updateMealPlanServings).mockRejectedValue(
      new Error('Failed to update servings.')
    )

    renderPlanner()
    await openMeal()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase servings for Pasta',
      })
    )

    expect(await screen.findByRole('alert'))
      .toHaveTextContent('Failed to update servings.')

    expect(screen.getByText('2 servings'))
      .toBeInTheDocument()
  })

  it('shows an error when loading the plan fails', async () => {
    vi.mocked(listMealPlans).mockRejectedValue(
      new Error('Failed to load the weekly plan.')
    )

    renderPlanner()

    expect(await screen.findByRole('alert'))
      .toHaveTextContent('Failed to load the weekly plan.')
  })
})

