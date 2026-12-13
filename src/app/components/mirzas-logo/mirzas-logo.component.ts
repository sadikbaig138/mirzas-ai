import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
} from '@angular/core';
import * as THREE from 'three';

interface GlyphStroke {
  points: [number, number][];
}

interface LetterNode {
  mesh: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  isAccent: boolean;
}

@Component({
  selector: 'app-mirzas-logo',
  templateUrl: './mirzas-logo.component.html',
  styleUrls: ['./mirzas-logo.component.css'],
})
export class MirzasLogoComponent implements AfterViewInit, OnDestroy {
  @ViewChild('logoCanvas', { static: true })
  private canvasRef!: ElementRef<HTMLCanvasElement>;

  public isLightMode = false;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private textMat!: THREE.MeshStandardMaterial;
  private accentMat!: THREE.MeshStandardMaterial;

  private letterNodes: LetterNode[] = [];
  private pointer = new THREE.Vector2(99, 99);
  private isHovering = false;
  private pulseStartTime = -10;
  private animationFrameId = 0;
  private clock = new THREE.Clock();

  private readonly glyphs: Record<string, { w: number; strokes: GlyphStroke[] }> = {
    M: {
      w: 0.92,
      strokes: [
        { points: [[0.1, 0.1], [0.1, 0.88], [0.46, 0.42], [0.82, 0.88], [0.82, 0.1]] },
      ],
    },
    i: {
      w: 0.28,
      strokes: [
        { points: [[0.14, 0.1], [0.14, 0.6]] },
        { points: [[0.14, 0.82], [0.14, 0.85]] },
      ],
    },
    r: {
      w: 0.44,
      strokes: [
        { points: [[0.12, 0.1], [0.12, 0.6]] },
        { points: [[0.12, 0.46], [0.24, 0.58], [0.38, 0.58]] },
      ],
    },
    z: {
      w: 0.54,
      strokes: [
        { points: [[0.08, 0.58], [0.46, 0.58], [0.08, 0.1], [0.46, 0.1]] },
      ],
    },
    a: {
      w: 0.58,
      strokes: [
        {
          points: [
            [0.46, 0.5],
            [0.32, 0.6],
            [0.16, 0.56],
            [0.08, 0.35],
            [0.16, 0.14],
            [0.32, 0.1],
            [0.46, 0.2],
          ],
        },
        { points: [[0.46, 0.6], [0.46, 0.1]] },
      ],
    },
    "'": {
      w: 0.24,
      strokes: [{ points: [[0.13, 0.9], [0.11, 0.68]] }],
    },
    s: {
      w: 0.52,
      strokes: [
        {
          points: [
            [0.44, 0.52],
            [0.3, 0.6],
            [0.12, 0.54],
            [0.12, 0.4],
            [0.42, 0.31],
            [0.42, 0.16],
            [0.25, 0.1],
            [0.08, 0.16],
          ],
        },
      ],
    },
    '-': {
      w: 0.44,
      strokes: [{ points: [[0.08, 0.42], [0.36, 0.42]] }],
    },
    A: {
      w: 0.8,
      strokes: [
        { points: [[0.1, 0.1], [0.4, 0.88], [0.7, 0.1]] },
        { points: [[0.21, 0.36], [0.59, 0.36]] },
      ],
    },
  };

  ngAfterViewInit(): void {
    this.initScene();
    this.buildWordmark();
    this.bindEvents();
    this.animate();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animationFrameId);
    window.removeEventListener('resize', this.onResize);
    this.renderer?.dispose();
  }

  public toggleTheme(): void {
    this.isLightMode = !this.isLightMode;

    if (this.isLightMode) {
      this.textMat.color.set('#0f172a');
      this.textMat.metalness = 0.2;
      this.textMat.roughness = 0.35;
      this.accentMat.color.set('#0284c7');
      this.accentMat.emissive.set('#0284c7');
      this.accentMat.emissiveIntensity = 0.22;
    } else {
      this.textMat.color.set('#f8fafc');
      this.textMat.metalness = 0.35;
      this.textMat.roughness = 0.25;
      this.accentMat.color.set('#38bdf8');
      this.accentMat.emissive.set('#0ea5e9');
      this.accentMat.emissiveIntensity = 0.55;
    }
  }

  private initScene(): void {
    const canvas = this.canvasRef.nativeElement;
    const width = canvas.clientWidth || 270;
    const height = canvas.clientHeight || 60;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 50);
    this.camera.position.set(0, 0, 5.2);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.05));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(3, 5, 6);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-4, -2, 4);
    this.scene.add(rimLight);
  }

  private buildWordmark(): void {
    this.textMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.35,
      roughness: 0.25,
    });

    this.accentMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
      metalness: 0.3,
      roughness: 0.22,
    });

    const text = "Mirza's-Ai";
    const scale = 1.0;
    const spacing = 0.1;
    let cursorX = 0;

    const rawLetters: {
      mesh: THREE.Group;
      width: number;
      x: number;
      isAccent: boolean;
    }[] = [];

    for (let idx = 0; idx < text.length; idx++) {
      const char = text[idx];
      const def = this.glyphs[char];
      if (!def) continue;

      const isAccent = idx >= 7; // "-Ai"
      const mesh = this.createGlyphMesh(
        def.strokes,
        isAccent ? this.accentMat : this.textMat,
        scale
      );

      rawLetters.push({
        mesh,
        width: def.w * scale,
        x: cursorX,
        isAccent,
      });

      cursorX += def.w * scale + spacing;
    }

    const totalWidth = cursorX - spacing;
    const halfWidth = totalWidth / 2;

    rawLetters.forEach((item) => {
      const centerX = item.x - halfWidth + item.width / 2;
      item.mesh.position.set(centerX, -0.45 * scale, 0);
      this.scene.add(item.mesh);

      this.letterNodes.push({
        mesh: item.mesh,
        baseX: centerX,
        baseY: -0.45 * scale,
        baseZ: 0,
        isAccent: item.isAccent,
      });
    });
  }

  private createGlyphMesh(
    strokes: GlyphStroke[],
    material: THREE.Material,
    scale: number
  ): THREE.Group {
    const group = new THREE.Group();
    const radius = 0.056 * scale;
    const depth = 0.22 * scale;
    const defWidth = Math.max(
      ...strokes.flatMap((s) => s.points.map((p) => p[0]))
    );
    const pivotOffsetX = (defWidth * scale) / 2;

    strokes.forEach((stroke) => {
      const pts = stroke.points.map(
        ([x, y]) => new THREE.Vector3(x * scale - pivotOffsetX, y * scale, 0)
      );

      if (pts.length === 2 && pts[0].distanceTo(pts[1]) < 0.05) {
        const dotGeo = new THREE.SphereGeometry(radius * 1.18, 14, 14);
        dotGeo.scale(1, 1, 1.4);
        const dot = new THREE.Mesh(dotGeo, material);
        dot.position.copy(pts[0]);
        group.add(dot);
        return;
      }

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dir = new THREE.Vector3().subVectors(b, a);
        const segGeo = new THREE.BoxGeometry(
          dir.length() + radius * 1.25,
          radius * 1.9,
          depth
        );
        const seg = new THREE.Mesh(segGeo, material);
        seg.position.addVectors(a, b).multiplyScalar(0.5);
        seg.rotation.z = Math.atan2(dir.y, dir.x);
        group.add(seg);
      }

      pts.forEach((p) => {
        const capGeo = new THREE.CylinderGeometry(
          radius * 0.94,
          radius * 0.94,
          depth,
          14
        );
        capGeo.rotateX(Math.PI / 2);
        const cap = new THREE.Mesh(capGeo, material);
        cap.position.copy(p);
        group.add(cap);
      });
    });

    return group;
  }

  private bindEvents(): void {
    const canvas = this.canvasRef.nativeElement;

    window.addEventListener('resize', this.onResize);

    canvas.addEventListener('pointermove', (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.isHovering = true;
    });

    canvas.addEventListener('pointerleave', () => {
      this.isHovering = false;
    });

    canvas.addEventListener('click', () => {
      this.pulseStartTime = this.clock.getElapsedTime();
    });
  }

  private onResize = (): void => {
    const canvas = this.canvasRef.nativeElement;
    const width = canvas.clientWidth || 270;
    const height = canvas.clientHeight || 60;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  private animate = (): void => {
    this.animationFrameId = requestAnimationFrame(this.animate);
    const t = this.clock.getElapsedTime();
    const cursorWorldX = this.pointer.x * 2.5;

    this.letterNodes.forEach((node, idx) => {
      const dist = Math.abs(cursorWorldX - node.baseX);
      const proximity = this.isHovering ? Math.max(0, 1 - dist / 1.45) : 0;

      // Click ripple wave across letters
      const pulseElapsed = t - this.pulseStartTime;
      const waveCenter = -2.8 + pulseElapsed * 8.5;
      const pulseDist = Math.abs(waveCenter - node.baseX);
      const pulseBoost =
        pulseElapsed >= 0 && pulseElapsed < 1.1
          ? Math.max(0, 1 - pulseDist / 0.95)
          : 0;

      const influence = Math.min(1.3, proximity + pulseBoost * 1.15);
      const idleWave = Math.sin(t * 2.2 + idx * 0.45) * 0.012;

      const targetY = node.baseY + idleWave + influence * 0.13;
      const targetZ = node.baseZ + influence * 0.24;
      const targetRotY = this.isHovering
        ? (cursorWorldX - node.baseX) * 0.34 * proximity
        : 0;
      const targetRotX = -influence * 0.22;

      node.mesh.position.y = THREE.MathUtils.lerp(
        node.mesh.position.y,
        targetY,
        0.14
      );
      node.mesh.position.z = THREE.MathUtils.lerp(
        node.mesh.position.z,
        targetZ,
        0.14
      );
      node.mesh.rotation.y = THREE.MathUtils.lerp(
        node.mesh.rotation.y,
        targetRotY,
        0.14
      );
      node.mesh.rotation.x = THREE.MathUtils.lerp(
        node.mesh.rotation.x,
        targetRotX,
        0.14
      );
    });

    this.renderer.render(this.scene, this.camera);
  };
}