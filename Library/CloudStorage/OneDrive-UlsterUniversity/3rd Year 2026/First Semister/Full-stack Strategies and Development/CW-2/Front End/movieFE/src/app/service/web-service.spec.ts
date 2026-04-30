import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { WebService } from './web-service';
import { AuthService } from '@auth0/auth0-angular';
import { of } from 'rxjs';

const authServiceMock = {
  getAccessTokenSilently: () => of('fake-token'),
  isAuthenticated$: of(false),
  user$: of(null),
};

describe('WebService', () => {
  let service: WebService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        WebService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authServiceMock },
      ],
    });
    service = TestBed.inject(WebService);
    httpMock = TestBed.inject(HttpTestingController);
    localStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('getMovies() should make GET request to /movies with page and per_page params', () => {
    service.getMovies(1).subscribe();
    const req = httpMock.expectOne(r => r.url.includes('/movies') && r.method === 'GET');
    expect(req.request.urlWithParams).toContain('page=1');
    expect(req.request.urlWithParams).toContain('per_page=20');
    req.flush({ movies: [], total: 0, page: 1, per_page: 20 });
  });

  it('getMovies() should append genre filter when provided', () => {
    service.getMovies(1, 'Action').subscribe();
    const req = httpMock.expectOne(r => r.url.includes('/movies'));
    expect(req.request.urlWithParams).toContain('genre=Action');
    req.flush({ movies: [], total: 0 });
  });

  it('getMovie() should make GET request with encoded title', () => {
    service.getMovie('The Dark Knight').subscribe();
    const req = httpMock.expectOne(r => r.url.includes('The%20Dark%20Knight'));
    expect(req.request.method).toBe('GET');
    req.flush({ title: 'The Dark Knight' });
  });

  it('getStats() should make GET request to /movies/stats', () => {
    service.getStats().subscribe();
    const req = httpMock.expectOne(r => r.url.includes('/movies/stats'));
    expect(req.request.method).toBe('GET');
    req.flush({ total_movies: 9999 });
  });

  it('addReview() should make POST request with review data', () => {
    const data = { username: 'alice', review: 'Great film!', star: 5 };
    service.addReview('abc123', data).subscribe();
    const req = httpMock.expectOne(r => r.url.includes('/review') && r.method === 'POST');
    expect(req.request.body).toEqual(data);
    req.flush({ message: 'Review added' });
  });

  it('editReview() should make PUT request with updated data', () => {
    const data = { review: 'Updated review', star: 4 };
    service.editReview('movieId', 'reviewId', data).subscribe();
    const req = httpMock.expectOne(r => r.method === 'PUT');
    expect(req.request.body).toEqual(data);
    req.flush({ message: 'Updated' });
  });

  it('addToWatchlist() and getWatchlist() should persist to localStorage', () => {
    const movie = { title: 'Inception', poster: '', vote_average: 8.8 };
    service.addToWatchlist(movie);
    const list = service.getWatchlist();
    expect(list.length).toBe(1);
    expect(list[0].title).toBe('Inception');
  });

  it('removeFromWatchlist() should remove the correct movie', () => {
    service.addToWatchlist({ title: 'Inception', poster: '', vote_average: 8.8 });
    service.addToWatchlist({ title: 'Dune', poster: '', vote_average: 8.0 });
    service.removeFromWatchlist('Inception');
    const list = service.getWatchlist();
    expect(list.length).toBe(1);
    expect(list[0].title).toBe('Dune');
  });
});
