import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthService } from '@auth0/auth0-angular';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-profile',
  imports: [RouterModule],
  templateUrl: './profile.html',
  styleUrl: './profile.css'
})
export class Profile implements OnInit {
  userReviews: any[] = [];
  loading = true;
  username = '';
  avatarInitial = 'U';

  displayReviews = 0;
  displayMovies = 0;
  displayAvgStar = 0;

  posterCache: any = {};

  constructor(
    private auth: AuthService,
    private webService: WebService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.auth.user$.subscribe(user => {
      if (!user) return;
      this.username = user.nickname || user.name || user.email || 'User';
      this.avatarInitial = this.username.charAt(0).toUpperCase();

      this.webService.getUserReviews(this.username).subscribe({
        next: (data: any[]) => {
          this.userReviews = data;
          this.loading = false;
          this.cdr.detectChanges();
          this.animateKPIs();
          this.fetchPosters();
          this.setupObserver();
        },
        error: () => { this.loading = false; this.cdr.detectChanges(); }
      });
    });
  }

  get totalReviews(): number {
    return this.userReviews.reduce((s, m) => s + (m.reviews?.length || 0), 0);
  }

  get moviesReviewed(): number {
    return this.userReviews.length;
  }

  get averageStar(): number {
    const all = this.userReviews.flatMap(m => m.reviews || []);
    if (!all.length) return 0;
    return all.reduce((s: number, r: any) => s + (r.star || 0), 0) / all.length;
  }

  get averageStarDisplay(): string {
    return this.averageStar ? this.averageStar.toFixed(1) : '—';
  }

  get ringCircumference(): number { return 2 * Math.PI * 30; }

  get ringDashOffset(): number {
    const pct = Math.min(this.averageStar / 5, 1);
    return this.ringCircumference * (1 - pct);
  }

  getStars(n: number): number[] {
    return Array(Math.min(Math.max(n || 0, 0), 5)).fill(0);
  }

  private animateKPIs() {
    this.countUp(this.totalReviews, 'displayReviews', 1200);
    this.countUp(this.moviesReviewed, 'displayMovies', 1000);
    this.countUp(Math.round(this.averageStar * 10), 'displayAvgStar', 1400);
  }

  private countUp(target: number, prop: 'displayReviews'|'displayMovies'|'displayAvgStar', duration: number) {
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

  get displayAvgStarFormatted(): string {
    return (this.displayAvgStar / 10).toFixed(1);
  }

  private fetchPosters() {
    for (const entry of this.userReviews) {
      this.webService.getTMDBPoster(entry.title).subscribe({
        next: (res: any) => {
          if (res.results?.[0]?.poster_path) {
            this.posterCache[entry.title] = `https://image.tmdb.org/t/p/w185${res.results[0].poster_path}`;
            this.cdr.detectChanges();
          }
        },
        error: () => {}
      });
    }
  }

  private setupObserver() {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); }
      });
    }, { threshold: 0.1 });
    setTimeout(() => {
      document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));
    }, 150);
  }

  deleteReview(movieId: string, reviewId: string) {
    this.webService.deleteReview(movieId, reviewId).subscribe({
      next: () => {
        this.userReviews = this.userReviews
          .map(m => m.movie_id === movieId
            ? { ...m, reviews: m.reviews.filter((r: any) => (r._id?.$oid || r._id) !== reviewId) }
            : m
          )
          .filter(m => m.reviews.length > 0);
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }
}
