import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MemberLayout } from '../src/layouts/member-layout';
import { Carousel } from '../src/components/layout/carousel';

describe('member layout width boundaries', () => {
  it('keeps the sidebar outside a constrained, independently scrolling main pane', () => {
    render(<MemoryRouter initialEntries={['/app']}><Routes>
      <Route path="/app" element={<MemberLayout />}><Route index element={<div>Workspace content</div>} /></Route>
    </Routes></MemoryRouter>);

    const main = screen.getByRole('main');
    const sidebar = screen.getByRole('complementary');
    expect(main).toHaveClass('min-w-0', 'flex-1', 'overflow-y-auto');
    expect(sidebar).toHaveClass('shrink-0', 'lg:w-[248px]');
    expect(main).toContainElement(screen.getByText('Workspace content'));
  });

  it('contains horizontal carousel scrolling inside its own track', () => {
    render(<Carousel label="Promotion ideas"><span>Promotion</span></Carousel>);
    const track = screen.getByRole('list', { name: 'Promotion ideas' });
    expect(track).toHaveClass('w-full', 'min-w-0', 'max-w-full', 'overflow-x-auto');
    expect(track.parentElement).toHaveClass('max-w-full');
  });
});
