import { Component } from '@angular/core';
import { AuthService } from '@auth0/auth0-angular';

@Component({
  selector: 'app-login',
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  constructor(private auth: AuthService) {}

  signIn() {
    this.auth.loginWithRedirect();
  }

  signUp() {
    this.auth.loginWithRedirect({ authorizationParams: { screen_hint: 'signup' } });
  }
}
