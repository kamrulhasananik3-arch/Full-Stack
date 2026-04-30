import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AsyncPipe } from '@angular/common';
import { AuthService } from '@auth0/auth0-angular';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-navigation',
  imports: [RouterModule, AsyncPipe],
  templateUrl: './navigation.html',
  styleUrl: './navigation.css',
})
export class Navigation {
  constructor(
    protected auth: AuthService,
    protected webService: WebService
  ) {}

  login() {
    this.auth.loginWithRedirect();
  }

  logout() {
    this.auth.logout({ logoutParams: { returnTo: window.location.origin } });
  }

  getWatchlistCount(): number {
    return this.webService.getWatchlist().length;
  }
}
