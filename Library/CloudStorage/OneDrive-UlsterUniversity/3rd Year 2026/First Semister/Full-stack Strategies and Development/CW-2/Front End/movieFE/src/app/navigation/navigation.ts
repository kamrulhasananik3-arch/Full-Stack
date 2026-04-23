import { Component } from '@angular/core';
import { RouterModule, Router } from '@angular/router';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-navigation',
  imports: [RouterModule],
  templateUrl: './navigation.html',
  styleUrl: './navigation.css',
})
export class Navigation {
  constructor(protected webService: WebService,
              private router: Router) { }

  logout() {
    this.webService.logout();
    this.router.navigate(['/']);
  }

  getWatchlistCount(): number {
    return this.webService.getWatchlist().length;
  }
}
