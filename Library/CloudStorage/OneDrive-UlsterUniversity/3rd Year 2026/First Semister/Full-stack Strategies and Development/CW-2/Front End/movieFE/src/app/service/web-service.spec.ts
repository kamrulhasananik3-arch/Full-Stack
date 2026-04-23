import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { WebService } from './web-service';

describe('WebService', () => {
  let service: WebService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        WebService,
        provideHttpClient(),
        provideHttpClientTesting(),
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

  it('login() should make POST request with credentials', () => {
    const creds = { username: 'testuser', password: 'pass123' };
    service.login(creds).subscribe();
    const req = httpMock.expectOne(r => r.url.includes('/login'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(creds);
    req.flush({ access_token: 'fake-token' });
  });

  it('isLoggedIn() should return false when no token in localStorage', () => {
    localStorage.removeItem('access_token');
    expect(service.isLoggedIn()).toBe(false);
  });

  it('isLoggedIn() should return true when token exists in localStorage', () => {
    localStorage.setItem('access_token', 'fake-token');
    expect(service.isLoggedIn()).toBe(true);
  });

  it('getStats() should make GET request to /movies/stats', () => {
    service.getStats().subscribe();
    const req = httpMock.expectOne(r => r.url.includes('/movies/stats'));
    expect(req.request.method).toBe('GET');
    req.flush({ total_movies: 9999 });
  });

  it('register() should make POST request with user data', () => {
    const userData = { username: 'newuser', password: 'pass123' };
    service.register(userData).subscribe();
    const req = httpMock.expectOne(r => r.url.includes('/register'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(userData);
    req.flush({ message: 'User created' });
  });
});
