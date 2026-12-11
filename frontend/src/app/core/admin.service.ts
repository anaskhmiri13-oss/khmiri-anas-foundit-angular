import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { PublicUser } from '../shared/models/auth.model';
import { Report } from '../shared/models/report.model';
import { Claim } from '../shared/models/claim.model';

export interface AdminSummary {
  activeUsers:number; suspendedUsers:number; totalReports:number; lostReports:number;
  foundReports:number; pendingReports:number; resolvedReports:number; pendingClaims:number; pendingFlags:number;
}
export interface ContentFlag { id:string; reason:string; details:string|null; status:string; report?:{id:string;title:string}; }
@Injectable({providedIn:'root'})
export class AdminService {
  private readonly http=inject(HttpClient); private readonly base=environment.apiUrl;
  summary():Observable<AdminSummary>{return this.http.get<{summary:AdminSummary}>(`${this.base}/auth/admin/summary`).pipe(map(r=>r.summary));}
  users():Observable<PublicUser[]>{return this.http.get<{items:PublicUser[]}>(`${this.base}/auth/users`).pipe(map(r=>r.items));}
  setUserStatus(id:string,accountStatus:'ACTIVE'|'SUSPENDED'):Observable<PublicUser>{return this.http.patch<{user:PublicUser}>(`${this.base}/auth/users/${encodeURIComponent(id)}/status`,{accountStatus}).pipe(map(r=>r.user));}
  reports(status?:string):Observable<Report[]>{return this.http.get<{items:Report[]}>(`${this.base}/reports/admin/queue`,{params:status?{status}:{}}).pipe(map(r=>r.items));}
  moderate(id:string,moderationStatus:'APPROVED'|'REJECTED'):Observable<Report>{return this.http.patch<{report:Report}>(`${this.base}/reports/${encodeURIComponent(id)}/moderation`,{moderationStatus}).pipe(map(r=>r.report));}
  flags():Observable<ContentFlag[]>{return this.http.get<{items:ContentFlag[]}>(`${this.base}/flags/admin`).pipe(map(r=>r.items));}
  setFlagStatus(id:string,status:'UNDER_REVIEW'|'ACTION_TAKEN'|'DISMISSED'):Observable<ContentFlag>{return this.http.patch<{flag:ContentFlag}>(`${this.base}/flags/${encodeURIComponent(id)}/status`,{status}).pipe(map(r=>r.flag));}
  claims():Observable<Claim[]>{return this.http.get<{items:Claim[]}>(`${this.base}/claims/admin`).pipe(map(r=>r.items));}
  setClaimStatus(id:string,status:'ACCEPTED'|'REJECTED'):Observable<Claim>{return this.http.patch<{claim:Claim}>(`${this.base}/claims/${encodeURIComponent(id)}/status`,{status}).pipe(map(r=>r.claim));}
}
