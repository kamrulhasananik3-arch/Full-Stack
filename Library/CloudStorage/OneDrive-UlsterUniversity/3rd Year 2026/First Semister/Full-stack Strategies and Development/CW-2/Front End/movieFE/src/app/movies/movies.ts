import { Component, ChangeDetectorRef } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { UpperCasePipe } from '@angular/common';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-movies',
  imports: [RouterModule, FormsModule, UpperCasePipe],
  templateUrl: './movies.html',
  styleUrl: './movies.css',
})
export class Movies {
  movies_list: any = [];
  page: number = 1;
  total_pages: number = 1;
  genre_filter: string = '';
  year_filter: string = '';
  title_filter: string = '';
  language_filter: string = '';
  loading: boolean = true;
  posters: any = {};
  suggestions: string[] = [];
  showSuggestions: boolean = false;

  genres: string[] = ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Drama', 'Fantasy', 'Horror', 'Romance', 'Sci-Fi', 'Thriller', 'War', 'Western'];
  languages: string[] = ['en', 'fr', 'zh', 'ko', 'ja', 'es', 'hi', 'it', 'ru', 'de', 'pt', 'th', 'bn', 'ar', 'tr', 'pl', 'sv', 'da', 'nl', 'fi', 'no', 'id', 'tl', 'ml', 'te', 'ta', 'fa', 'uk', 'cs', 'hu'];
  showGenreSuggestions: boolean = false;
  showLanguageSuggestions: boolean = false;
  filteredGenres: string[] = [];
  filteredLanguages: string[] = [];

  constructor(protected webService: WebService, private cdr: ChangeDetectorRef) { }

  ngOnInit() {
    this.loadMovies();
  }

  loadMovies() {
    this.loading = true;
    this.webService.getMovies(this.page, this.genre_filter, this.year_filter, this.title_filter, this.language_filter)
      .subscribe({
        next: (response: any) => {
          this.movies_list = response.movies || response;
          this.total_pages = Math.ceil(response.total / (response.per_page || 20)) || 1;
          this.loading = false;
          this.cdr.detectChanges();
          this.fetchPosters();
        },
        error: (err: any) => {
          console.error('Failed to load movies:', err);
          this.loading = false;
          this.cdr.detectChanges();
        }
      });
  }

  nextPage() {
    if (this.page < this.total_pages) {
      this.page++;
      this.loadMovies();
    }
  }

  previousPage() {
    if (this.page > 1) {
      this.page--;
      this.loadMovies();
    }
  }

  applyFilter() {
    this.page = 1;
    this.loadMovies();
  }

  fetchPosters() {
    for (const movie of this.movies_list) {
      this.webService.getTMDBPoster(movie.title).subscribe({
        next: (res: any) => {
          if (res.results?.[0]?.poster_path) {
            this.posters[movie.title] = `https://image.tmdb.org/t/p/w500${res.results[0].poster_path}`;
            this.cdr.detectChanges();
          }
        },
        error: () => {}
      });
    }
  }

  onTitleInput() {
    if (this.title_filter.length >= 2) {
      this.webService.searchMovies(this.title_filter).subscribe((results: string[]) => {
        this.suggestions = results;
        this.showSuggestions = true;
        this.cdr.detectChanges();
      });
    } else {
      this.suggestions = [];
      this.showSuggestions = false;
    }
  }

  selectSuggestion(title: string) {
    this.title_filter = title;
    this.suggestions = [];
    this.showSuggestions = false;
    this.page = 1;
    this.loadMovies();
  }

  onGenreInput() {
    this.filteredGenres = this.genres.filter(g =>
      g.toLowerCase().startsWith(this.genre_filter.toLowerCase())
    );
    this.showGenreSuggestions = this.genre_filter.length > 0 && this.filteredGenres.length > 0;
  }

  onLanguageInput() {
    this.filteredLanguages = this.languages.filter(l =>
      l.toLowerCase().startsWith(this.language_filter.toLowerCase())
    );
    this.showLanguageSuggestions = this.language_filter.length > 0 && this.filteredLanguages.length > 0;
  }

  selectGenre(genre: string) {
    this.genre_filter = genre;
    this.showGenreSuggestions = false;
    this.page = 1;
    this.loadMovies();
  }

  selectLanguage(lang: string) {
    this.language_filter = lang;
    this.showLanguageSuggestions = false;
    this.page = 1;
    this.loadMovies();
  }

  toggleWatchlist(movie: any, event: Event) {
    event.stopPropagation();
    if (this.webService.isInWatchlist(movie.title)) {
      this.webService.removeFromWatchlist(movie.title);
    } else {
      this.webService.addToWatchlist({
        title: movie.title,
        poster: this.posters[movie.title] || '',
        vote_average: movie.vote_average
      });
    }
    this.cdr.detectChanges();
  }

  isInWatchlist(title: string): boolean {
    return this.webService.isInWatchlist(title);
  }

  clearFilter() {
    this.genre_filter = '';
    this.year_filter = '';
    this.title_filter = '';
    this.language_filter = '';
    this.suggestions = [];
    this.showSuggestions = false;
    this.filteredGenres = [];
    this.filteredLanguages = [];
    this.showGenreSuggestions = false;
    this.showLanguageSuggestions = false;
    this.page = 1;
    this.loadMovies();
  }
}