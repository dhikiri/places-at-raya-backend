export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

export interface Place {
  id: string;
  name: string;
  description: string;
  city: string;
  country: string;
  coordinates: GeoCoordinates;
  category: string;
  amenities: string[];
  curatedScore: number; // 0 to 100
  embedding: number[]; // high-dimensional vector for pgvector similarity
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SearchQuery {
  query: string;
  city?: string;
  maxPrice?: number;
  tags?: string[];
  limit?: number;
}
