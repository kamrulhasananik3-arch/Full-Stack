import { Component, ChangeDetectorRef } from '@angular/core';
import { RouterModule } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { WebService } from '../service/web-service';

@Component({
  selector: 'app-stats',
  imports: [RouterModule, DecimalPipe],
  templateUrl: './stats.html',
  styleUrl: './stats.css',
})
export class Stats {
  stats: any = null;
  loading: boolean = true;

  constructor(protected webService: WebService, private cdr: ChangeDetectorRef) { }

  ngOnInit() {
    this.webService.getStats().subscribe({
      next: (response: any) => {
        this.stats = response;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Failed to load stats:', err);
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }
}
