import { Component, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { UpperCasePipe } from '@angular/common';
import { WebService } from '../../service/web-service';

@Component({
  selector: 'app-movie',
  imports: [RouterModule, FormsModule, UpperCasePipe],
  templateUrl: './movie.html',
  styleUrl: './movie.css',
})
export class Movie {
  movie: any = null;
  reviews: any = [];
  movie_id: string = '';
  poster: string = '';
  backdrop: string = '';

  username: string = '';
  review_text: string = '';
  star: number = 5;

  rating: number = 5;
  rating_review: string = '';

  review_error: string = '';
  rating_error: string = '';
  review_success: string = '';
  rating_success: string = '';
  loading: boolean = true;

  editingReviewId: string = '';
  editText: string = '';
  editStar: number = 5;
  edit_error: string = '';

  constructor(protected webService: WebService,
              protected route: ActivatedRoute,
              private cdr: ChangeDetectorRef) { }

  ngOnInit() {
    const title = this.route.snapshot.paramMap.get('title');
    this.webService.getMovie(title!).subscribe({
      next: (response: any) => {
        this.movie = response.movie || response;
        this.movie_id = this.movie._id?.$oid || this.movie._id || '';
        this.loading = false;
        this.cdr.detectChanges();
        if (this.movie_id) {
          this.loadReviews();
        }
        this.webService.getTMDBPoster(this.movie.title).subscribe({
          next: (res: any) => {
            const r = res.results?.[0];
            if (r?.poster_path) {
              this.poster = `https://image.tmdb.org/t/p/w500${r.poster_path}`;
            }
            if (r?.backdrop_path) {
              this.backdrop = `https://image.tmdb.org/t/p/w1280${r.backdrop_path}`;
            }
            this.cdr.detectChanges();
          },
          error: () => {}
        });
      },
      error: (err: any) => {
        console.error('Failed to load movie:', err);
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  loadReviews() {
    this.webService.getReviews(this.movie_id).subscribe({
      next: (response: any) => {
        this.reviews = response;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Failed to load reviews:', err);
      }
    });
  }

  submitReview() {
    this.review_error = '';
    this.review_success = '';
    if (!this.username || !this.review_text) {
      this.review_error = 'Username and review are required.';
      return;
    }
    const data = { username: this.username, review: this.review_text, star: this.star };
    this.webService.addReview(this.movie_id, data).subscribe({
      next: () => {
        this.review_success = 'Review added successfully!';
        this.username = '';
        this.review_text = '';
        this.star = 5;
        this.loadReviews();
      },
      error: (err) => {
        this.review_error = err.error?.message || 'Failed to add review.';
      }
    });
  }

  submitRating() {
    this.rating_error = '';
    this.rating_success = '';
    if (!this.rating || this.rating < 1 || this.rating > 10) {
      this.rating_error = 'Rating must be between 1 and 10.';
      return;
    }
    const data = { movie_id: this.movie_id, rating: this.rating, review_text: this.rating_review };
    this.webService.addRating(data).subscribe({
      next: () => {
        this.rating_success = 'Rating submitted!';
        this.rating = 5;
        this.rating_review = '';
        this.loadReviews();
      },
      error: (err) => {
        this.rating_error = err.error?.message || 'Failed to submit rating. Please log in.';
      }
    });
  }

  deleteReview(reviewId: string) {
    this.webService.deleteRating(reviewId).subscribe({
      next: () => {
        this.loadReviews();
      },
      error: (err) => {
        console.error('Delete failed:', err);
      }
    });
  }

  startEdit(review: any) {
    const id = review._id?.$oid || review._id || '';
    this.editingReviewId = id;
    this.editText = review.review;
    this.editStar = review.star;
    this.edit_error = '';
  }

  cancelEdit() {
    this.editingReviewId = '';
    this.editText = '';
    this.editStar = 5;
    this.edit_error = '';
  }

  saveEdit() {
    this.edit_error = '';
    if (!this.editText) { this.edit_error = 'Review text cannot be empty.'; return; }
    this.webService.editReview(this.movie_id, this.editingReviewId, { review: this.editText, star: this.editStar })
      .subscribe({
        next: () => {
          this.cancelEdit();
          this.loadReviews();
        },
        error: (err) => { this.edit_error = err.error?.error || 'Failed to update review.'; }
      });
  }

  isOwner(reviewUsername: string) {
    return this.webService.isLoggedIn() && this.webService.getUsername() === reviewUsername;
  }

  getStars(count: number): number[] {
    return Array(Math.min(Math.max(count, 0), 5)).fill(0);
  }

  toggleWatchlist() {
    if (!this.movie) return;
    if (this.webService.isInWatchlist(this.movie.title)) {
      this.webService.removeFromWatchlist(this.movie.title);
    } else {
      this.webService.addToWatchlist({
        title: this.movie.title,
        poster: this.poster,
        vote_average: this.movie.vote_average
      });
    }
    this.cdr.detectChanges();
  }

  isInWatchlist(): boolean {
    return this.movie ? this.webService.isInWatchlist(this.movie.title) : false;
  }
}