import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import * as THREE from 'three';

interface WebAnchor {
  origin: THREE.Vector3;
  basePoints: THREE.Vector3[];
  line: THREE.LineSegments;
  phase: number;
  swayAmp: number;
}

@Component({
  selector: 'app-spiderman-background',
  standalone: true,
  template: `
    <div class="spidey-bg-host" aria-hidden="true">
      <div
        class="spidey-image-layer"
        [style.backgroundImage]="'url(' + imageUrl + ')'"
        [style.transform]="imageTransform">
      </div>
      <canvas #threeCanvas class="spidey-canvas"></canvas>
      <div class="spidey-vignette"></div>
    </div>
  `,
  styles: [`
    :host {
      position: fixed;
      inset: 0;
      z-index: -2;
      pointer-events: none;
      display: block;
    }

    .spidey-bg-host {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #050914;
    }

    .spidey-image-layer {
      position: absolute;
      inset: -4%;
      background-size: cover;
      background-position: center;
      filter: saturate(1.12) contrast(1.06);
      transition: transform 0.25s ease-out;
    }

    .spidey-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      mix-blend-mode: screen;
      opacity: 0.92;
    }

    .spidey-vignette {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 50% 24%, rgba(120, 175, 255, 0.12), transparent 46%),
        linear-gradient(180deg, rgba(5, 9, 17, 0.45) 0%, rgba(5, 9, 17, 0.78) 100%);
    }
  `],
})
export class SpidermanBackgroundComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() imageUrl = '/assets/image_63e3e1.jpg';
  @Input() paused = false;

  @ViewChild('threeCanvas', { static: true })
  private canvasRef!: ElementRef<HTMLCanvasElement>;

  imageTransform = 'translate3d(0, 0, 0) scale(1.05)';

  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private snow?: THREE.Points;
  private snowVelocities?: Float32Array;
  private webs: WebAnchor[] = [];
  private frameId = 0;
  private lastTime = performance.now();
  private pointerTarget = { x: 0, y: 0 };
  private pointerCurrent = { x: 0, y: 0 };

  ngAfterViewInit(): void {
    this.initThree();
    this.bindEvents();
    if (!this.paused) {
      this.animate();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['paused'] && this.renderer) {
      if (this.paused) {
        cancelAnimationFrame(this.frameId);
      } else {
        this.lastTime = performance.now();
        this.animate();
      }
    }
  }

  private initThree(): void {
    const canvas = this.canvasRef.nativeElement;
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    this.camera.position.z = 6;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);

    // Two realistic corner/edge orb webs framing the skyline without blocking Spider-Man's silhouette
    this.webs.push(
      this.createOrbWeb(new THREE.Vector3(-4.8, 2.35, 0.8), 2.35, 11, 7, 0.0, 0.045),
      this.createOrbWeb(new THREE.Vector3(4.9, 2.15, 0.7), 2.15, 10, 6, 1.9, 0.038),
    );
    for (const web of this.webs) {
      this.scene.add(web.line);
    }

    // Night snow & city-light motes matching the image
    const count = 480;
    const positions = new Float32Array(count * 3);
    this.snowVelocities = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 15;
      positions[i3 + 1] = (Math.random() - 0.5) * 10;
      positions[i3 + 2] = (Math.random() - 0.5) * 5;
      this.snowVelocities[i] = 0.35 + Math.random() * 0.75;
    }

    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.055,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.snow = new THREE.Points(snowGeo, snowMat);
    this.scene.add(this.snow);
  }

  private createOrbWeb(
    origin: THREE.Vector3,
    radius: number,
    radials: number,
    rings: number,
    phase: number,
    swayAmp: number,
  ): WebAnchor {
    const segments: THREE.Vector3[] = [];
    const ringNodes: THREE.Vector3[][] = [];

    // Anchor silk dragline up to the top edge
    const anchorTop = new THREE.Vector3(origin.x + (origin.x < 0 ? -0.35 : 0.35), 4.6, origin.z);
    segments.push(origin.clone(), anchorTop);

    // Radial spokes with slight natural irregularity
    for (let r = 0; r < radials; r++) {
      const angle = (r / radials) * Math.PI * 2 + (Math.random() - 0.5) * 0.07;
      const spokeLen = radius * (0.82 + Math.random() * 0.25);
      const end = new THREE.Vector3(
        origin.x + Math.cos(angle) * spokeLen,
        origin.y + Math.sin(angle) * spokeLen,
        origin.z,
      );
      segments.push(origin.clone(), end);

      const nodesForSpoke: THREE.Vector3[] = [];
      for (let k = 1; k <= rings; k++) {
        const t = k / rings;
        nodesForSpoke.push(new THREE.Vector3().lerpVectors(origin, end, t));
      }
      ringNodes.push(nodesForSpoke);
    }

    // Catenary (gravity-sagged) spiral capture threads between adjacent spokes
    const subDivs = 5;
    for (let k = 0; k < rings; k++) {
      const ringRadiusRatio = (k + 1) / rings;
      const sag = 0.04 + ringRadiusRatio * 0.14;

      for (let r = 0; r < radials; r++) {
        const a = ringNodes[r][k];
        const b = ringNodes[(r + 1) % radials][k];

        let prev = a.clone();
        for (let s = 1; s <= subDivs; s++) {
          const u = s / subDivs;
          const pt = new THREE.Vector3().lerpVectors(a, b, u);
          // Parabolic gravity sag
          pt.y -= Math.sin(u * Math.PI) * sag;
          segments.push(prev.clone(), pt.clone());
          prev = pt;
        }
      }
    }

    const geometry = new THREE.BufferGeometry().setFromPoints(segments);
    const basePoints = segments.map((p) => p.clone());

    const material = new THREE.LineBasicMaterial({
      color: 0xcbe4ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
    });

    const line = new THREE.LineSegments(geometry, material);
    return { origin, basePoints, line, phase, swayAmp };
  }

  private onPointerMove = (e: PointerEvent): void => {
    this.pointerTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
    this.pointerTarget.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };

  private onResize = (): void => {
    if (!this.renderer || !this.camera) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  private bindEvents(): void {
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('resize', this.onResize);
  }

  private animate = (): void => {
    if (!this.renderer || !this.scene || !this.camera) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    this.pointerCurrent.x += (this.pointerTarget.x - this.pointerCurrent.x) * 0.05;
    this.pointerCurrent.y += (this.pointerTarget.y - this.pointerCurrent.y) * 0.05;

    const tx = -this.pointerCurrent.x * 14;
    const ty = -this.pointerCurrent.y * 10;
    this.imageTransform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(1.06)`;

    // Animate silk web wind sway + pointer ripple
    const pointerWorldX = this.pointerCurrent.x * 4.5;
    const pointerWorldY = -this.pointerCurrent.y * 2.8;

    for (const web of this.webs) {
      const posAttr = web.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const t = now * 0.0014 + web.phase;

      for (let i = 0; i < web.basePoints.length; i++) {
        const bp = web.basePoints[i];
        const distFromOrigin = Math.hypot(bp.x - web.origin.x, bp.y - web.origin.y);
        const flex = Math.min(1.6, distFromOrigin * 0.45);

        const windX = Math.sin(t + distFromOrigin * 0.9) * web.swayAmp * flex;
        const windY = Math.cos(t * 0.8 + distFromOrigin * 1.1) * web.swayAmp * 0.65 * flex;

        const dx = bp.x - pointerWorldX;
        const dy = bp.y - pointerWorldY;
        const distPointer = Math.hypot(dx, dy);
        const ripple = distPointer < 2.6 ? (1 - distPointer / 2.6) * 0.14 : 0;

        const idx = i * 3;
        arr[idx] = bp.x + windX + (dx / (distPointer || 1)) * ripple;
        arr[idx + 1] = bp.y + windY + (dy / (distPointer || 1)) * ripple;
        arr[idx + 2] = bp.z;
      }

      posAttr.needsUpdate = true;
    }

    // Drift snow
    if (this.snow && this.snowVelocities) {
      const posAttr = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const count = this.snowVelocities.length;

      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        arr[idx] += Math.sin(now * 0.0007 + i) * 0.003;
        arr[idx + 1] -= this.snowVelocities[i] * dt * 0.85;
        if (arr[idx + 1] < -5) {
          arr[idx + 1] = 5;
          arr[idx] = (Math.random() - 0.5) * 15;
        }
      }
      posAttr.needsUpdate = true;
    }

    this.camera.position.x = this.pointerCurrent.x * 0.3;
    this.camera.position.y = -this.pointerCurrent.y * 0.2;
    this.camera.lookAt(0, 0, 0);

    this.renderer.render(this.scene, this.camera);
    this.frameId = requestAnimationFrame(this.animate);
  };

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('resize', this.onResize);

    for (const web of this.webs) {
      web.line.geometry.dispose();
      (web.line.material as THREE.Material).dispose();
    }
    this.snow?.geometry.dispose();
    (this.snow?.material as THREE.Material)?.dispose();
    this.renderer?.dispose();
  }
}