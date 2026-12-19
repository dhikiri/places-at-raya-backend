import { VectorSearchPort } from './vector-search.port.js';
import { Place } from './place.entity.js';

export interface ConversationalSearchResponse {
  intent: {
    category?: string;
    location?: string;
    vibe?: string;
  };
  ragResponse: string;
  recommendations: Place[];
}

export class AiSearchService {
  constructor(private vectorStore: VectorSearchPort) {}

  public async conversationalSearch(queryText: string): Promise<ConversationalSearchResponse> {
    // 1. Intent classification simulation
    const lower = queryText.toLowerCase();
    const intent: { category?: string; location?: string; vibe?: string } = {};

    if (lower.includes('tokyo') || lower.includes('japan')) intent.location = 'Tokyo';
    if (lower.includes('paris') || lower.includes('france')) intent.location = 'Paris';
    if (lower.includes('hotel') || lower.includes('stay')) intent.category = 'Hotel';
    if (lower.includes('restaurant') || lower.includes('dining') || lower.includes('food')) intent.category = 'Dining';
    if (lower.includes('luxury') || lower.includes('boutique')) intent.vibe = 'Luxury';

    // 2. Generate simulated query embedding (e.g. 1536 dimensional vector matching OpenAI embedding size)
    const queryEmbedding = this.generateSimulatedEmbedding(queryText);

    // 3. Retrieve matching places via vector search
    let places = await this.vectorStore.searchByVector(queryEmbedding, 5);

    // Filter by intent location/category if matched
    if (intent.location) {
      places = places.filter(p => p.city.toLowerCase() === intent.location?.toLowerCase() || p.country.toLowerCase() === intent.location?.toLowerCase());
    }
    if (intent.category) {
      places = places.filter(p => p.category.toLowerCase() === intent.category?.toLowerCase());
    }

    // If filtered list is empty, fallback to top vector results
    if (places.length === 0) {
      places = await this.vectorStore.searchByVector(queryEmbedding, 3);
    }

    // 4. Construct RAG response summary
    const placeNames = places.map(p => `${p.name} (${p.city})`).join(', ');
    const ragResponse = places.length > 0
      ? `Based on your request for "${queryText}", I've curated top recommendations including ${placeNames}. These spots match your desired experiential profile with exceptional ratings.`
      : `I couldn't find exact matches for "${queryText}", but explore our top-tier global collection across Tokyo, Paris, and New York.`;

    return {
      intent,
      ragResponse,
      recommendations: places
    };
  }

  private generateSimulatedEmbedding(text: string): number[] {
    // Deterministic mock embedding generator for testing
    const vec = new Array(1536).fill(0);
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash << 5) - hash + text.charCodeAt(i);
      hash |= 0;
    }
    for (let i = 0; i < 1536; i++) {
      vec[i] = Math.sin(hash + i) * 0.5 + 0.5;
    }
    return vec;
  }
}
