
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { PolicyEngine, boxMuller } from './services/PolicyEngine';
import Network3D from './components/Network3D';
import Analytics from './components/Analytics';
import { NodeData, LinkData, SimulationResult, SimulationParams } from './types';

type ScenarioKey = 'ev-smartgrid' | 'carbon-tax' | 'green-transit';

const App: React.FC = () => {
  const [params, setParams] = useState<SimulationParams>({
    years: 15,
    iterations: 1500,
    discountRate: 0.04
  });

  const [scenario, setScenario] = useState<ScenarioKey>('ev-smartgrid');
  const [results, setResults] = useState<SimulationResult[]>([]);
  const [hoveredNode, setHoveredNode] = useState<NodeData | null>(null);
  const [activeTab, setActiveTab] = useState<'network' | 'analytics'>('network');

  // Helper to generate fractal children for a node
  const createFractalChildren = (parentId: string, parentColor: string, subNames: string[]): { nodes: NodeData[], links: LinkData[] } => {
    const nodes: NodeData[] = subNames.map((name, i) => ({
      id: `${parentId}_child_${i}`,
      name,
      color: parentColor,
      isChild: true,
      impacts: [] 
    }));
    const links: LinkData[] = nodes.map(child => ({
      source: child.id,
      target: parentId,
      probabilityFunction: () => 1.0 
    }));
    return { nodes, links };
  };

  // --- Scenarios Definition ---
  const scenarioData = useMemo(() => {
    const spCash = { name: "Budget", unit: "USD", priceFunction: () => 1.0, impactType: 'benefit' as const };
    const spCarbon = { name: "CO2", unit: "T", priceFunction: () => boxMuller(150, 20), impactType: 'benefit' as const };
    const spJobs = { name: "Jobs", unit: "JY", priceFunction: () => 80000, impactType: 'benefit' as const };
    
    if (scenario === 'ev-smartgrid') {
      const primaryNodes: NodeData[] = [
        { id: '1', name: 'Planning', color: '#6366f1', impacts: [{ shadowPrice: spCash, quantityFunction: () => -200000 }] },
        { id: '2', name: 'Pilot Rollout', color: '#fbbf24', impacts: [{ shadowPrice: spCash, quantityFunction: () => -1e6 }, { shadowPrice: spJobs, quantityFunction: () => 50 }] },
        { id: '3', name: 'Grid Strain', color: '#ef4444', impacts: [{ shadowPrice: spCash, quantityFunction: () => -3e6 }] },
        { id: '4', name: 'Modernization', color: '#0ea5e9', impacts: [{ shadowPrice: spJobs, quantityFunction: () => 500 }, { shadowPrice: spCarbon, quantityFunction: () => 1000 }] },
        { id: '5', name: 'Network Stability', color: '#10b981', impacts: [{ shadowPrice: spCash, quantityFunction: () => 2e6 }] },
        { id: '6', name: 'Stagnation', color: '#64748b', impacts: [{ shadowPrice: spCash, quantityFunction: () => -500000 }] }
      ];
      
      const fractalNodes: NodeData[] = [];
      const fractalLinks: LinkData[] = [];
      
      const childrenDef = {
        '1': ['Market Research', 'Site Selection'],
        '2': ['Charging Stations', 'Fleet Demo'],
        '4': ['Smart Meters', 'V2G Tech', 'Batteries'],
        '5': ['Grid Resiliency', 'Demand Response']
      };

      Object.entries(childrenDef).forEach(([id, subs]) => {
        const parent = primaryNodes.find(n => n.id === id);
        if (parent) {
          const { nodes, links } = createFractalChildren(id, parent.color, subs);
          fractalNodes.push(...nodes);
          fractalLinks.push(...links);
        }
      });

      const primaryLinks: LinkData[] = [
        { source: '1', target: '2', probabilityFunction: () => 0.8 },
        { source: '1', target: '6', probabilityFunction: () => 0.2 },
        { source: '2', target: '3', probabilityFunction: () => 0.4 },
        { source: '2', target: '4', probabilityFunction: () => 0.6 },
        { source: '3', target: '4', probabilityFunction: () => 0.8 },
        { source: '3', target: '6', probabilityFunction: () => 0.2 },
        { source: '4', target: '5', probabilityFunction: () => 0.9 },
        { source: '5', target: '5', probabilityFunction: () => 1.0 },
        { source: '6', target: '6', probabilityFunction: () => 1.0 }
      ];

      return { nodes: [...primaryNodes, ...fractalNodes], links: [...primaryLinks, ...fractalLinks] };
    }

    if (scenario === 'carbon-tax') {
       const primaryNodes: NodeData[] = [
        { id: 'c1', name: 'Legislation', color: '#a855f7', impacts: [{ shadowPrice: spCash, quantityFunction: () => -1e6 }] },
        { id: 'c2', name: 'Enforcement', color: '#ec4899', impacts: [{ shadowPrice: spCash, quantityFunction: () => 1e7 }] },
        { id: 'c3', name: 'Industry Shift', color: '#10b981', impacts: [{ shadowPrice: spCarbon, quantityFunction: () => 5000 }, { shadowPrice: spJobs, quantityFunction: () => -200 }] },
        { id: 'c4', name: 'Green Growth', color: '#22c55e', impacts: [{ shadowPrice: spJobs, quantityFunction: () => 1000 }] },
        { id: 'c5', name: 'Lobbying Failure', color: '#64748b', impacts: [{ shadowPrice: spCash, quantityFunction: () => -5e6 }] }
      ];

      const { nodes: fN, links: fL } = createFractalChildren('c3', '#10b981', ['Wind R&D', 'Solar Subsidy', 'Hydrogen Hub']);

      const primaryLinks: LinkData[] = [
        { source: 'c1', target: 'c2', probabilityFunction: () => 0.6 },
        { source: 'c1', target: 'c5', probabilityFunction: () => 0.4 },
        { source: 'c2', target: 'c3', probabilityFunction: () => 0.7 },
        { source: 'c3', target: 'c4', probabilityFunction: () => 0.8 },
        { source: 'c4', target: 'c4', probabilityFunction: () => 1.0 },
        { source: 'c5', target: 'c5', probabilityFunction: () => 1.0 }
      ];

      return { nodes: [...primaryNodes, ...fN], links: [...primaryLinks, ...fL] };
    }

    // Green Transit
    const primaryNodes: NodeData[] = [
        { id: 't1', name: 'Urban Design', color: '#f43f5e', impacts: [{ shadowPrice: spCash, quantityFunction: () => -2e6 }] },
        { id: 't2', name: 'Subway Expansion', color: '#0ea5e9', impacts: [{ shadowPrice: spJobs, quantityFunction: () => 2000 }] },
        { id: 't3', name: 'Congestion Pricing', color: '#f97316', impacts: [{ shadowPrice: spCash, quantityFunction: () => 5e6 }, { shadowPrice: spCarbon, quantityFunction: () => 2000 }] },
        { id: 't4', name: 'Public Backlash', color: '#64748b', impacts: [{ shadowPrice: spCash, quantityFunction: () => -4e6 }] }
    ];
    const { nodes: fN, links: fL } = createFractalChildren('t2', '#0ea5e9', ['New Tracks', 'Signaling', 'Rolling Stock']);

    const primaryLinks: LinkData[] = [
      { source: 't1', target: 't2', probabilityFunction: () => 0.5 },
      { source: 't1', target: 't3', probabilityFunction: () => 0.5 },
      { source: 't2', target: 't3', probabilityFunction: () => 0.8 },
      { source: 't3', target: 't4', probabilityFunction: () => 0.2 },
      { source: 't3', target: 't3', probabilityFunction: () => 0.8 }
    ];
    return { nodes: [...primaryNodes, ...fN], links: [...primaryLinks, ...fL] };

  }, [scenario]);

  const runSim = useCallback(() => {
    const engine = new PolicyEngine();
    scenarioData.nodes.forEach(n => engine.addNode(n));
    scenarioData.links.forEach(l => engine.addLink(l));
    const startNode = scenario === 'ev-smartgrid' ? '1' : scenario === 'carbon-tax' ? 'c1' : 't1';
    const output = engine.runSimulation(startNode, params);
    setResults(output);
  }, [scenarioData, params, scenario]);

  useEffect(() => {
    runSim();
  }, [runSim]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-gray-950 font-sans text-white">
      
      {/* --- Sidebar Controls --- */}
      <aside className="w-80 border-r border-gray-800 bg-gray-900/50 flex flex-col overflow-y-auto z-50">
        <div className="p-8">
          <h1 className="text-2xl font-black bg-gradient-to-br from-white to-gray-500 bg-clip-text text-transparent italic tracking-tight">
            POLISYS_3D
          </h1>
          <p className="text-[9px] text-indigo-400 mt-1 uppercase tracking-[0.3em] font-bold">Policy Architecture v4.0</p>
        </div>

        <div className="px-8 space-y-8 flex-1">
          
          <div>
            <label className="text-[10px] font-black text-white uppercase tracking-widest block mb-4">Network Scenario</label>
            <div className="flex flex-col gap-2">
              {[
                { key: 'ev-smartgrid', label: 'EV Smart Grid' },
                { key: 'carbon-tax', label: 'Carbon Tax Loop' },
                { key: 'green-transit', label: 'Urban Transit' }
              ].map(opt => (
                <button 
                  key={opt.key}
                  onClick={() => setScenario(opt.key as ScenarioKey)}
                  className={`px-4 py-3 rounded-xl text-left text-xs font-bold transition-all border ${scenario === opt.key ? 'bg-indigo-600 border-indigo-400 shadow-[0_0_20px_rgba(79,70,229,0.3)]' : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-400'}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black text-white uppercase tracking-widest block mb-4">Simulation Tuning</label>
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex justify-between text-[10px] font-bold uppercase text-gray-400">
                  <span>Horizon</span>
                  <span className="text-white font-mono">{params.years}Y</span>
                </div>
                <input 
                  type="range" min="1" max="40" step="1" 
                  value={params.years} 
                  onChange={(e) => setParams(prev => ({...prev, years: parseInt(e.target.value)}))}
                  className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>

              <div className="space-y-3">
                <div className="flex justify-between text-[10px] font-bold uppercase text-gray-400">
                  <span>MCMC Sample</span>
                  <span className="text-white font-mono">{params.iterations}</span>
                </div>
                <input 
                  type="range" min="500" max="5000" step="500" 
                  value={params.iterations} 
                  onChange={(e) => setParams(prev => ({...prev, iterations: parseInt(e.target.value)}))}
                  className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>
            </div>
          </div>

          <button 
            onClick={runSim}
            className="w-full py-4 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-[1.02] active:scale-95 shadow-xl shadow-white/10"
          >
            Execute Model
          </button>

          {hoveredNode && (
            <div className="p-5 bg-white/5 rounded-2xl border border-white/20 animate-in fade-in slide-in-from-bottom-2">
              <h3 className="text-white font-black text-sm mb-1">{hoveredNode.name}</h3>
              <p className="text-[9px] text-gray-500 uppercase tracking-widest mb-3 font-bold">{hoveredNode.isChild ? 'Fractal Sub-Node' : 'Primary Policy State'}</p>
              
              {!hoveredNode.isChild && (hoveredNode.impacts?.length || 0) > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  {hoveredNode.impacts?.map((imp, idx) => (
                    <div key={idx} className="flex justify-between text-[10px] font-bold">
                      <span className="text-gray-400">{imp.shadowPrice.name}</span>
                      <span className={imp.shadowPrice.impactType === 'benefit' ? 'text-emerald-400' : 'text-rose-400'}>
                        {imp.shadowPrice.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-8 mt-auto border-t border-white/5">
          <p className="text-[9px] text-gray-600 leading-relaxed uppercase tracking-tighter">
            System Engine v4.0 utilizes 3D force-directed manifolds to map non-linear policy transitions.
          </p>
        </div>
      </aside>

      {/* --- Main View --- */}
      <main className="flex-1 relative bg-black">
        
        {/* Navigation Switcher */}
        <div className="absolute top-10 left-1/2 -translate-x-1/2 z-50 flex bg-gray-900/80 backdrop-blur-xl p-1.5 rounded-2xl border border-white/10 shadow-2xl">
          <button 
            onClick={() => setActiveTab('network')}
            className={`px-8 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'network' ? 'bg-white text-black shadow-lg shadow-white/20' : 'text-gray-400 hover:text-white'}`}
          >
            Neural Network
          </button>
          <button 
            onClick={() => setActiveTab('analytics')}
            className={`px-8 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'analytics' ? 'bg-white text-black shadow-lg shadow-white/20' : 'text-gray-400 hover:text-white'}`}
          >
            Statistical Yield
          </button>
        </div>

        {/* --- Layers --- */}
        <div className={`w-full h-full transition-all duration-700 ${activeTab === 'network' ? 'opacity-100 scale-100' : 'opacity-0 scale-110 pointer-events-none'}`}>
          <Network3D 
            nodes={scenarioData.nodes} 
            links={scenarioData.links} 
            onNodeHover={setHoveredNode} 
          />
        </div>

        <div className={`absolute inset-0 p-16 pt-32 transition-all duration-700 ${activeTab === 'analytics' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-20 pointer-events-none'}`}>
          <div className="max-w-5xl mx-auto h-full">
            <Analytics results={results} />
          </div>
        </div>

        {/* Status Indicators */}
        <div className="absolute bottom-10 right-10 flex flex-col gap-2 items-end">
          <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-full border border-white/10">
            <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest">Engine Online</span>
          </div>
          <p className="text-[10px] text-gray-600 font-mono">X: {hoveredNode?.x?.toFixed(1) || '0.0'} Y: {hoveredNode?.y?.toFixed(1) || '0.0'} Z: {hoveredNode?.z?.toFixed(1) || '0.0'}</p>
        </div>
      </main>
    </div>
  );
};

export default App;
