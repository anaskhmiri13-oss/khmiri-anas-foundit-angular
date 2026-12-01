import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CreateReportPayload,
  Report,
  ReportPage,
  ReportQuery,
} from '../shared/models/report.model';

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports`;

  list(query: ReportQuery = {}): Observable<ReportPage> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (query.q) params = params.set('q', query.q);
    if (query.type) params = params.set('type', query.type);
    if (query.categoryId) params = params.set('categoryId', query.categoryId);
    if (query.country) params = params.set('country', query.country);
    if (query.city) params = params.set('city', query.city);

    return this.http.get<ReportPage>(this.baseUrl, { params });
  }

  get(id: string): Observable<Report> {
    return this.http
      .get<{ report: Report }>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(map((response) => response.report));
  }

  create(payload: CreateReportPayload): Observable<Report> {
    return this.http
      .post<{ report: Report }>(this.baseUrl, payload)
      .pipe(map((response) => response.report));
  }
}
