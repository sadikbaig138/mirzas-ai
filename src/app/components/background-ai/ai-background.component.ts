
import {
  Component,
  ElementRef,
  AfterViewInit,
  OnDestroy,
  ViewChild
} from '@angular/core';

import * as THREE from 'three';

@Component({
  selector: 'app-ai-backgroundForNeural',
  standalone: true,
  template: `<div #canvasHost class="background-canvas"></div>`,
  styles: [`
    :host {
      position: absolute;
      inset: 0;
      display: block;
      overflow: hidden;
      pointer-events: none;
    }

    .background-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }

    canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
  `]
})
export class AiBackgroundComponent
  implements AfterViewInit, OnDestroy {

  @ViewChild('canvasHost', { static: true })
  canvasHost!: ElementRef<HTMLDivElement>;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;

  private particleCloud!: THREE.Points;
  private networkLines!: THREE.LineSegments;

  private animationId = 0;
  private clock = new THREE.Clock();
  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.initScene();
    this.animate();
  }

  private initScene(): void {



    const host = this.canvasHost.nativeElement;

    const width = host.clientWidth || 800;
    const height = host.clientHeight || 600;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      55,
      width / height,
      0.1,
      100
    );

    this.camera.position.z = 10;

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true
    });

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 1.5)
    );

    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x000000, 0);

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    host.appendChild(this.renderer.domElement);

    this.createParticles();
    this.createNetwork();

    window.addEventListener('resize', this.onResize);
  
    this.resizeObserver = new ResizeObserver(() => {
      this.onResize();
    });

    this.resizeObserver.observe(host);
  }

  // -----------------------------------------
  // PARTICLE FIELD
  // -----------------------------------------

  private createParticles(): void {

    const count = 750;

    const positions = new Float32Array(count * 3);
    const randomValues = new Float32Array(count);

    for (let i = 0; i < count; i++) {

      positions[i * 3] =
        (Math.random() - 0.5) * 15;

      positions[i * 3 + 1] =
        (Math.random() - 0.5) * 9;

      positions[i * 3 + 2] =
        (Math.random() - 0.5) * 5;

      randomValues[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3)
    );

    geometry.setAttribute(
      'random',
      new THREE.BufferAttribute(randomValues, 1)
    );

    const material = new THREE.PointsMaterial({
      color: 0x72aaff,
      size: 0.055,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });


    this.particleCloud = new THREE.Points(
      geometry,
      material
    );

    this.scene.add(this.particleCloud);
  }

  // -----------------------------------------
  // SUBTLE NETWORK LINES
  // -----------------------------------------

  
  private createNetwork(): void {

    const nodeCount = 100;

    const nodes: THREE.Vector3[] = [];

    for (let i = 0; i < nodeCount; i++) {

      nodes.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 3
        )
      );
    }

    const linePositions: number[] = [];

    for (let i = 0; i < nodeCount; i++) {

      for (let j = i + 1; j < nodeCount; j++) {

        const distance = nodes[i].distanceTo(nodes[j]);

        if (distance < 1.8 && Math.random() > 0.25) {
          

          linePositions.push(
            nodes[i].x,
            nodes[i].y,
            nodes[i].z,

            nodes[j].x,
            nodes[j].y,
            nodes[j].z
          );
        }
      }
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        linePositions,
        3
      )
    );

    const material = new THREE.LineBasicMaterial({
      color: 0x356bba,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.networkLines = new THREE.LineSegments(
      geometry,
      material
    );

    this.scene.add(this.networkLines);
  }

  // -----------------------------------------
  // ANIMATION
  // -----------------------------------------

  private animate = (): void => {

  this.animationId = requestAnimationFrame(this.animate);

  const time = this.clock.getElapsedTime();

  // Neural particle movement
  this.particleCloud.rotation.y = time * 0.025;
  this.particleCloud.rotation.x =
    Math.sin(time * 0.15) * 0.08;

  this.particleCloud.position.y =
    Math.sin(time * 0.35) * 0.12;

  // Neural network movement
  this.networkLines.rotation.y = time * 0.018;

  this.networkLines.rotation.x =
    Math.cos(time * 0.12) * 0.05;

  this.networkLines.position.y =
    Math.sin(time * 0.25) * 0.08;

  // Render continuously
  this.renderer.render(this.scene, this.camera);
};

  // -----------------------------------------
  // RESIZE
  // -----------------------------------------

  private onResize = (): void => {

    const host = this.canvasHost.nativeElement;

    const width = host.clientWidth;
    const height = host.clientHeight;

    if (!width || !height) {
      return;
    }

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  };

  // -----------------------------------------
  // CLEANUP
  // -----------------------------------------

  ngOnDestroy(): void {

    cancelAnimationFrame(this.animationId);

    window.removeEventListener(
      'resize',
      this.onResize
    );

    this.scene.traverse((object) => {

      if (
        object instanceof THREE.Points ||
        object instanceof THREE.LineSegments
      ) {

        object.geometry.dispose();

        const material = object.material;

        if (Array.isArray(material)) {
          material.forEach(m => m.dispose());
        } else {
          material.dispose();
        }
      }
    });

    this.renderer.dispose();
    this.renderer.domElement.remove();

    this.resizeObserver?.disconnect();
  }
}
