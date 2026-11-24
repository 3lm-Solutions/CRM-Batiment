import { Inject, Injectable, Logger } from '@nestjs/common';
import { type AuthUser, BusinessException } from '../../../common';
import { detectFileType } from '../../core/storage/file-type';
import type { UploadedBinary } from '../../core/storage/upload.config';
import { CommandesService } from '../../finance/commandes-fournisseur/commandes.service';
import { LLM_VISION_CLIENT, type LlmClient } from '../assistant/llm/llm.client';
import {
  BL_SCHEMA,
  type BonLivraisonLu,
  buildBlMessages,
  buildFactureMessages,
  FACTURE_SCHEMA,
  type FactureLue,
  parseBonLivraison,
  parseFacture,
} from './ocr-rules';

const PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const OCR_TIMEOUT_MS = 60_000;

/**
 * 24/11 (mobile partie 3) — the phone photographs a supplier invoice or a delivery note, the
 * vision model reads it. Nothing is stored: the photo stays in memory, the values go back to the
 * phone to be corrected, then sent to POST /depenses or POST /commandes-fournisseur/:id/receptions.
 */
@Injectable()
export class OcrService {
  private readonly logger = new Logger(OcrService.name);

  constructor(
    @Inject(LLM_VISION_CLIENT) private readonly vision: LlmClient | null,
    private readonly commandes: CommandesService,
  ) {}

  async lireFacture(photo: UploadedBinary | undefined): Promise<FactureLue & { modeIA: true }> {
    const image = this.image(photo);
    const vision = this.visionOuErreur();
    try {
      const raw = await vision.completeJson(buildFactureMessages(image), FACTURE_SCHEMA, {
        maxTokens: 800,
        timeoutMs: OCR_TIMEOUT_MS,
      });
      return { modeIA: true, ...parseFacture(raw) };
    } catch (error) {
      this.logger.warn(`OCR facture : ${error instanceof Error ? error.message : String(error)}`);
      throw new BusinessException(
        'IA_OCR_INDISPONIBLE',
        'La facture n’a pas pu être lue. Reprenez la photo ou saisissez les valeurs à la main.',
      );
    }
  }

  /** The order is read with the user's own scope (chef: his job sites; installer: his missions). */
  async lireBonLivraison(
    user: AuthUser,
    commandeId: number,
    photo: UploadedBinary | undefined,
  ): Promise<BonLivraisonLu & { modeIA: true }> {
    const image = this.image(photo);
    const vision = this.visionOuErreur();
    const commande = await this.commandes.findOne(user, commandeId);
    const lignes = commande.lignes.map((l) => ({
      id: l.id,
      nom: l.materiauNom,
      unite: l.unite,
      quantite: l.quantite.toNumber(),
    }));
    try {
      const raw = await vision.completeJson(buildBlMessages(image, lignes), BL_SCHEMA, {
        maxTokens: 1500,
        timeoutMs: OCR_TIMEOUT_MS,
      });
      return { modeIA: true, ...parseBonLivraison(raw, lignes) };
    } catch (error) {
      this.logger.warn(
        `OCR bon de livraison : ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new BusinessException(
        'IA_OCR_INDISPONIBLE',
        'Le bon de livraison n’a pas pu être lu. Reprenez la photo ou saisissez les quantités à la main.',
      );
    }
  }

  private image(photo: UploadedBinary | undefined): string {
    if (!photo) throw new BusinessException('PHOTO_MANQUANTE', 'Ajoutez la photo du document.');
    const type = detectFileType(photo.buffer);
    if (!type || !PHOTO_MIMES.includes(type.mime)) {
      throw new BusinessException(
        'FICHIER_TYPE_REFUSE',
        'Seules les photos sont acceptées (JPEG, PNG, WebP).',
      );
    }
    return `data:${type.mime};base64,${photo.buffer.toString('base64')}`;
  }

  private visionOuErreur(): LlmClient {
    if (!this.vision) {
      throw new BusinessException(
        'IA_NON_CONFIGUREE',
        'La lecture automatique demande un modèle IA qui lit les images (OPENAI_VISION_MODEL non configuré). Saisissez les valeurs à la main.',
      );
    }
    return this.vision;
  }
}
