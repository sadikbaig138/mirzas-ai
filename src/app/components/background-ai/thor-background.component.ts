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

interface LightningBolt {
  line: THREE.Line;
  glow: THREE.Line;
  life: number;
  maxLife: number;
  nextStrikeIn: number;
}

@Component({
  selector: 'app-thor-background',
  standalone: true,
  template: `
    <div class="thor-bg-host" aria-hidden="true">
      <div
        class="thor-image-layer"
        [style.backgroundImage]="'url(' + imageUrl + ')'"
        [style.transform]="imageTransform">
      </div>
      <canvas #threeCanvas class="thor-canvas"></canvas>
      <div class="thor-flash" [style.opacity]="flashOpacity"></div>
      <div class="thor-vignette"></div>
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

    .thor-bg-host {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #061411;
    }

    .thor-image-layer {
      position: absolute;
      inset: -4%;
      background-size: cover;
      background-position: center;
      filter: saturate(1.12) contrast(1.07);
      transition: transform 0.25s ease-out;
    }

    .thor-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      mix-blend-mode: screen;
      opacity: 0.96;
    }

    .thor-flash {
      position: absolute;
      inset: 0;
      background: radial-gradient(
        circle at 54% 48%,
        rgba(255, 214, 92, 0.28),
        rgba(255, 178, 36, 0.08) 45%,
        transparent 75%
      );
      mix-blend-mode: screen;
      transition: opacity 0.08s linear;
    }

    .thor-vignette {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(5, 10, 14, 0.52) 0%,
        rgba(5, 10, 14, 0.76) 100%
      );
    }
  `],
})
export class ThorBackgroundComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() imageUrl = '/assets/ThorSimple.jpg';
  @Input() paused = false;

  @ViewChild('threeCanvas', { static: true })
  private canvasRef!: ElementRef<HTMLCanvasElement>;

  imageTransform = 'translate3d(0, 0, 0) scale(1.05)';
  flashOpacity = 0;

  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private sparks?: THREE.Points;
  private bolts: LightningBolt[] = [];
  private frameId = 0;
  private lastTime = performance.now();
  private flashEnergy = 0;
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

    // Yellow/gold embers around Stormbreaker
    const count = 360;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 14;
      positions[i3 + 1] = (Math.random() - 0.5) * 9;
      positions[i3 + 2] = (Math.random() - 0.5) * 4;
    }

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xffd24c,
      size: 0.06,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparks = new THREE.Points(sparkGeo, sparkMat);
    this.scene.add(this.sparks);

    // Pool of 4 reusable forked lightning arcs
    for (let i = 0; i < 4; i++) {
      const bolt = this.createBoltPoolItem();
      bolt.nextStrikeIn = 0.2 + i * 0.65;
      this.bolts.push(bolt);
      this.scene.add(bolt.glow);
      this.scene.add(bolt.line);
    }
  }

  private createBoltPoolItem(): LightningBolt {
    const emptyGeo = new THREE.BufferGeometry();

    const lineMat = new THREE.LineBasicMaterial({
      color: 0xfff099,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });

    const glowMat = new THREE.LineBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });

    const line = new THREE.Line(emptyGeo, lineMat);
    const glow = new THREE.Line(emptyGeo, glowMat);
    line.visible = false;
    glow.visible = false;

    return { line, glow, life: 0, maxLife: 0.22, nextStrikeIn: 1 };
  }

  private buildForkedBoltGeometry(
    start: THREE.Vector3,
    end: THREE.Vector3,
    segments: number,
    jitter: number,
  ): THREE.BufferGeometry {
    const points: THREE.Vector3[] = [];
    const dir = new THREE.Vector3().subVectors(end, start);
    const perp = new THREE.Vector3(-dir.y, dir.x, 0).normalize();

    let prev = start.clone();
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const base = new THREE.Vector3().lerpVectors(start, end, t);
      const offset = (Math.random() - 0.5) * jitter * (1 - Math.abs(t - 0.5) * 0.6);
      const current = i === segments ? end.clone() : base.addScaledVector(perp, offset);

      points.push(prev.clone(), current.clone());

      // Secondary fork branch
      if (i > 2 && i < segments - 1 && Math.random() < 0.35) {
        const branchLen = dir.length() * (0.18 + Math.random() * 0.22);
        const angle = (Math.random() - 0.5) * 1.25;
        const branchDir = dir
          .clone()
          .normalize()
          .applyAxisAngle(new THREE.Vector3(0, 0, 1), angle);
        const branchEnd = current.clone().addScaledVector(branchDir, branchLen);
        const mid = current.clone().lerp(branchEnd, 0.5);
        mid.addScaledVector(perp, (Math.random() - 0.5) * jitter * 0.7);
        points.push(current.clone(), mid, mid, branchEnd);
      }

      prev = current;
    }

    return new THREE.BufferGeometry().setFromPoints(points);
  }

  private triggerBolt(bolt: LightningBolt): void {
    // Anchor near Stormbreaker / Thor's chest in normalized scene space
    const anchor = new THREE.Vector3(
      0.28 + (Math.random() - 0.5) * 0.7,
      -0.05 + (Math.random() - 0.5) * 0.6,
      0.2,
    );

    const target = new THREE.Vector3(
      anchor.x + (Math.random() - 0.5) * 9.5,
      anchor.y + (Math.random() - 0.5) * 6.2,
      0.2,
    );

    const nextGeo = this.buildForkedBoltGeometry(anchor, target, 14, 0.75);
    bolt.line.geometry.dispose();
    bolt.glow.geometry.dispose();
    bolt.line.geometry = nextGeo;
    bolt.glow.geometry = nextGeo;

    bolt.glow.scale.set(1.04, 1.04, 1);
    bolt.maxLife = 0.14 + Math.random() * 0.16;
    bolt.life = bolt.maxLife;
    bolt.line.visible = true;
    bolt.glow.visible = true;

    this.flashEnergy = Math.min(1, this.flashEnergy + 0.55 + Math.random() * 0.35);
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

    if (this.sparks) {
      this.sparks.rotation.y += dt * 0.08;
      this.sparks.position.y = Math.sin(now * 0.0008) * 0.16;
    }

    for (const bolt of this.bolts) {
      if (bolt.life > 0) {
        bolt.life -= dt;
        const ratio = Math.max(0, bolt.life / bolt.maxLife);
        // Quick flicker decay
        const flicker = ratio * (0.65 + Math.random() * 0.35);
        (bolt.line.material as THREE.LineBasicMaterial).opacity = flicker;
        (bolt.glow.material as THREE.LineBasicMaterial).opacity = flicker * 0.45;

        if (bolt.life <= 0) {
          bolt.line.visible = false;
          bolt.glow.visible = false;
          bolt.nextStrikeIn = 0.45 + Math.random() * 1.9;
        }
      } else {
        bolt.nextStrikeIn -= dt;
        if (bolt.nextStrikeIn <= 0) {
          this.triggerBolt(bolt);
        }
      }
    }

    this.flashEnergy = Math.max(0, this.flashEnergy - dt * 3.4);
    this.flashOpacity = Number((this.flashEnergy * 0.55).toFixed(3));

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

    for (const bolt of this.bolts) {
      bolt.line.geometry.dispose();
      bolt.glow.geometry.dispose();
      (bolt.line.material as THREE.Material).dispose();
      (bolt.glow.material as THREE.Material).dispose();
    }
    this.renderer?.dispose();
  }
}