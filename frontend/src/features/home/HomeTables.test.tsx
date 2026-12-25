import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RatingsTable } from './HomeTables';

function renderTable(pinned: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RatingsTable matchId="demo" initialFormat="T20I" pinned={pinned} />
    </QueryClientProvider>,
  );
}

describe('RatingsTable', () => {
  it('shows one format, named as a scrollable region, with the placeholder disclosure', () => {
    renderTable(true);
    expect(screen.getByRole('table', { name: 'T20I player ratings' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'T20I player ratings' })).toBeTruthy();
    expect(screen.getByText('Starting points are placeholders, not real career figures.')).toBeTruthy();
  });

  it('pinned tables have no format switch of their own', () => {
    renderTable(true);
    expect(screen.queryByRole('group', { name: 'Rating format' })).toBeNull();
  });

  it('unpinned tables keep their format switch', () => {
    renderTable(false);
    expect(screen.getByRole('group', { name: 'Rating format' })).toBeTruthy();
  });
});
