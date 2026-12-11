import { MAX_PHOTOS_IA } from '../../ia/devis-ia/devis-ia.prompt';
import { MAX_PHOTOS_ENVOI } from '../../execution/photos-avancement/photos-rules';
import { MAX_PREUVES_RESERVE } from '../../pilotage/garanties/garanties.service';
import { MAX_PHOTOS_ORDRE } from '../../pilotage/maintenance/maintenance.service';
import {
  MAX_PHOTOS_CLIENT,
  MAX_PHOTOS_PAR_INTERVENTION,
  MAX_PHOTOS_PAR_TICKET,
} from '../../pilotage/sav/sav.service';
import { MAX_FICHIERS_PAR_ENVOI, MAX_PHOTOS_PER_RAPPORT } from './upload.config';

describe('Limites des envois de fichiers', () => {
  it('multer accepte au moins le maximum annoncé par chaque route', () => {
    for (const max of [
      MAX_PHOTOS_PER_RAPPORT,
      MAX_PHOTOS_ENVOI,
      MAX_PHOTOS_IA,
      MAX_PHOTOS_CLIENT,
      MAX_PHOTOS_PAR_TICKET,
      MAX_PHOTOS_PAR_INTERVENTION,
      MAX_PHOTOS_ORDRE,
      MAX_PREUVES_RESERVE,
      5, // documents of a warranty
      10, // photos of an installer's step / report
    ])
      expect(max).toBeLessThanOrEqual(MAX_FICHIERS_PAR_ENVOI);
  });
});
