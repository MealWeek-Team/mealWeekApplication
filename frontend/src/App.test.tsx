import { test, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

test('renders a heading', () => {
  render(<h1>Hello React</h1>)
  expect(screen.getByText('Hello React')).toBeTruthy()
})

