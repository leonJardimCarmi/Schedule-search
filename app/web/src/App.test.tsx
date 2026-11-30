import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import { render } from './test/render.tsx'

describe('App', () => {
  it('shows the title', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'סידור משמרות' })).toBeInTheDocument()
  })

  it('shows the contract version it understands, from shared', () => {
    render(<App />)
    expect(screen.getByText(/גרסת החוזה שהאפליקציה מבינה: 1/)).toBeInTheDocument()
  })
})
