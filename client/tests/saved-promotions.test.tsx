import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { localProductsRepository } from '@/features/products/repositories/local-products.repository';
import { STORAGE_KEYS, writeVersioned } from '@/services/storage.service';
import { createBackup, parseBackup, restoreBackup } from '@/services/backup.service';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useUiStore } from '@/stores/ui.store';
import i18n from '@/config/i18n';
import {
  SavedPromotionError, checkFreshness, notifySavedPromotionsChanged, querySavedPromotions, savedPromotionsRepository as repo,
} from '@/features/saved-promotions/saved-promotions.repository';
import { buildSavedPromotionInput, recalculateSavedPromotion } from '@/features/saved-promotions/saved-promotions.service';
import { saveCombo } from './fixtures/step13.fixture';
import SavedPromotionsPage from '@/features/saved-promotions/SavedPromotionsPage';
import MemberHomePage from '@/pages/member/MemberHomePage';

const dataset = JSON.parse(readFileSync(resolve(__dirname, '../../shared/promotions.json'), 'utf8'));
vi.mock('@/features/promotions/services/promotion-knowledge.service', () => ({
  fetchPromotionLibrary: vi.fn(async () => ({ promotions: dataset.promotions, meta: { schemaVersion: 1, datasetVersion: dataset.datasetVersion ?? '1', promotionCount: 30, categoryIds: [], salesGoalIds: [] } })),
}));

function draftOnly(name: string) {
  return repo.createSavedPromotion({ ...buildSavedPromotionInput({ schemaVersion: 1, name, goal: null, description: '', period: null, combinationMode: 'independent', blocks: [] }, null, 'test'), campaignName: name, campaignDescription: '', campaignPeriod: null, status: 'draft' });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  notifySavedPromotionsChanged();
  const workspace = { ...useWorkspaceStore.getState().workspace, businessName: 'Kedai Boss', preferredLanguage: 'ms' as const, onboardingStatus: 'completed' as const };
  writeVersioned(STORAGE_KEYS.workspace, workspace);
  useWorkspaceStore.setState({ workspace, persistenceStatus: 'saved' });
  useUiStore.getState().setLocale('ms');
  void i18n.changeLanguage('ms');
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('saved promotion repository', () => {
  it('starts empty and saves the regression fixture with the expected financial snapshot', async () => {
    expect(repo.listSavedPromotions()).toEqual([]);
    const { record, response } = await saveCombo();
    expect(response.result).toMatchObject({ status: 'calculated', revenueSen: 650, contributionSen: 320, customerSavingsSen: 100 });
    expect(record.financialSnapshot).toMatchObject({ revenueSen: 650, totalVariableCostSen: 330, contributionSen: 320, customerSavingsSen: 100, engine: 'shared-financial-engine' });
    expect(record.financialSnapshot!.contributionMarginBps! / 100).toBeCloseTo(49.23, 2);
    expect(record.productSnapshots.map((product) => [product.name, product.costPriceSen, product.sellingPriceSen])).toEqual([['Nasi Lemak', 250, 500], ['Teh Ais', 80, 250]]);
    expect(record.financialSnapshotTimestamp).toMatch(/^\d{4}-/);
    expect(repo.listSavedPromotions()).toHaveLength(1);
  });

  it('saves incomplete work as a draft and rejects ready status without a calculation', () => {
    expect(draftOnly('Idea').status).toBe('draft');
    const input = buildSavedPromotionInput({ schemaVersion: 1, name: 'X', goal: 'increase_profit', description: '', period: null, combinationMode: 'independent', blocks: [] }, null, 'test');
    expect(() => repo.createSavedPromotion({ ...input, campaignName: 'X', campaignDescription: '', campaignPeriod: null, status: 'ready' })).toThrow(expect.objectContaining({ code: 'READY_NOT_ALLOWED' }));
    expect(repo.listSavedPromotions()).toHaveLength(1);
  });

  it('updates, duplicates, archives, restores and deletes with stable identifiers', async () => {
    const { record } = await saveCombo();
    const other = draftOnly('Lain');
    const updated = repo.updateSavedPromotion(record.id, { campaignName: 'Combo Pagi 2' });
    expect(updated.id).toBe(record.id);
    expect(updated.createdAt).toBe(record.createdAt);
    const copy = repo.duplicateSavedPromotion(record.id, '(salinan)', localProductsRepository.readAll());
    expect(copy.id).not.toBe(record.id);
    expect(copy.campaignName).toBe('Combo Pagi 2 (salinan)');
    expect(copy.status).toBe('ready');
    expect(repo.getSavedPromotionById(record.id).campaignName).toBe('Combo Pagi 2');
    expect(repo.archiveSavedPromotion(record.id).status).toBe('archived');
    expect(repo.getSavedPromotionSummary()).toEqual({ total: 3, active: 2, draft: 1, ready: 1, archived: 1 });
    expect(repo.restoreSavedPromotion(record.id, localProductsRepository.readAll()).status).toBe('ready');
    localStorage.setItem('unrelated-key', 'keep');
    repo.deleteSavedPromotion(copy.id);
    expect(repo.listSavedPromotions().map((item) => item.id).sort()).toEqual([record.id, other.id].sort());
    expect(localStorage.getItem('unrelated-key')).toBe('keep');
    expect(localProductsRepository.readAll()).toHaveLength(2);
    expect(() => repo.deleteSavedPromotion(copy.id)).toThrow(SavedPromotionError);
  });

  it('searches, filters and sorts immutably', async () => {
    const { record } = await saveCombo();
    const draft = draftOnly('Alpha Draf');
    const items = repo.listSavedPromotions();
    const frozen = Object.freeze([...items]);
    const names = (id: string) => (id === 'P01' ? 'Combo Jimat' : id);
    expect(querySavedPromotions(frozen, { search: 'teh ais', status: 'all', promotionId: null, sort: 'updated_desc' }).map((item) => item.id)).toEqual([record.id]);
    expect(querySavedPromotions(frozen, { search: 'combo jimat', status: 'all', promotionId: null, sort: 'updated_desc' }, names).map((item) => item.id)).toEqual([record.id]);
    expect(querySavedPromotions(frozen, { search: '', status: 'draft', promotionId: null, sort: 'updated_desc' }).map((item) => item.id)).toEqual([draft.id]);
    expect(querySavedPromotions(frozen, { search: '', status: 'all', promotionId: 'P01', sort: 'updated_desc' })).toHaveLength(1);
    expect(querySavedPromotions(frozen, { search: '', status: 'all', promotionId: null, sort: 'name_asc' }).map((item) => item.campaignName)).toEqual(['Alpha Draf', 'Combo Pagi']);
    expect(querySavedPromotions(frozen, { search: '', status: 'all', promotionId: null, sort: 'name_desc' }).map((item) => item.campaignName)).toEqual(['Combo Pagi', 'Alpha Draf']);
    expect(frozen.map((item) => item.id)).toEqual(items.map((item) => item.id));
  });
});

describe('financial snapshot freshness', () => {
  it('detects changed costs, keeps the historical snapshot and recalculates without changing the offer price', async () => {
    const { record, nasi } = await saveCombo();
    expect(checkFreshness(record, localProductsRepository.readAll()).freshness).toBe('current');
    localProductsRepository.updateProduct(nasi.id, { costPriceSen: 300 });
    const report = checkFreshness(repo.getSavedPromotionById(record.id), localProductsRepository.readAll());
    expect(report.freshness).toBe('outdated');
    expect(report.changed).toEqual([expect.objectContaining({ name: 'Nasi Lemak', previousCostSen: 250, currentCostSen: 300 })]);
    expect(repo.getSavedPromotionById(record.id).financialSnapshot!.contributionSen).toBe(320);
    const outcome = await recalculateSavedPromotion(record.id);
    expect(outcome).toMatchObject({ previousContributionSen: 320, currentContributionSen: 270 });
    expect(outcome.record.financialSnapshot!.revenueSen).toBe(650);
    expect(outcome.record.promotionBlocks).toEqual(record.promotionBlocks);
    expect(checkFreshness(outcome.record, localProductsRepository.readAll()).freshness).toBe('current');
  });

  it('marks deleted and archived products for review without fabricating replacements', async () => {
    const { record, nasi, teh } = await saveCombo();
    localProductsRepository.archiveProduct(teh.id);
    localProductsRepository.deleteProduct(nasi.id);
    const report = checkFreshness(record, localProductsRepository.readAll());
    expect(report.freshness).toBe('needs_review');
    expect(report.missing).toEqual([{ id: nasi.id, name: 'Nasi Lemak' }]);
    expect(report.archived).toEqual([{ id: teh.id, name: 'Teh Ais' }]);
    expect(repo.duplicateSavedPromotion(record.id, '(copy)', localProductsRepository.readAll()).status).toBe('draft');
    repo.archiveSavedPromotion(record.id);
    expect(repo.restoreSavedPromotion(record.id, localProductsRepository.readAll()).status).toBe('draft');
    await expect(recalculateSavedPromotion(record.id)).rejects.toThrow();
  });
});

describe('storage safety', () => {
  it('reports corrupted storage without overwriting it', () => {
    localStorage.setItem(STORAGE_KEYS.savedPromotions, '{not json');
    expect(() => repo.listSavedPromotions()).toThrow(expect.objectContaining({ code: 'SAVED_DATA_INVALID' }));
    expect(() => draftOnly('X')).toThrow(SavedPromotionError);
    expect(localStorage.getItem(STORAGE_KEYS.savedPromotions)).toBe('{not json');
  });

  it('does not report success when the write fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    expect(() => draftOnly('X')).toThrow(expect.objectContaining({ code: 'SAVED_WRITE_FAILED' }));
    vi.restoreAllMocks();
    expect(repo.listSavedPromotions()).toEqual([]);
  });
});

describe('backup compatibility', () => {
  it('exports and restores saved promotions and keeps them when importing an older backup', async () => {
    const { record } = await saveCombo();
    const backup = createBackup();
    expect(backup.savedPromotions?.map((item) => item.id)).toEqual([record.id]);
    repo.deleteSavedPromotion(record.id);
    restoreBackup(parseBackup(JSON.stringify(backup)));
    expect(repo.getSavedPromotionById(record.id).campaignName).toBe('Combo Pagi');

    const { savedPromotions: _saved, posterPreferences: _poster, ...older } = backup;
    void _saved; void _poster;
    const parsed = parseBackup(JSON.stringify(older));
    expect(parsed.savedPromotions).toBeUndefined();
    restoreBackup(parsed);
    expect(repo.listSavedPromotions().map((item) => item.id)).toEqual([record.id]);
  });
});

describe('saved promotions UI', () => {
  it('shows real records on /app/saved with search and validated status query', async () => {
    await saveCombo();
    draftOnly('Alpha Draf');
    notifySavedPromotionsChanged();
    render(<MemoryRouter initialEntries={['/app/saved?status=draft']}><Routes><Route path="/app/saved" element={<SavedPromotionsPage />} /></Routes></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Promo Tersimpan.' })).toBeInTheDocument();
    expect(screen.getByText('Simpan dan urus semua promo bisnes boss.')).toBeInTheDocument();
    expect(screen.getAllByTestId('saved-card')).toHaveLength(1);
    expect(screen.getByText('Alpha Draf')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Semua' }));
    await waitFor(() => expect(screen.getAllByTestId('saved-card')).toHaveLength(2));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'teh ais' } });
    await waitFor(() => expect(screen.getAllByTestId('saved-card')).toHaveLength(1));
    const card = screen.getByTestId('saved-card');
    expect(within(card).getByText('Combo Pagi')).toBeInTheDocument();
    expect(within(card).getByText('RM 6.50')).toBeInTheDocument();
    expect(within(card).getByText('49.23%')).toBeInTheDocument();
  });

  it('dashboard counts non-archived saved promotions and links to /app/saved', async () => {
    const { record } = await saveCombo();
    draftOnly('Alpha Draf');
    repo.archiveSavedPromotion(record.id);
    render(<MemoryRouter initialEntries={['/app']}><Routes><Route path="/app" element={<MemberHomePage />} /></Routes></MemoryRouter>);
    expect(screen.getByTestId('saved-count')).toHaveTextContent('1');
    expect(screen.getAllByRole('link').some((link) => link.getAttribute('href') === '/app/saved')).toBe(true);
    repo.restoreSavedPromotion(record.id, localProductsRepository.readAll());
    await waitFor(() => expect(screen.getByTestId('saved-count')).toHaveTextContent('2'));
  });

  it('dashboard shows an error state instead of a fake zero when storage is corrupted', () => {
    localStorage.setItem(STORAGE_KEYS.savedPromotions, '{broken');
    notifySavedPromotionsChanged();
    render(<MemoryRouter initialEntries={['/app']}><Routes><Route path="/app" element={<MemberHomePage />} /></Routes></MemoryRouter>);
    expect(screen.queryByTestId('saved-count')).not.toBeInTheDocument();
    expect(screen.getAllByText(i18n.t('saved.errors.SAVED_DATA_INVALID', { ns: 'common' })).length).toBeGreaterThan(0);
  });
});
