import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { Claim, ClaimStatus, ClaimType } from '../shared/models/claim.model';

@Injectable({ providedIn: 'root' })
export class ClaimsService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  sent(): Observable<Claim[]> { return this.http.get<{items: Claim[]}>(`${this.base}/claims/sent`).pipe(map(r => r.items)); }
  received(): Observable<Claim[]> { return this.http.get<{items: Claim[]}>(`${this.base}/claims/received`).pipe(map(r => r.items)); }
  create(reportId: string, input: { type: ClaimType; message: string; proofDetails?: string }): Observable<Claim> {
    return this.http.post<{claim: Claim}>(`${this.base}/reports/${encodeURIComponent(reportId)}/claims`, input).pipe(map(r => r.claim));
  }
  updateStatus(id: string, status: Extract<ClaimStatus, 'ACCEPTED' | 'REJECTED' | 'CANCELLED'>): Observable<Claim> {
    return this.http.patch<{claim: Claim}>(`${this.base}/claims/${encodeURIComponent(id)}/status`, {status}).pipe(map(r => r.claim));
  }
  confirm(id: string): Observable<Claim> {
    return this.http.post<{claim: Claim}>(`${this.base}/claims/${encodeURIComponent(id)}/confirm`, {}).pipe(map(r => r.claim));
  }
  flag(reportId: string, input: {reason: 'SPAM'|'INAPPROPRIATE'|'FRAUD'|'DUPLICATE'|'OTHER'; details?: string}) {
    return this.http.post<{flag: unknown}>(`${this.base}/reports/${encodeURIComponent(reportId)}/flags`, input);
  }
}
