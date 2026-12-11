import { Component, inject, signal } from '@angular/core';
import { apiErrorMessage } from '../../../../core/api-error';
import { AdminService, AdminSummary, ContentFlag } from '../../../../core/admin.service';
import { PublicUser } from '../../../../shared/models/auth.model';
import { Report } from '../../../../shared/models/report.model';
import { Claim } from '../../../../shared/models/claim.model';

@Component({
  selector:'app-admin-dashboard',standalone:true,
  template:`
    <main class="admin-dashboard">
      <h1>Administration FoundIt</h1>
      @if(error()){<p role="alert">{{error()}}</p>}
      <section class="stats">
        @for(item of statItems();track item.label){<article><strong>{{item.value}}</strong><span>{{item.label}}</span></article>}
      </section>
      <section><h2>Modération des annonces</h2>
        <div class="filters"><button (click)="loadReports('PENDING')">En attente</button><button (click)="loadReports()">Toutes</button></div>
        @for(report of reports();track report.id){<article class="row"><div><strong>{{report.title}}</strong><p>{{report.type}} · {{report.city}}, {{report.country}} · {{report.moderationStatus}}</p></div>
          @if(report.moderationStatus !== 'APPROVED'){<button (click)="moderate(report,'APPROVED')">Approuver</button>}
          @if(report.moderationStatus !== 'REJECTED'){<button class="danger" (click)="moderate(report,'REJECTED')">Rejeter / retirer</button>}
        </article>} @empty {<p>Aucune annonce dans cette vue.</p>}
      </section>
      <section><h2>Gestion des comptes</h2>
        @for(user of users();track user.id){<article class="row"><div><strong>{{user.fullName}}</strong><p>{{user.email}} · {{user.role}} · {{user.accountStatus}}</p></div>
          <button (click)="toggleUser(user)">{{user.accountStatus === 'ACTIVE' ? 'Suspendre' : 'Réactiver'}}</button>
        </article>} @empty {<p>Aucun compte.</p>}
      </section>
      <section><h2>Demandes de restitution à suivre</h2>
        @for(claim of claims();track claim.id){<article class="row"><div><strong>{{claim.report?.title ?? 'Annonce'}}</strong><p>{{claim.type}} · {{claim.status}} · {{claim.message}}</p></div>
          @if(claim.status === 'PENDING'){<button (click)="processClaim(claim,'ACCEPTED')">Accepter</button><button class="danger" (click)="processClaim(claim,'REJECTED')">Refuser</button>}
        </article>} @empty {<p>Aucune demande.</p>}
      </section>
      <section><h2>Signalements de contenu</h2>
        @for(flag of flags();track flag.id){<article class="row"><div><strong>{{flag.report?.title ?? 'Annonce'}}</strong><p>{{flag.reason}} · {{flag.status}} · {{flag.details ?? 'Sans précision'}}</p></div>
          @if(flag.status === 'PENDING'){<button (click)="setFlag(flag,'UNDER_REVIEW')">Prendre en charge</button>}
          @if(flag.status !== 'DISMISSED'){<button (click)="setFlag(flag,'DISMISSED')">Classer sans suite</button><button class="danger" (click)="setFlag(flag,'ACTION_TAKEN')">Action prise</button>}
        </article>} @empty {<p>Aucun signalement.</p>}
      </section>
    </main>
  `,
  styles:[`
    .admin-dashboard{width:min(100% - 32px,1100px);margin:42px auto}.admin-dashboard section{margin:32px 0}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.stats article,.row{padding:16px;background:white;border:1px solid #e2e8f0;border-radius:12px}.stats article{display:grid;gap:6px}.stats strong{font-size:24px;color:#1d4ed8}.stats span,.row p{color:#64748b}.row{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:10px 0}.row p{margin:5px 0 0}.row button,.filters button{padding:9px 13px;border:0;border-radius:8px;background:#2563eb;color:white;font-weight:650}.row .danger{background:#b91c1c}.filters{display:flex;gap:8px}@media(max-width:600px){.row{align-items:flex-start;flex-wrap:wrap}}
  `],
})
export class AdminDashboard {
  private readonly api=inject(AdminService);
  readonly summary=signal<AdminSummary|null>(null);readonly reports=signal<Report[]>([]);readonly users=signal<PublicUser[]>([]);readonly flags=signal<ContentFlag[]>([]);readonly claims=signal<Claim[]>([]);readonly error=signal('');
  constructor(){this.api.summary().subscribe({next:v=>this.summary.set(v),error:e=>this.error.set(apiErrorMessage(e))});this.api.users().subscribe({next:v=>this.users.set(v),error:e=>this.error.set(apiErrorMessage(e))});this.loadReports('PENDING');this.api.flags().subscribe({next:v=>this.flags.set(v),error:e=>this.error.set(apiErrorMessage(e))});this.api.claims().subscribe({next:v=>this.claims.set(v),error:e=>this.error.set(apiErrorMessage(e))});}
  statItems(){const s=this.summary();return s?[{label:'Membres actifs',value:s.activeUsers},{label:'Comptes suspendus',value:s.suspendedUsers},{label:'Annonces',value:s.totalReports},{label:'Perdus',value:s.lostReports},{label:'Trouvés',value:s.foundReports},{label:'À modérer',value:s.pendingReports},{label:'Restitutions terminées',value:s.resolvedReports},{label:'Demandes en attente',value:s.pendingClaims},{label:'Signalements ouverts',value:s.pendingFlags}]:[];}
  loadReports(status?:string):void{this.api.reports(status).subscribe({next:v=>this.reports.set(v),error:e=>this.error.set(apiErrorMessage(e))});}
  moderate(report:Report,status:'APPROVED'|'REJECTED'):void{this.api.moderate(report.id,status).subscribe({next:()=>{this.loadReports('PENDING');this.api.summary().subscribe(v=>this.summary.set(v));},error:e=>this.error.set(apiErrorMessage(e))});}
  toggleUser(user:PublicUser):void{const status=user.accountStatus==='ACTIVE'?'SUSPENDED':'ACTIVE';this.api.setUserStatus(user.id,status).subscribe({next:updated=>this.users.update(items=>items.map(item=>item.id===user.id?updated:item)),error:e=>this.error.set(apiErrorMessage(e))});}
  setFlag(flag:ContentFlag,status:'UNDER_REVIEW'|'ACTION_TAKEN'|'DISMISSED'):void{this.api.setFlagStatus(flag.id,status).subscribe({next:updated=>this.flags.update(items=>items.map(item=>item.id===flag.id?updated:item)),error:e=>this.error.set(apiErrorMessage(e))});}
  processClaim(claim:Claim,status:'ACCEPTED'|'REJECTED'):void{this.api.setClaimStatus(claim.id,status).subscribe({next:updated=>this.claims.update(items=>items.map(item=>item.id===claim.id?updated:item)),error:e=>this.error.set(apiErrorMessage(e))});}
}
