import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-register',
  providers: [WebService],
  imports: [RouterModule, FormsModule],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  username: string = '';
  password: string = '';
  confirm_password: string = '';
  error_message: string = '';
  success_message: string = '';

  constructor(protected webService: WebService,
              private router: Router) { }

  ngOnInit() {
    if (this.webService.isLoggedIn()) {
      this.router.navigate(['/']);
    }
  }

  onSubmit() {
    this.error_message = '';
    this.success_message = '';
    if (!this.username || !this.password) {
      this.error_message = 'Username and password are required.';
      return;
    }
    if (this.password !== this.confirm_password) {
      this.error_message = 'Passwords do not match.';
      return;
    }
    if (this.password.length < 6) {
      this.error_message = 'Password must be at least 6 characters.';
      return;
    }
    this.webService.register({ username: this.username, password: this.password })
      .subscribe({
        next: () => {
          this.success_message = 'Account created! Redirecting to login...';
          setTimeout(() => this.router.navigate(['/login']), 1500);
        },
        error: (err) => {
          this.error_message = err.error?.message || 'Registration failed. Username may already exist.';
        }
      });
  }
}
