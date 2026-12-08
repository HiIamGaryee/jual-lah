import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

describe('Step 13 page width safety (static source check)', () => {
  const source = (path: string) => readFileSync(resolve(__dirname, '../src', path), 'utf8');
  const pages = ['features/posters/PosterMakerPage.tsx', 'features/saved-promotions/SavedPromotionsPage.tsx', 'features/saved-promotions/SavePromotionDialog.tsx'];

  it('uses no viewport-width sizing, CSS zoom or fixed export-size widths', () => {
    pages.forEach((path) => {
      const code = source(path);
      expect(code).not.toMatch(/w-screen|100vw|zoom:|w-\[(1080|1920|2480)px\]/);
    });
  });

  it('bounds the poster editor columns and scales the preview inside its container', () => {
    const code = source('features/posters/PosterMakerPage.tsx');
    expect(code).toContain('lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)]');
    expect(code).toContain('max-w-full');
    expect(code).toContain('calculatePreviewScale(plan.width, plan.height, box.width, box.height)');
  });
});
