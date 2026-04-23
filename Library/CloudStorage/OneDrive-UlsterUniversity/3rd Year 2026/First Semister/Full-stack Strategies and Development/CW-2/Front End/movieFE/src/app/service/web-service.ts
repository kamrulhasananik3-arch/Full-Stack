import { Injectable } from "@angular/core";
import { HttpClient, HttpHeaders } from "@angular/common/http";

@Injectable({
  providedIn: "root",
})
export class WebService {
  private API_URL = 'http://localhost:5003';

  constructor(private http: HttpClient) { }

  getMovies(page: number, genre = '', year = '', title = '', language = '') {
    let url = `${this.API_URL}/movies?page=${page}&per_page=20`;
    if (genre) url += `&genre=${encodeURIComponent(genre)}`;
    if (year) url += `&year=${year}`;
    if (title) url += `&title=${encodeURIComponent(title)}`;
    if (language) url += `&language=${encodeURIComponent(language)}`;
    return this.http.get<any>(url);
  }

  searchMovies(q: string) {
    return this.http.get<string[]>(`${this.API_URL}/movies/search?q=${encodeURIComponent(q)}`);
  }

  getMovie(title: string) {
    return this.http.get<any>(`${this.API_URL}/movies/${encodeURIComponent(title)}`);
  }

  getStats() {
    return this.http.get<any>(`${this.API_URL}/movies/stats`);
  }

  getReviews(movieId: string) {
    return this.http.get<any>(`${this.API_URL}/api/movies/${movieId}/review`);
  }

  addReview(movieId: string, reviewData: any) {
    return this.http.post<any>(`${this.API_URL}/api/movies/${movieId}/review`, reviewData);
  }

  editReview(movieId: string, reviewId: string, data: any) {
    return this.http.put<any>(`${this.API_URL}/api/movies/${movieId}/review/${reviewId}`, data);
  }

  addRating(ratingData: any) {
    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });
    return this.http.post<any>(`${this.API_URL}/ratings`, ratingData, { headers });
  }

  deleteRating(ratingId: string) {
    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });
    return this.http.delete<any>(`${this.API_URL}/ratings/${ratingId}`, { headers });
  }

  register(userData: any) {
    return this.http.post<any>(`${this.API_URL}/register`, userData);
  }

  login(credentials: any) {
    return this.http.post<any>(`${this.API_URL}/login`, credentials);
  }

  getTMDBPoster(title: string) {
    return this.http.get<any>(
      `https://api.themoviedb.org/3/search/movie?api_key=74580256dd786b6d9ef23c3b14cceb79&query=${encodeURIComponent(title)}`
    );
  }

  isLoggedIn() {
    return !!localStorage.getItem('access_token');
  }

  getUsername() {
    return localStorage.getItem('username') || '';
  }

  logout() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('username');
  }

  getUserReviews(username: string) {
    return this.http.get<any[]>(`${this.API_URL}/api/reviews/user/${encodeURIComponent(username)}`);
  }

  deleteReview(movieId: string, reviewId: string) {
    const token = localStorage.getItem('access_token');
    const headers = new HttpHeaders({ 'Authorization': `Bearer ${token}` });
    return this.http.delete<any>(`${this.API_URL}/api/movies/${movieId}/review/${reviewId}`, { headers });
  }

  addToWatchlist(movie: any) {
    const watchlist = this.getWatchlist();
    if (!watchlist.find((m: any) => m.title === movie.title)) {
      watchlist.push({ title: movie.title, poster: movie.poster || '', vote_average: movie.vote_average });
      localStorage.setItem('watchlist', JSON.stringify(watchlist));
    }
  }

  removeFromWatchlist(title: string) {
    const watchlist = this.getWatchlist().filter((m: any) => m.title !== title);
    localStorage.setItem('watchlist', JSON.stringify(watchlist));
  }

  getWatchlist(): any[] {
    return JSON.parse(localStorage.getItem('watchlist') || '[]');
  }

  isInWatchlist(title: string): boolean {
    return this.getWatchlist().some((m: any) => m.title === title);
  }
}
