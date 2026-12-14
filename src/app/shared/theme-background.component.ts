import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
  inject,
} from '@angular/core';
import { CatalogTemplate } from '../models/catalog';

interface RgbColor {
  red: number;
  green: number;
  blue: number;
}

function parseHexColor(value: string): RgbColor | null {
  const hex = value.trim().replace(/^#/, '');
  if (!/^[\da-f]{6}$/i.test(hex)) {
    return null;
  }

  return {
    red: Number.parseInt(hex.slice(0, 2), 16),
    green: Number.parseInt(hex.slice(2, 4), 16),
    blue: Number.parseInt(hex.slice(4, 6), 16),
  };
}

function rgba(color: RgbColor, alpha: number): string {
  return `rgba(${color.red}, ${color.green}, ${color.blue}, ${alpha})`;
}

function drawCategoryMotif(
  context: CanvasRenderingContext2D,
  template: CatalogTemplate,
  centerX: number,
  centerY: number,
  color: RgbColor,
): void {
  context.save();
  context.translate(centerX, centerY);
  context.scale(0.72, 0.72);
  context.strokeStyle = rgba(color, 0.14);
  context.lineWidth = 1.15;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();

  switch (template) {
    case 'alimentos':
      context.arc(0, 0, 9, 0, Math.PI * 2);
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 3) {
        context.moveTo(0, 0);
        context.lineTo(Math.cos(angle) * 8, Math.sin(angle) * 8);
      }
      break;
    case 'ropa':
      context.moveTo(0, -8);
      context.bezierCurveTo(-3, -8, -3, -4, 0, -4);
      context.lineTo(0, -2);
      context.lineTo(-10, 4);
      context.lineTo(-9, 6);
      context.lineTo(9, 6);
      context.lineTo(10, 4);
      context.lineTo(0, -2);
      break;
    case 'bebidas':
      context.moveTo(0, -10);
      context.bezierCurveTo(-2, -6, -8, 0, -8, 4);
      context.arc(0, 4, 8, Math.PI, 0);
      context.bezierCurveTo(8, 0, 2, -6, 0, -10);
      break;
    case 'hogar':
      context.moveTo(-10, -2);
      context.lineTo(0, -10);
      context.lineTo(10, -2);
      context.lineTo(7, -2);
      context.lineTo(7, 9);
      context.lineTo(-7, 9);
      context.lineTo(-7, -2);
      context.closePath();
      context.moveTo(-2, 9);
      context.lineTo(-2, 3);
      context.lineTo(2, 3);
      context.lineTo(2, 9);
      break;
    case 'belleza':
      for (let petal = 0; petal < 5; petal += 1) {
        context.save();
        context.rotate((petal * Math.PI * 2) / 5);
        context.ellipse(0, -6, 2.5, 4, 0, 0, Math.PI * 2);
        context.restore();
      }
      context.arc(0, 0, 1.5, 0, Math.PI * 2);
      break;
    case 'tecnologia':
      context.rect(-5, -5, 10, 10);
      context.arc(0, 0, 2, 0, Math.PI * 2);
      for (let pin = -3; pin <= 3; pin += 3) {
        context.moveTo(pin, -5);
        context.lineTo(pin, -9);
        context.moveTo(pin, 5);
        context.lineTo(pin, 9);
        context.moveTo(-5, pin);
        context.lineTo(-9, pin);
        context.moveTo(5, pin);
        context.lineTo(9, pin);
      }
      break;
    case 'deportes':
      context.arc(0, 0, 9, 0, Math.PI * 2);
      context.moveTo(-7, -5);
      context.bezierCurveTo(-2, -4, 2, 4, 7, 5);
      context.moveTo(7, -5);
      context.bezierCurveTo(2, -4, -2, 4, -7, 5);
      break;
    case 'juguetes':
      context.moveTo(0, -9);
      context.lineTo(8, -1);
      context.lineTo(0, 7);
      context.lineTo(-8, -1);
      context.closePath();
      context.moveTo(0, 7);
      context.bezierCurveTo(-2, 10, 3, 10, 0, 12);
      context.moveTo(0, 9);
      context.arc(2, 10, 1, 0, Math.PI * 2);
      break;
    case 'plantas':
      context.moveTo(0, 9);
      context.bezierCurveTo(-1, 0, -8, -2, -7, -8);
      context.bezierCurveTo(0, -8, 5, -5, 5, 0);
      context.bezierCurveTo(5, 4, 2, 7, 0, 9);
      context.moveTo(-4, -4);
      context.lineTo(3, 3);
      context.moveTo(0, 9);
      context.lineTo(7, 2);
      break;
    case 'joyeria':
      context.moveTo(-9, -3);
      context.lineTo(-5, -8);
      context.lineTo(5, -8);
      context.lineTo(9, -3);
      context.lineTo(0, 9);
      context.closePath();
      context.moveTo(-9, -3);
      context.lineTo(9, -3);
      context.moveTo(-5, -8);
      context.lineTo(-3, -3);
      context.lineTo(0, 9);
      context.lineTo(3, -3);
      context.lineTo(5, -8);
      break;
    case 'base':
      context.moveTo(0, -10);
      context.lineTo(2, -2);
      context.lineTo(10, 0);
      context.lineTo(2, 2);
      context.lineTo(0, 10);
      context.lineTo(-2, 2);
      context.lineTo(-10, 0);
      context.lineTo(-2, -2);
      context.closePath();
      break;
  }

  context.stroke();
  context.restore();
}

@Component({
  selector: 'app-theme-background',
  template: '<canvas #canvas aria-hidden="true"></canvas>',
  styleUrl: './theme-background.css',
  host: {
    '[attr.data-template]': 'template',
    'aria-hidden': 'true',
  },
})
export class ThemeBackground implements AfterViewInit, OnChanges, OnDestroy {
  @Input() template: CatalogTemplate = 'base';
  @ViewChild('canvas') private readonly canvas?: ElementRef<HTMLCanvasElement>;

  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private resizeObserver: ResizeObserver | null = null;
  private readonly redrawOnResize = (): void => this.draw();

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', this.redrawOnResize);
    } else {
      this.resizeObserver = new ResizeObserver(this.redrawOnResize);
      this.resizeObserver.observe(this.elementRef.nativeElement);
    }

    this.draw();
  }

  ngOnChanges(): void {
    this.draw();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (isPlatformBrowser(this.platformId)) {
      window.removeEventListener('resize', this.redrawOnResize);
    }
  }

  private draw(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const canvas = this.canvas?.nativeElement;
    if (!canvas) {
      return;
    }

    const bounds = canvas.getBoundingClientRect();
    const width = Math.max(bounds.width, 1);
    const height = Math.max(bounds.height, 1);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);

    const context = canvas.getContext('2d');
    if (!context) {
      console.error('No se pudo crear el contexto 2D del fondo decorativo.');
      return;
    }

    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const themeStyles = getComputedStyle(this.elementRef.nativeElement);
    const background = themeStyles.getPropertyValue('--canvas-bg').trim() || '#f7f6f2';
    const primaryColor = parseHexColor(themeStyles.getPropertyValue('--green')) ?? {
      red: 36,
      green: 92,
      blue: 67,
    };
    const accentColor = parseHexColor(themeStyles.getPropertyValue('--orange')) ?? {
      red: 228,
      green: 149,
      blue: 95,
    };

    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    const glow = context.createRadialGradient(
      width * 0.82,
      height * 0.08,
      0,
      width * 0.82,
      height * 0.08,
      Math.max(width, height) * 0.85,
    );
    glow.addColorStop(0, rgba(accentColor, 0.045));
    glow.addColorStop(1, rgba(accentColor, 0));
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    const cellSize = 110;
    const crossLength = 4;
    const diamondMargin = 22;

    for (let x = 0; x <= width; x += cellSize) {
      for (let y = 0; y <= height; y += cellSize) {
        const centerX = x + cellSize / 2;
        const centerY = y + cellSize / 2;

        context.strokeStyle = rgba(primaryColor, 0.055);
        context.lineWidth = 0.75;
        context.strokeRect(x, y, cellSize, cellSize);

        context.beginPath();
        context.moveTo(x - crossLength, y);
        context.lineTo(x + crossLength, y);
        context.moveTo(x, y - crossLength);
        context.lineTo(x, y + crossLength);
        context.strokeStyle = rgba(accentColor, 0.15);
        context.lineWidth = 1;
        context.stroke();

        if (x < width && y < height) {
          context.beginPath();
          context.moveTo(centerX, y + diamondMargin);
          context.lineTo(x + cellSize - diamondMargin, centerY);
          context.lineTo(centerX, y + cellSize - diamondMargin);
          context.lineTo(x + diamondMargin, centerY);
          context.closePath();
          context.strokeStyle = rgba(primaryColor, 0.05);
          context.lineWidth = 0.8;
          context.stroke();

          const cellColumn = Math.floor(x / cellSize);
          const cellRow = Math.floor(y / cellSize);
          if ((cellColumn + cellRow) % 3 === 0) {
            drawCategoryMotif(context, this.template, centerX, centerY, primaryColor);
          } else {
            context.beginPath();
            context.arc(centerX, centerY, 1.2, 0, Math.PI * 2);
            context.fillStyle = rgba(accentColor, 0.22);
            context.fill();
          }
        }
      }
    }
  }
}
