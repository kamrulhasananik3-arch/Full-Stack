import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-login',
  imports: [RouterModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  username: string = '';
  password: string = '';
  error_message: string = '';
  shaking: boolean = false;

  constructor(protected webService: WebService,
              private router: Router) { }

  ngOnInit() {
    if (this.webService.isLoggedIn()) {
      this.router.navigate(['/']);
    }
  }

  onSubmit() {
    this.error_message = '';
    if (!this.username || !this.password) {
      this.error_message = 'Username and password are required.';
      this.triggerShake();
      return;
    }
    this.webService.login({ username: this.username, password: this.password })
      .subscribe({
        next: (response: any) => {
          localStorage.setItem('access_token', response.access_token);
          localStorage.setItem('username', this.username);
          this.router.navigate(['/']);
        },
        error: (err) => {
          this.error_message = err.error?.message || 'Invalid username or password.';
          this.triggerShake();
        }
      });
  }

  private triggerShake() {
    this.shaking = true;
    setTimeout(() => this.shaking = false, 600);
  }
}
