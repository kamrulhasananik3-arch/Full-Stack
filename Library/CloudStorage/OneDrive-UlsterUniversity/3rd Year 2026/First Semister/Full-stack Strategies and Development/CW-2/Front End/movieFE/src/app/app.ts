import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Navigation } from './navigation/navigation';
import { AuthService } from '@auth0/auth0-angular';
import { WebService } from './service/web-service';
import { ThemeService } from './service/theme.service';
import { filter, take } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navigation],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  title = 'MovieFE';

  constructor(private auth: AuthService, private webService: WebService, private theme: ThemeService) {}

  ngOnInit() {
    this.auth.user$.pipe(
      filter(user => !!user),
      take(1)
    ).subscribe(user => {
      this.webService.syncAuth0User({
        user_id: user!.sub!,
        email: user!.email ?? '',
        username: user!.nickname ?? user!.name ?? user!.email ?? '',
      }).subscribe();
    });
  }
}
