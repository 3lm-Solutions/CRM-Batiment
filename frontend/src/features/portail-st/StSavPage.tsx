import { Card, PageHeader } from '@/components/ui';
import { SavMiniList } from '../sav/SavMiniList';

/** The subcontractor's after-sales tickets: claims about the products he made. */
export function StSavPage() {
  return (
    <>
      <PageHeader title="SAV" description="Réclamations des clients sur vos produits : prenez-les en charge, planifiez la visite et résolvez-les." />
      <Card>
        <SavMiniList base="/portail/sav" />
      </Card>
    </>
  );
}
