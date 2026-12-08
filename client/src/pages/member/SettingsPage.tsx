import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import type { SalesGoalId } from '@jual-lah/shared';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useUiStore } from '@/stores/ui.store';
import { useProductSummary } from '@/features/products/hooks/useProducts';
import { createBackup, parseBackup, restoreBackup, missingBackupDraftProducts, backupPhotoReferenceCount, MAX_BACKUP_BYTES, type LocalBackup } from '@/services/backup.service';
import { PageHeader } from '@/components/navigation/headers';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TextField, FormSection } from '@/components/forms/fields';
import { BUSINESS_CATEGORIES, type BusinessCategoryId } from '@/constants/business-categories';
import { GOAL_IDS } from '@/features/promotions/constants.filters';
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import i18n from '@/config/i18n';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';

const LANGUAGES = ['ms', 'en', 'zh'] as const;

export default function SettingsPage(): JSX.Element {
  const { t } = useTranslation('common');
  const workspace = useWorkspaceStore((state) => state.workspace);
  const updateWorkspace = useWorkspaceStore((state) => state.update);
  const persistenceStatus = useWorkspaceStore((state) => state.persistenceStatus);
  const setLocale = useUiStore((state) => state.setLocale);
  const summary = useProductSummary();
  const inputRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState(workspace.displayName);
  const [businessName, setBusinessName] = useState(workspace.businessName);
  const [category, setCategory] = useState<BusinessCategoryId | null>(workspace.businessType);
  const [goal, setGoal] = useState<SalesGoalId | null>(workspace.primarySalesGoal);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<LocalBackup | null>(null);
  const dirty = useMemo(() => displayName !== workspace.displayName || businessName !== workspace.businessName || category !== workspace.businessType || goal !== workspace.primarySalesGoal, [displayName, businessName, category, goal, workspace]);

  const saveProfile = () => {
    if (saving) return;
    setSaving(true);
    try {
      const saved = updateWorkspace({ displayName: displayName.trim(), businessName: businessName.trim(), businessType: category, primarySalesGoal: goal });
      toast[saved ? 'success' : 'warning'](t(saved ? 'settings.saved' : 'localWorkspace.storageError'));
    } catch { toast.error(t('settings.saveFailed')); }
    finally { setSaving(false); }
  };

  const changeLanguage = (next: typeof LANGUAGES[number]) => {
    if (next === workspace.preferredLanguage) return;
    const saved = updateWorkspace({ preferredLanguage: next });
    setLocale(next);
    void i18n.changeLanguage(next);
    toast[saved ? 'success' : 'warning'](t(saved ? 'settings.languageSaved' : 'localWorkspace.storageError'));
  };

  const exportData = () => {
    try {
      const backup = createBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `jual-lah-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch { toast.error(t('localSettings.exportFailed')); }
  };

  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('BACKUP_TOO_LARGE');
      setPreview(parseBackup(await file.text()));
    } catch { toast.error(t('localSettings.invalidBackup')); }
    if (inputRef.current) inputRef.current.value = '';
  };

  const confirmImport = () => {
    if (!preview) return;
    try {
      restoreBackup(preview);
      setDisplayName(preview.workspace.displayName);
      setBusinessName(preview.workspace.businessName);
      setCategory(preview.workspace.businessType);
      setGoal(preview.workspace.primarySalesGoal);
      setPreview(null);
      void summary.refresh();
      toast.success(t('localSettings.imported'));
    } catch { toast.error(t('localSettings.importFailed')); }
  };

  return <div className="flex flex-col gap-6">
    <PageHeader eyebrow={t('settings.eyebrow')} title={t('settings.title')} description={t('localSettings.description')} />
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card variant="cream-light" padding="lg"><CardContent className="gap-5"><FormSection title={t('localWorkspace.profile')}>
        <div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-full bg-brand-primary"><Store aria-hidden /></span><span className="text-small-heading">{workspace.displayName}</span></div>
        <TextField label={t('settings.displayName')} value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} />
        <TextField label={t('settings.businessName')} value={businessName} onChange={(event) => setBusinessName(event.target.value)} maxLength={120} />
        <fieldset className="flex flex-col gap-2"><legend className="text-small-heading">{t('onboarding.categoryLabel')}</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {BUSINESS_CATEGORIES.map((item) => {
            const Icon = item.icon;
            const selected = category === item.id;
            return <button key={item.id} type="button" aria-pressed={selected} onClick={() => setCategory(selected ? null : item.id)} className={cn('flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-[var(--radius-card-sm)] border-2 p-2 text-caption font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', selected ? 'border-accent bg-brand-cream text-brand-black' : 'border-border bg-card text-foreground hover:bg-brand-cream')}><Icon className="size-5" aria-hidden />{t(`categories.${item.labelKey}`)}</button>;
          })}
        </div></fieldset>
        <div className="flex flex-col gap-2 text-small-text font-semibold"><span id="settings-goal-label">{t('localWorkspace.salesGoal')}</span><Select value={goal ?? 'optional'} onValueChange={(value) => setGoal(value === 'optional' ? null : value as SalesGoalId)}><SelectTrigger aria-labelledby="settings-goal-label"><SelectValue placeholder={t('localWorkspace.optional')} /></SelectTrigger><SelectContent side="bottom" sideOffset={8} collisionPadding={8}><SelectItem value="optional">{t('localWorkspace.optional')}</SelectItem>{GOAL_IDS.map((item) => <SelectItem key={item.id} value={item.id}>{t(`promotions.goals.${item.labelKey}`)}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex items-center gap-2"><Button variant="primary" onClick={saveProfile} loading={saving} disabled={!dirty}>{t('settings.save')}</Button>{dirty && <Button variant="ghost" onClick={() => { setDisplayName(workspace.displayName); setBusinessName(workspace.businessName); setCategory(workspace.businessType); setGoal(workspace.primarySalesGoal); }}>{t('settings.reset')}</Button>}</div>
      </FormSection></CardContent></Card>
      <Card variant="cream-light" padding="lg"><CardContent className="gap-5">
        <FormSection title={t('settings.preferencesSection')}><span className="text-small-heading">{t('common.language')}</span><div className="flex flex-wrap gap-2">{LANGUAGES.map((code) => <button key={code} type="button" aria-pressed={workspace.preferredLanguage === code} onClick={() => changeLanguage(code)} className={cn('min-h-11 rounded-[var(--radius-pill)] px-4 text-small-text font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', workspace.preferredLanguage === code ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-brand-cream')}>{t(`settings.language_${code}`)}</button>)}</div><p className="text-caption text-muted-foreground">{t('localSettings.languageHint')}</p></FormSection>
        <FormSection title={t('localSettings.storageTitle')}><p className="text-small-text text-muted-foreground">{t('localSettings.storageNotice')}</p><p className="text-small-text">{t('localSettings.productCount')}: {summary.status === 'ready' ? summary.summary?.totalSaved : t('products.summary.unavailable')}</p><p className="text-caption text-muted-foreground">{t('localSettings.workspaceId')}: {workspace.workspaceId}</p><p className="text-caption text-muted-foreground">{t('localSettings.persistence')}: {t(`localSettings.status.${persistenceStatus}`)}</p></FormSection>
        <FormSection title={t('localSettings.backupTitle')}><p className="text-small-text text-muted-foreground">{t('localSettings.backupNotice')}</p><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={exportData}>{t('localSettings.export')}</Button><Button variant="outline" onClick={() => inputRef.current?.click()}>{t('localSettings.import')}</Button></div><input ref={inputRef} type="file" accept="application/json,.json" className="sr-only" aria-label={t('localSettings.import')} onChange={(event) => void chooseFile(event.target.files?.[0])} /></FormSection>
        <FormSection title={t('localSettings.aboutTitle')}><nav className="flex flex-wrap gap-3 text-small-text font-semibold"><Link to="/about">{t('public.aboutTitle')}</Link><Link to="/privacy">{t('public.privacyTitle')}</Link><Link to="/terms">{t('public.termsTitle')}</Link><Link to="/">{t('member.nav.return')}</Link></nav></FormSection>
      </CardContent></Card>
    </div>
    <AlertDialog open={preview !== null} onOpenChange={(open) => { if (!open) setPreview(null); }}><AlertDialogContent><AlertDialogTitle>{t('localSettings.confirmImport')}</AlertDialogTitle><AlertDialogDescription>{t('localSettings.importWarning')}</AlertDialogDescription>{preview && <dl className="text-small-text"><div>{t('settings.businessName')}: {preview.workspace.businessName || '—'}</div><div>{t('localSettings.productCount')}: {preview.products.length}</div><div>{t('localSettings.savedCount')}: {preview.savedPromotions === undefined ? t('localSettings.notInBackup') : preview.savedPromotions.length}</div>{backupPhotoReferenceCount(preview) > 0 && <div role="status" className="text-feedback-warning">{t('localSettings.photosNotIncluded', { count: backupPhotoReferenceCount(preview) })}</div>}<div>{t('localSettings.exportDate')}: {new Date(preview.exportedAt).toLocaleDateString()}</div><div>{t('localSettings.schemaVersion')}: {preview.schemaVersion}</div>{missingBackupDraftProducts(preview).length > 0 && <div role="alert" className="text-feedback-error">{t('localSettings.missingDraftProducts', { count: missingBackupDraftProducts(preview).length })}</div>}</dl>}<div className="flex justify-end gap-2"><AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel><AlertDialogAction onClick={confirmImport}>{t('common.confirm')}</AlertDialogAction></div></AlertDialogContent></AlertDialog>
  </div>;
}
