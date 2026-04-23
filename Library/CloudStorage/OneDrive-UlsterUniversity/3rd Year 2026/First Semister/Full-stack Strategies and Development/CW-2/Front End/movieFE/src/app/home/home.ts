import { Component, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { RouterModule } from '@angular/router';
import { DecimalPipe, UpperCasePipe } from '@angular/common';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-home',
  imports: [RouterModule, DecimalPipe, UpperCasePipe],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnDestroy {
  stats: any = null;
  heroFilms: any[] = [];
  trendingMovies: any[] = [];
  trendingPosters: any = {};
  currentIndex = 0;
  private timer: any = null;

  private readonly HERO_TITLES = [
    'Titanic', 'The Dark Knight', 'Inception', 'Interstellar',
    'Avengers: Endgame', 'The Godfather', 'Pulp Fiction',
    'Gladiator', 'The Matrix', 'Forrest Gump'
  ];

  private readonly GENRE_MAP: any = {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
    80: 'Crime', 18: 'Drama', 10751: 'Family', 14: 'Fantasy',
    27: 'Horror', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
    53: 'Thriller', 10752: 'War', 37: 'Western'
  };

  constructor(protected webService: WebService, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.webService.getStats().subscribe({
      next: (res: any) => { this.stats = res; this.cdr.detectChanges(); },
      error: () => {}
    });

    const films: any[] = new Array(this.HERO_TITLES.length).fill(null);
    let loaded = 0;

    this.HERO_TITLES.forEach((title, i) => {
      this.webService.getTMDBPoster(title).subscribe({
        next: (res: any) => {
          const r = res.results?.[0];
          if (r) {
            films[i] = {
              title: r.title || title,
              localTitle: title,
              vote_average: r.vote_average ? (+r.vote_average).toFixed(1) : 'N/A',
              year: r.release_date?.substring(0, 4) || '',
              overview: r.overview ? r.overview.substring(0, 200) + (r.overview.length > 200 ? '…' : '') : '',
              original_language: (r.original_language || '').toUpperCase(),
              genres: (r.genre_ids || []).slice(0, 3).map((id: number) => this.GENRE_MAP[id]).filter(Boolean),
              backdrop: r.backdrop_path ? `https://image.tmdb.org/t/p/original${r.backdrop_path}` : '',
            };
          }
          loaded++;
          if (loaded === this.HERO_TITLES.length) {
            this.heroFilms = films.filter(Boolean);
            this.cdr.detectChanges();
            if (this.heroFilms.length > 1 && !this.timer) this.startCarousel();
          }
        },
        error: () => { loaded++; }
      });
    });

    this.webService.getMovies(1, '', '').subscribe({
      next: (res: any) => {
        this.trendingMovies = res.movies || res;
        this.cdr.detectChanges();
        for (const movie of this.trendingMovies) {
          this.webService.getTMDBPoster(movie.title).subscribe({
            next: (r: any) => {
              if (r.results?.[0]?.poster_path) {
                this.trendingPosters[movie.title] = `https://image.tmdb.org/t/p/w342${r.results[0].poster_path}`;
                this.cdr.detectChanges();
              }
            },
            error: () => {}
          });
        }
      },
      error: () => {}
    });
  }

  startCarousel() {
    this.timer = setInterval(() => {
      this.currentIndex = (this.currentIndex + 1) % this.heroFilms.length;
      this.cdr.detectChanges();
    }, 4000);
  }

  goToSlide(i: number) {
    this.currentIndex = i;
    clearInterval(this.timer);
    this.startCarousel();
    this.cdr.detectChanges();
  }

  get currentFilm() {
    return this.heroFilms[this.currentIndex];
  }

  ngOnDestroy() { clearInterval(this.timer); }
}
