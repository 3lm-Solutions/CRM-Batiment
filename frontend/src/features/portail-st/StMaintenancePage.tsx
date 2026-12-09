import { useState } from 'react';
import { Card, ErrorState, Loading, PageHeader, Select } from '@/components/ui';
import { ORDRE_STATUTS, useOrdres } from '../maintenance/api';
import { OrdresTable } from '../maintenance/MaintenancePage';

/** CDC SAV 15 / 14: the maintenance orders entrusted to the subcontractor (start, close with checklist, photos, anomaly). */
export function StMaintenancePage() {
  const [statut, setStatut] = useState('');
  const [retard, setRetard] = useState(false);
  const q = useOrdres({ statut, retard });
  return (
    <div>
      <PageHeader title="Mes maintenances" description="Visites d’entretien qui vous sont confiées" />
      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="w-56"><Select placeholder="Ouverts et récents" options={Object.entries(ORDRE_STATUTS).filter(([v]) => v !== 'A_VALIDER').map(([value, [label]]) => ({ value, label }))} value={statut} onChange={(e) => setStatut(e.target.value)} /></div>
          <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={retard} onChange={(e) => setRetard(e.target.checked)} /> En retard seulement</label>
        </div>
        {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {q.isLoading && <Loading />}
        {q.data && <OrdresTable ordres={q.data} portail />}
      </Card>
    </div>
  );
}
