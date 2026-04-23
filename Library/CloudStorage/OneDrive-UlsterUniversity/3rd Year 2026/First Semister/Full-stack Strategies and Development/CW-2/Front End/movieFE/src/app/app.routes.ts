import { Routes } from '@angular/router';
import { Home } from './home/home';
import { Movies } from './movies/movies';
import { Movie } from './movies/movie/movie';
import { Login } from './login/login';
import { Register } from './register/register';
import { Stats } from './stats/stats';
import { Profile } from './profile/profile';
import { Watchlist } from './watchlist/watchlist';
import { authGuard } from './auth.guard';

export const routes: Routes = [
    {path: '', component: Home},
    {path: 'movies', component: Movies},
    {path: 'movies/:title', component: Movie},
    {path: 'login', component: Login},
    {path: 'register', component: Register},
    {path: 'stats', component: Stats, canActivate: [authGuard]},
    {path: 'profile', component: Profile, canActivate: [authGuard]},
    {path: 'watchlist', component: Watchlist, canActivate: [authGuard]}
];
