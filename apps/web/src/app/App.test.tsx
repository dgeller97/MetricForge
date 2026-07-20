import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('application shell', () => {
  it('shows a functional local data entry point', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /build dashboards you can explain and trust/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /load e-commerce sample/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /upload csv or parquet/i })).toBeEnabled();
  });
});
