import { Place, SearchQuery } from './place.entity.js';

export interface VectorSearchPort {
  savePlace(place: Place): Promise<void>;
  getPlaceById(id: string): Promise<Place | null>;
  searchByVector(embedding: number[], limit?: number): Promise<Place[]>;
  listAll(): Promise<Place[]>;
}

export class InMemoryVectorStoreAdapter implements VectorSearchPort {
  private places: Map<string, Place> = new Map();

  async savePlace(place: Place): Promise<void> {
    this.places.set(place.id, place);
  }

  async getPlaceById(id: string): Promise<Place | null> {
    return this.places.get(id) || null;
  }

  // Cosine similarity simulation for vector search
  async searchByVector(queryEmbedding: number[], limit = 5): Promise<Place[]> {
    const allPlaces = Array.from(this.places.values()).filter(p => p.isActive);
    
    const scored = allPlaces.map(place => {
      const score = this.cosineSimilarity(queryEmbedding, place.embedding);
      return { place, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(s => s.place);
  }

  async listAll(): Promise<Place[]> {
    return Array.from(this.places.values());
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length || vecA.length === 0) return 0;
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}
