
import { 
  ShadowPrice, 
  ImpactFlow, 
  NodeData, 
  LinkData, 
  SimulationResult, 
  SimulationParams 
} from '../types';

/**
 * Standard Normal variate using Box-Muller transform
 */
export const boxMuller = (mean: number, std: number): number => {
  const u = 1 - Math.random();
  const v = 1 - Math.random();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return z * std + mean;
};

export class PolicyEngine {
  private nodes: Map<string, NodeData> = new Map();
  private links: LinkData[] = [];

  addNode(node: NodeData) {
    this.nodes.set(node.id, node);
  }

  addLink(link: LinkData) {
    this.links.push(link);
  }

  private getNextState(currentId: string): string {
    const candidates = this.links.filter(l => l.source === currentId);
    if (candidates.length === 0) return currentId;

    const probs = candidates.map(c => c.probabilityFunction());
    const totalProb = probs.reduce((a, b) => a + b, 0);
    
    // Normalize if necessary, or assume it's valid
    const r = Math.random() * totalProb;
    let acc = 0;
    for (let i = 0; i < candidates.length; i++) {
      acc += probs[i];
      if (r <= acc) return candidates[i].target;
    }
    return candidates[0].target;
  }

  runSimulation(startNodeId: string, params: SimulationParams): SimulationResult[] {
    const results: SimulationResult[] = [];
    const { years, iterations, discountRate } = params;

    for (let i = 0; i < iterations; i++) {
      let currentId = startNodeId;
      let totalNPV = 0;
      const breakdown: Record<string, number> = {};

      for (let t = 0; t < years; t++) {
        const node = this.nodes.get(currentId);
        if (!node) break;

        const discountFactor = Math.pow(1 + discountRate, -t);
        let stepTotal = 0;

        node.impacts.forEach(impact => {
          const qty = impact.quantityFunction();
          const price = impact.shadowPrice.priceFunction();
          let value = qty * price;
          if (impact.shadowPrice.impactType === 'cost') value = -Math.abs(value);

          const discountedValue = value * discountFactor;
          stepTotal += value;
          
          breakdown[impact.shadowPrice.name] = (breakdown[impact.shadowPrice.name] || 0) + discountedValue;
        });

        totalNPV += stepTotal * discountFactor;
        currentId = this.getNextState(currentId);
      }

      results.push({
        totalNPV,
        finalState: currentId,
        breakdown
      });
    }

    return results;
  }
}
