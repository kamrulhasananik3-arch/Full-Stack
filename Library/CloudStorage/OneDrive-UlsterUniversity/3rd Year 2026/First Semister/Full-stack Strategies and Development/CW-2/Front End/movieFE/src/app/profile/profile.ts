import { Component, ChangeDetectorRef } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-profile',
  imports: [RouterModule],
  templateUrl: './profile.html',
  styleUrl: './profile.css'
})
export class Profile {
  userReviews: any[] = [];
  loading = true;
  username = '';

  constructor(
    protected webService: WebService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    if (!this.webService.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    this.username = this.webService.getUsername();
    this.webService.getUserReviews(this.username).subscribe({
      next: (data: any[]) => {
        this.userReviews = data;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  get totalReviews(): number {
    return this.userReviews.reduce((sum, m) => sum + (m.reviews?.length || 0), 0);
  }

  get averageStar(): string {
    const all = this.userReviews.flatMap(m => m.reviews || []);
    if (!all.length) return '—';
    return (all.reduce((s, r) => s + (r.star || 0), 0) / all.length).toFixed(1);
  }

  getStars(n: number): number[] {
    return Array(Math.min(Math.max(n || 0, 0), 5)).fill(0);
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
