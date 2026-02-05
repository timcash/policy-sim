
import React, { useEffect, useRef } from 'react';
import { select, mean, scaleLinear, bin, axisBottom, axisLeft, min, max } from 'd3';
import { SimulationResult } from '../types';

interface AnalyticsProps {
  results: SimulationResult[];
}

const Analytics: React.FC<AnalyticsProps> = ({ results = [] }) => {
  const chartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const safeResults = results || [];
    if (!chartRef.current || safeResults.length === 0) return;

    const svg = select(chartRef.current);
    svg.selectAll('*').remove();

    const width = 600;
    const height = 300;
    const margin = { top: 20, right: 30, bottom: 40, left: 50 };

    const data = safeResults.map(d => (d?.totalNPV || 0) / 1e6); // In Millions
    const avg = mean(data) || 0;

    const x = scaleLinear()
      .domain([min(data) || 0, max(data) || 100])
      .nice()
      .range([margin.left, width - margin.right]);

    const histogram = bin()
      .domain(x.domain() as [number, number])
      .thresholds(x.ticks(40));
    
    const bins = histogram(data);

    const y = scaleLinear()
      .domain([0, max(bins, d => d?.length || 0) || 0])
      .nice()
      .range([height - margin.bottom, margin.top]);

    // Draw bars
    svg.append('g')
      .selectAll('rect')
      .data(bins)
      .join('rect')
      .attr('x', d => x(d.x0!) + 1)
      .attr('width', d => Math.max(0, x(d.x1!) - x(d.x0!) - 1))
      .attr('y', d => y(d.length))
      .attr('height', d => y(0) - y(d.length))
      .attr('fill', '#6366f1')
      .attr('opacity', 0.8);

    // Mean line
    svg.append('line')
      .attr('x1', x(avg))
      .attr('x2', x(avg))
      .attr('y1', margin.top)
      .attr('y2', height - margin.bottom)
      .attr('stroke', '#ffffff') 
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '4,4');

    // Zero line (Break-even)
    svg.append('line')
      .attr('x1', x(0))
      .attr('x2', x(0))
      .attr('y1', margin.top)
      .attr('y2', height - margin.bottom)
      .attr('stroke', '#ef4444')
      .attr('stroke-width', 1.5);

    // Axes
    const xAxis = axisBottom(x).tickSizeOuter(0);
    const yAxis = axisLeft(y).ticks(5).tickSizeOuter(0);

    svg.append('g')
      .attr('transform', `translate(0,${height - margin.bottom})`)
      .call(xAxis)
      .attr('color', '#ffffff') 
      .call(g => g.append('text')
        .attr('x', width - margin.right)
        .attr('y', 35)
        .attr('fill', '#ffffff')
        .attr('text-anchor', 'end')
        .attr('font-size', '10px')
        .text('NPV (Millions USD)'));

    svg.append('g')
      .attr('transform', `translate(${margin.left},0)`)
      .call(yAxis)
      .attr('color', '#ffffff') 
      .call(g => g.append('text')
        .attr('x', -margin.left)
        .attr('y', 15)
        .attr('fill', '#ffffff')
        .attr('text-anchor', 'start')
        .attr('font-size', '10px')
        .text('Frequency'));

  }, [results]);

  const safeResults = results || [];
  const meanNPV = mean(safeResults, d => d.totalNPV) || 0;
  const breakEvenProb = (safeResults.filter(d => d.totalNPV >= 0).length / Math.max(1, safeResults.length)) * 100;

  return (
    <div className="flex flex-col gap-6 p-6 bg-gray-900/80 backdrop-blur rounded-2xl border border-gray-800 shadow-2xl overflow-hidden h-full text-white">
      <div className="grid grid-cols-2 gap-6">
        <div className="p-5 bg-white/5 rounded-xl border border-white/10">
          <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400 font-bold mb-1">Expected Return</p>
          <p className={`text-3xl font-black ${meanNPV >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            ${(meanNPV / 1e6).toFixed(2)}M
          </p>
        </div>
        <div className="p-5 bg-white/5 rounded-xl border border-white/10">
          <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400 font-bold mb-1">Probability of Success</p>
          <p className="text-3xl font-black text-indigo-400">{breakEvenProb.toFixed(1)}%</p>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 px-1">Statistical NPV Distribution</h3>
        <div className="flex-1 bg-black/40 rounded-xl p-4 border border-white/5 flex items-center justify-center">
          <svg 
            ref={chartRef} 
            viewBox="0 0 600 300" 
            className="w-full h-full"
            preserveAspectRatio="xMidYMid meet"
          />
        </div>
      </div>

      <div className="text-[10px] text-gray-500 font-mono italic mt-auto flex justify-between">
        <span>* Monte Carlo Sample Size: {(safeResults?.length || 0).toLocaleString()}</span>
        <span>Confidence Interval: 95%</span>
      </div>
    </div>
  );
};

export default Analytics;
