import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { IdPreview } from './DocumentRequestWizard';

/* "Check and send": the ID the resident chose shows as a picture, so they can see it's readable. */
describe('Check and send: ID preview', () => {
  const created: string[] = [];
  beforeEach(() => {
    // jsdom has no object URLs; stand in for the browser's.
    URL.createObjectURL = vi.fn(() => {
      created.push('blob:id');
      return 'blob:id';
    });
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    created.length = 0;
  });

  it('shows a photo of the ID', () => {
    render(<IdPreview file={new File(['x'], 'my-id.jpg', { type: 'image/jpeg' })} />);
    expect(screen.getByRole('img', { name: 'my-id.jpg' })).toHaveAttribute('src', 'blob:id');
  });

  it('shows a PDF by its name', () => {
    render(<IdPreview file={new File(['x'], 'national-id.pdf', { type: 'application/pdf' })} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('national-id.pdf')).toBeInTheDocument();
  });

  it('frees the picture from memory when it goes away', () => {
    const { unmount } = render(<IdPreview file={new File(['x'], 'id.png', { type: 'image/png' })} />);
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:id');
  });
});
