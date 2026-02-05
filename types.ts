
export interface ShadowPrice {
  name: string;
  unit: string;
  priceFunction: () => number;
  impactType: 'benefit' | 'cost';
}

export interface ImpactFlow {
  shadowPrice: ShadowPrice;
  quantityFunction: () => number;
}

export interface NodeData {
  id: string;
  name: string;
  impacts: ImpactFlow[];
  color: string;
  isChild?: boolean;
  x?: number;
  y?: number;
  z?: number;
}

export interface LinkData {
  source: string;
  target: string;
  probabilityFunction: () => number;
}

export interface SimulationResult {
  totalNPV: number;
  finalState: string;
  breakdown: Record<string, number>;
}

export interface SimulationParams {
  years: number;
  iterations: number;
  discountRate: number;
}
