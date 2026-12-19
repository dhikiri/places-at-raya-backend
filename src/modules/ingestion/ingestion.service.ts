import { VectorSearchPort } from '../ai-search/vector-search.port.js';
import { Place } from '../ai-search/place.entity.js';
import { ValidationError } from '../../shared/errors.js';
import { v4 as uuidv4 } from 'uuid';

export interface SupplierFeedItem {
  externalId: string;
  name: string;
  description: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  category: string;
  amenities: string[];
  curatedScore?: number;
}

export class IngestionService {
  constructor(private vectorStore: VectorSearchPort) {}

  public async ingestBatch(items: SupplierFeedItem[]): Promise<{ ingestedCount: number; errors: { externalId: string; error: string }[] }> {
    if (!Array.isArray(items)) {
      throw new ValidationError('Supplier feed items must be an array');
    }

    let ingestedCount = 0;
    const errors: { externalId: string; error: string }[] = [];

    for (const item of items) {
      try {
        this.validateItem(item);
        
        // Check for deduplication by name & city
        const existingPlaces = await this.vectorStore.listAll();
        const duplicate = existingPlaces.find(
          p => p.name.toLowerCase() === item.name.toLowerCase() && p.city.toLowerCase() === item.city.toLowerCase()
        );

        const placeId = duplicate ? duplicate.id : uuidv4();
        const embedding = this.generateEmbedding(item.description + ' ' + item.amenities.join(' '));

        const place: Place = {
          id: placeId,
          name: item.name.trim(),
          description: item.description.trim(),
          city: item.city.trim(),
          country: item.country.trim(),
          coordinates: {
            latitude: item.latitude,
            longitude: item.longitude,
          },
          category: item.category.trim(),
          amenities: item.amenities || [],
          curatedScore: item.curatedScore ?? 85,
          embedding,
          isActive: true,
          createdAt: duplicate ? duplicate.createdAt : new Date(),
          updatedAt: new Date(),
        };

        await this.vectorStore.savePlace(place);
        ingestedCount++;
      } catch (err: any) {
        errors.push({
          externalId: item.externalId || 'unknown',
          error: err.message || 'Unknown ingestion error',
        });
      }
    }

    return { ingestedCount, errors };
  }

  private validateItem(item: SupplierFeedItem): void {
    if (!item.name || !item.city || !item.country || typeof item.latitude !== 'number' || typeof item.longitude !== 'number') {
      throw new ValidationError(`Invalid feed item schema for externalId: ${item.externalId}`);
    }
  }

  private generateEmbedding(text: string): number[] {
    const vec = new Array(1536).fill(0);
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash << 5) - hash + text.charCodeAt(i);
      hash |= 0;
    }
    for (let i = 0; i < 1536; i++) {
      vec[i] = Math.cos(hash + i) * 0.5 + 0.5;
    }
    return vec;
  }
}
