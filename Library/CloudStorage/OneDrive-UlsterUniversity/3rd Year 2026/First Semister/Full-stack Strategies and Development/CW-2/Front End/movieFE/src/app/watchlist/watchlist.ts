import { Component, ChangeDetectorRef } from '@angular/core';
import { RouterModule } from '@angular/router';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-watchlist',
  imports: [RouterModule],
  templateUrl: './watchlist.html',
  styleUrl: './watchlist.css'
})
export class Watchlist {
  movies: any[] = [];
  posters: any = {};

  constructor(protected webService: WebService, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.movies = this.webService.getWatchlist();
    this.fetchPosters();
  }

  fetchPosters() {
    for (const m of this.movies) {
      if (m.poster) {
        this.posters[m.title] = m.poster;
      } else {
        this.webService.getTMDBPoster(m.title).subscribe({
          next: (res: any) => {
            if (res.results?.[0]?.poster_path) {
              this.posters[m.title] = `https://image.tmdb.org/t/p/w500${res.results[0].poster_path}`;
              this.cdr.detectChanges();
            }
          },
          error: () => {}
        });
      }
    }
  }

  remove(title: string) {
    this.webService.removeFromWatchlist(title);
    this.movies = this.webService.getWatchlist();
    this.cdr.detectChanges();
  }
}
