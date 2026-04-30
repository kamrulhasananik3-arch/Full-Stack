import {
  Component, ChangeDetectorRef, AfterViewInit,
  ViewChild, ElementRef, OnDestroy, OnInit
} from '@angular/core';
import { RouterModule } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { Chart, registerables } from 'chart.js';
import { WebService } from '../service/web-service';

Chart.register(...registerables);

@Component({
  selector: 'app-stats',
  imports: [RouterModule, DecimalPipe],
  templateUrl: './stats.html',
  styleUrl: './stats.css',
})
export class Stats implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('genreChartCanvas') genreChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('langChartCanvas')  langChartRef!: ElementRef<HTMLCanvasElement>;

  stats: any = null;
  decadeData: any[] = [];
  loading = true;
  private genreChart: Chart | null = null;
  private langChart: Chart | null = null;
  private dataLoaded = false;
  private viewReady = false;

  displayTotal = 0;
  displayGenres = 0;
  displayLanguages = 0;
  displayAvgRating = 0;

  topMoviePosters: any = {};

  constructor(private webService: WebService, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.webService.getStats().subscribe({
      next: (res: any) => {
        this.stats = res;
        this.loading = false;
        this.cdr.detectChanges();
        this.fetchTopPosters();
        this.animateKPIs();
        this.setupIntersectionObserver();
        this.dataLoaded = true;
        this.tryRenderCharts();
      },
      error: () => { this.loading = false; this.cdr.detectChanges(); }
    });

    this.webService.getMoviesByDecade().subscribe({
      next: (res: any[]) => { this.decadeData = res; this.cdr.detectChanges(); },
      error: () => {}
    });
  }

  ngAfterViewInit() {
    this.viewReady = true;
    this.tryRenderCharts();
  }

  private tryRenderCharts() {
    if (this.dataLoaded && this.viewReady) {
      setTimeout(() => this.renderCharts(), 80);
    }
  }

  private fetchTopPosters() {
    if (!this.stats?.top_5_by_popularity) return;
    for (const movie of this.stats.top_5_by_popularity) {
      this.webService.getTMDBPoster(movie.title).subscribe({
        next: (res: any) => {
          if (res.results?.[0]?.poster_path) {
            this.topMoviePosters[movie.title] = `https://image.tmdb.org/t/p/w500${res.results[0].poster_path}`;
            this.cdr.detectChanges();
          }
        },
        error: () => {}
      });
    }
  }

  private animateKPIs() {
    if (!this.stats) return;
    this.countUp(this.stats.total_movies || 0, 'displayTotal', 1800);
    this.countUp(this.stats.movies_by_genre?.length || 0, 'displayGenres', 1200);
    this.countUp(this.stats.movies_by_language?.length || 0, 'displayLanguages', 1400);
    this.countUp(Math.round((this.stats.overall_avg_vote || 0) * 10), 'displayAvgRating', 1600);
  }

  private countUp(target: number, prop: 'displayTotal'|'displayGenres'|'displayLanguages'|'displayAvgRating', duration: number) {
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      (this as any)[prop] = Math.round(ease * target);
      this.cdr.detectChanges();
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  get avgRatingDisplay(): string {
    return (this.displayAvgRating / 10).toFixed(1);
  }

  private setupIntersectionObserver() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });

    setTimeout(() => {
      document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));
    }, 200);
  }

  private renderCharts() {
    this.renderGenreChart();
    this.renderLangChart();
  }

  private renderGenreChart() {
    if (!this.stats?.movies_by_genre || !this.genreChartRef?.nativeElement) return;
    this.genreChart?.destroy();
    const top10 = this.stats.movies_by_genre.slice(0, 10);
    const palette = [
      '#1a98ff','#00d4e8','#a855f7','#f5c518','#22d3ee',
      '#0ea5e9','#6366f1','#10b981','#f59e0b','#ec4899'
    ];
    this.genreChart = new Chart(this.genreChartRef.nativeElement, {
      type: 'doughnut',
      data: {
        labels: top10.map((g: any) => g._id),
        datasets: [{
          data: top10.map((g: any) => g.movie_count),
          backgroundColor: palette,
          borderColor: '#0d1b2a',
          borderWidth: 3,
          hoverBorderWidth: 0,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        animation: { animateRotate: true, duration: 1200 },
        plugins: {
          legend: {
            position: 'right',
            labels: {
              color: '#8b9ab0',
              font: { size: 11, family: 'Inter' },
              padding: 14,
              boxWidth: 12,
              boxHeight: 12,
            }
          },
          tooltip: {
            backgroundColor: '#0d1b2a',
            borderColor: 'rgba(26,152,255,0.3)',
            borderWidth: 1,
            titleColor: '#fff',
            bodyColor: '#8b9ab0',
            padding: 12,
          }
        }
      }
    });
  }

  private renderLangChart() {
    if (!this.stats?.movies_by_language || !this.langChartRef?.nativeElement) return;
    this.langChart?.destroy();
    const top10 = this.stats.movies_by_language.slice(0, 10);
    this.langChart = new Chart(this.langChartRef.nativeElement, {
      type: 'bar',
      data: {
        labels: top10.map((l: any) => l._id?.toUpperCase() || l._id),
        datasets: [{
          label: 'Movies',
          data: top10.map((l: any) => l.count),
          backgroundColor: top10.map((_: any, i: number) =>
            `rgba(26,152,255,${1 - i * 0.07})`
          ),
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 1200 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0d1b2a',
            borderColor: 'rgba(26,152,255,0.3)',
            borderWidth: 1,
            titleColor: '#fff',
            bodyColor: '#8b9ab0',
            padding: 12,
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#8b9ab0', font: { size: 11 } },
            border: { display: false }
          },
          y: {
            grid: { display: false },
            ticks: { color: '#8b9ab0', font: { size: 12 } },
            border: { display: false }
          }
        }
      }
    });
  }

  getMaxDecadeCount(): number {
    return Math.max(...this.decadeData.map(d => d.count), 1);
  }

  getRankClass(i: number): string {
    if (i === 0) return 'gold';
    if (i === 1) return 'silver';
    if (i === 2) return 'bronze';
    return 'default';
  }

  getMaxGenreCount(): number {
    return this.stats?.movies_by_genre?.[0]?.movie_count || 1;
  }

  ngOnDestroy() {
    this.genreChart?.destroy();
    this.langChart?.destroy();
  }
}
