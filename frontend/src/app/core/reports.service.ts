import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CreateReportPayload,
  MyReportsQuery,
  Report,
  ReportPage,
  ReportQuery,
  UpdateReportPayload,
} from '../shared/models/report.model';

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports`;

  private buildQueryParams(query: MyReportsQuery): HttpParams {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (query.q) params = params.set('q', query.q);
    if (query.type) params = params.set('type', query.type);
    if (query.categoryId) params = params.set('categoryId', query.categoryId);
    if (query.country) params = params.set('country', query.country);
    if (query.city) params = params.set('city', query.city);
    if (query.dateFrom) params = params.set('dateFrom', query.dateFrom);
    if (query.dateTo) params = params.set('dateTo', query.dateTo);
    if (query.sortBy) params = params.set('sortBy', query.sortBy);
    if (query.sortOrder) params = params.set('sortOrder', query.sortOrder);
    if (query.moderationStatus) {
      params = params.set('moderationStatus', query.moderationStatus);
    }
    if (query.resolutionStatus) {
      params = params.set('resolutionStatus', query.resolutionStatus);
    }
    return params;
  }

  list(query: ReportQuery = {}): Observable<ReportPage> {
    return this.http.get<ReportPage>(this.baseUrl, {
      params: this.buildQueryParams(query),
    });
  }

  listMine(query: MyReportsQuery = {}): Observable<ReportPage> {
    return this.http.get<ReportPage>(`${this.baseUrl}/mine`, {
      params: this.buildQueryParams(query),
    });
  }

  get(id: string): Observable<Report> {
    return this.http
      .get<{ report: Report }>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(map((response) => response.report));
  }

  getMine(id: string): Observable<Report> {
    return this.http
      .get<{ report: Report }>(`${this.baseUrl}/mine/${encodeURIComponent(id)}`)
      .pipe(map((response) => response.report));
  }

  create(payload: CreateReportPayload): Observable<Report> {
    return this.http
      .post<{ report: Report }>(this.baseUrl, payload)
      .pipe(map((response) => response.report));
  }

  update(id: string, payload: UpdateReportPayload): Observable<Report> {
    return this.http
      .patch<{ report: Report }>(`${this.baseUrl}/${encodeURIComponent(id)}`, payload)
      .pipe(map((response) => response.report));
  }

  resolve(id: string): Observable<Report> {
    return this.http
      .patch<{ report: Report }>(`${this.baseUrl}/${encodeURIComponent(id)}/resolve`, {})
      .pipe(map((response) => response.report));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }
}
