
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceZ } from 'd3-force-3d';
import { NodeData, LinkData } from '../types';

interface Network3DProps {
  nodes: NodeData[];
  links: LinkData[];
  onNodeHover?: (node: NodeData | null) => void;
}

interface Pulse {
  mesh: THREE.Mesh;
  source: any;
  target: any;
  progress: number;
  speed: number;
}

const Network3D: React.FC<Network3DProps> = ({ nodes = [], links = [], onNodeHover }) => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mountRef.current || !nodes || !links) return;

    // --- Scene Setup ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030712);
    
    const camera = new THREE.PerspectiveCamera(75, mountRef.current.clientWidth / mountRef.current.clientHeight, 0.1, 2000);
    camera.position.set(0, 0, 250);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    mountRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    // --- Lighting ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0xffffff, 1.5);
    pointLight.position.set(150, 150, 150);
    scene.add(pointLight);

    // --- Data Prep ---
    const forceNodes = (nodes || []).map(n => ({ ...n }));
    const forceLinks = (links || []).map(l => ({
      source: l.source,
      target: l.target,
      probability: l.probabilityFunction ? l.probabilityFunction() : 1.0
    }));

    // --- Simulation ---
    const simulation = forceSimulation(forceNodes as any)
      .force('link', forceLink(forceLinks).id((d: any) => d.id).distance((d: any) => (d.source.isChild || d.target.isChild) ? 30 : 100))
      .force('charge', forceManyBody().strength((d: any) => d.isChild ? -80 : -600))
      .force('center', forceCenter(0, 0, 0))
      .force('z', forceZ(0).strength(0.1));

    // --- Visual Objects ---
    const nodeGroup = new THREE.Group();
    const linkGroup = new THREE.Group();
    const pulseGroup = new THREE.Group();
    scene.add(nodeGroup, linkGroup, pulseGroup);

    const nodeMeshes: THREE.Mesh[] = [];
    forceNodes.forEach((node: any) => {
      const radius = node.isChild ? 2.5 : 6;
      const geometry = new THREE.SphereGeometry(radius, 32, 32);
      const material = new THREE.MeshStandardMaterial({ 
        color: node.color, 
        emissive: node.color,
        emissiveIntensity: 0.4,
        metalness: 0.9,
        roughness: 0.1
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData = node;
      nodeMeshes.push(mesh);
      nodeGroup.add(mesh);

      // --- Fixed White Labels Above Nodes ---
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = 512;
        canvas.height = 128;
        ctx.clearRect(0, 0, 512, 128);
        ctx.font = node.isChild ? '32px Inter, sans-serif' : 'Bold 48px Inter, sans-serif';
        ctx.fillStyle = '#ffffff'; // ENSURE WHITE TEXT
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.name || 'Unnamed', 256, 64);
        
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ 
          map: texture, 
          transparent: true,
          depthTest: false,
          depthWrite: false
        });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.scale.set(60, 15, 1);
        sprite.position.y = radius + 8; // Positioned clearly above node
        mesh.add(sprite);
      }
    });

    const linkMeshes: THREE.Line[] = [];
    const pulses: Pulse[] = [];
    const pulseGeometry = new THREE.SphereGeometry(1, 8, 8);
    const pulseMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });

    forceLinks.forEach((link: any) => {
      const isFractal = link.source?.isChild || link.target?.isChild;
      const material = new THREE.LineBasicMaterial({ 
        color: isFractal ? 0x4f46e5 : 0x94a3b8, 
        transparent: true, 
        opacity: isFractal ? 0.2 : 0.4 
      });
      const geometry = new THREE.BufferGeometry();
      const line = new THREE.Line(geometry, material);
      linkMeshes.push(line);
      linkGroup.add(line);

      // Create animated pulses for transition links
      const prob = link.probability || 0.1;
      const numPulses = 2; // Fixed number of pulses per link
      for (let i = 0; i < numPulses; i++) {
        const pMesh = new THREE.Mesh(pulseGeometry, pulseMaterial.clone());
        const p: Pulse = {
          mesh: pMesh,
          source: link.source,
          target: link.target,
          progress: i / numPulses,
          speed: 0.002 + (prob * 0.015) // Speed proportional to probability
        };
        pulses.push(p);
        pulseGroup.add(pMesh);
      }
    });

    // --- Interaction ---
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const onMouseMove = (event: MouseEvent) => {
      if (!mountRef.current) return;
      const rect = mountRef.current.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    window.addEventListener('mousemove', onMouseMove);

    const animate = () => {
      requestAnimationFrame(animate);
      controls.update();

      // Update node positions
      forceNodes.forEach((node: any, i) => {
        if (nodeMeshes[i]) {
          nodeMeshes[i].position.set(node.x || 0, node.y || 0, node.z || 0);
        }
      });

      // Update link positions
      forceLinks.forEach((link: any, i) => {
        if (linkMeshes[i] && link.source && link.target) {
          const positions = new Float32Array([
            link.source.x || 0, link.source.y || 0, link.source.z || 0,
            link.target.x || 0, link.target.y || 0, link.target.z || 0
          ]);
          linkMeshes[i].geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          linkMeshes[i].geometry.computeBoundingSphere();
        }
      });

      // Update pulse animations
      pulses.forEach(p => {
        p.progress += p.speed;
        if (p.progress > 1) p.progress = 0;
        
        const sx = p.source.x || 0;
        const sy = p.source.y || 0;
        const sz = p.source.z || 0;
        const tx = p.target.x || 0;
        const ty = p.target.y || 0;
        const tz = p.target.z || 0;

        p.mesh.position.set(
          sx + (tx - sx) * p.progress,
          sy + (ty - sy) * p.progress,
          sz + (tz - sz) * p.progress
        );
      });

      // Raycasting for hover
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(nodeMeshes);
      
      if (intersects.length > 0) {
        const target = intersects[0].object as THREE.Mesh;
        if (onNodeHover) onNodeHover(target.userData);
        target.scale.set(1.4, 1.4, 1.4);
      } else {
        if (onNodeHover) onNodeHover(null);
        nodeMeshes.forEach(m => m.scale.set(1, 1, 1));
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!mountRef.current) return;
      camera.aspect = mountRef.current.clientWidth / mountRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', onMouseMove);
      simulation.stop();
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      // Clean up geometries and materials
      nodeMeshes.forEach(m => {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      linkMeshes.forEach(l => {
        l.geometry.dispose();
        (l.material as THREE.Material).dispose();
      });
      pulses.forEach(p => {
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
      });
    };
  }, [nodes, links, onNodeHover]);

  return <div ref={mountRef} className="w-full h-full relative" />;
};

export default Network3D;
