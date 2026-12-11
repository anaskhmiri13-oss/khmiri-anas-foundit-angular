import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { ClaimsService } from '../../core/claims.service';
import { Claim } from '../../shared/models/claim.model';

@Component({
  selector: 'app-claims', standalone: true, imports: [RouterLink],
  template: `
    <main class="claims-page">
      <h1>Mes demandes de restitution</h1>
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      @if (loading()) { <p>Chargement des demandes…</p> }
      <section><h2>Envoyées</h2>
        @for (claim of sent(); track claim.id) { <article>
          <h3><a [routerLink]="['/reports', claim.itemReportId]">{{ claim.report?.title ?? 'Annonce' }}</a></h3>
          <p>{{ claim.type === 'OWNER_CLAIM' ? 'Je suis le propriétaire' : 'J’ai trouvé un objet correspondant' }} · {{ claim.status }}</p>
          <p>{{ claim.message }}</p>
          @if (claim.proofDetails) { <p><strong>Preuve privée :</strong> {{ claim.proofDetails }}</p> }
          @if (claim.status === 'PENDING' || claim.status === 'ACCEPTED') { <button (click)="cancel(claim)">Retirer ma demande</button> }
          @if (claim.status === 'ACCEPTED' && !claim.claimantConfirmedAt) { <button (click)="confirm(claim)">Confirmer la restitution</button> }
        </article> } @empty { <p>Aucune demande envoyée.</p> }
      </section>
      <section><h2>Reçues</h2>
        @for (claim of received(); track claim.id) { <article>
          <h3><a [routerLink]="['/reports', claim.itemReportId]">{{ claim.report?.title ?? 'Annonce' }}</a></h3>
          <p>Demande de {{ claim.claimant?.fullName ?? 'membre' }} · {{ claim.status }}</p>
          <p>{{ claim.message }}</p>
          @if (claim.proofDetails) { <p><strong>Preuve privée :</strong> {{ claim.proofDetails }}</p> }
          @if (claim.status === 'PENDING') { <button (click)="process(claim, 'ACCEPTED')">Accepter</button><button (click)="process(claim, 'REJECTED')">Refuser</button> }
          @if (claim.status === 'ACCEPTED' && !claim.ownerConfirmedAt) { <button (click)="confirm(claim)">Confirmer la restitution</button> }
        </article> } @empty { <p>Aucune demande reçue.</p> }
      </section>
    </main>
  `,
  styles: [`
    .claims-page{width:min(100% - 32px,900px);margin:48px auto}.claims-page section{margin:28px 0}article{padding:20px;margin:14px 0;background:white;border:1px solid #e2e8f0;border-radius:12px}button{margin:8px 8px 0 0;padding:9px 14px;border:0;border-radius:8px;background:#2563eb;color:white;font-weight:650}a{color:#1d4ed8}[role=alert]{color:#b91c1c}[role=status]{color:#166534}
  `],
})
export class Claims {
  private readonly api = inject(ClaimsService);
  readonly sent = signal<Claim[]>([]);
  readonly received = signal<Claim[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  constructor() { this.reload(); }
  reload(): void {
    forkJoin({sent:this.api.sent(),received:this.api.received()}).subscribe({
      next: value => { this.sent.set(value.sent); this.received.set(value.received); this.loading.set(false); },
      error: error => { this.error.set(apiErrorMessage(error)); this.loading.set(false); },
    });
  }
  cancel(claim: Claim): void { this.api.updateStatus(claim.id, 'CANCELLED').subscribe({next: () => this.reload(), error: e => this.error.set(apiErrorMessage(e))}); }
  process(claim: Claim, status: 'ACCEPTED'|'REJECTED'): void { this.api.updateStatus(claim.id, status).subscribe({next: () => { this.notice.set(status === 'ACCEPTED' ? 'Demande acceptée. Confirmez tous les deux la restitution après la remise.' : 'Demande refusée.'); this.reload(); }, error: e => this.error.set(apiErrorMessage(e))}); }
  confirm(claim: Claim): void { this.api.confirm(claim.id).subscribe({next: result => { this.notice.set(result.status === 'COMPLETED' ? 'Restitution confirmée par les deux personnes.' : 'Confirmation enregistrée. L’autre personne doit aussi confirmer.'); this.reload(); }, error: e => this.error.set(apiErrorMessage(e))}); }
}
