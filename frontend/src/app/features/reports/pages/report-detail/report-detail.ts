import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { AuthService } from '../../../../core/auth.service';
import { CategoriesService } from '../../../../core/categories.service';
import { ConversationsService } from '../../../../core/conversations.service';
import { ClaimsService } from '../../../../core/claims.service';
import { ReportsService } from '../../../../core/reports.service';
import { Report } from '../../../../shared/models/report.model';
import {
  reportDate,
  reportIcon,
  reportLocation,
} from '../../../../shared/utils/report-presentation';

@Component({
  selector: 'app-report-detail',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './report-detail.html',
  styleUrl: './report-detail.scss',
})
export class ReportDetail {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly reportsApi = inject(ReportsService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly conversationsApi = inject(ConversationsService);
  private readonly claimsApi = inject(ClaimsService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly report = signal<Report | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly resolving = signal(false);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);
  readonly contactLoading = signal(false);
  readonly contactError = signal<string | null>(null);
  readonly claimMessage = signal('');
  readonly claimProof = signal('');
  readonly claimNotice = signal('');
  readonly claimError = signal('');
  readonly claimLoading = signal(false);
  readonly flagDetails = signal('');
  readonly flagReason = signal<'SPAM'|'INAPPROPRIATE'|'FRAUD'|'DUPLICATE'|'OTHER'>('OTHER');
  readonly flagNotice = signal('');
  readonly flagError = signal('');
  readonly flagLoading = signal(false);
  readonly isLoggedIn = this.auth.isLoggedIn;
  readonly canManage = computed(() => {
    const report = this.report();
    const user = this.auth.currentUser();
    return Boolean(report && user && (report.ownerId === user.id || user.role === 'ADMIN'));
  });
  readonly canResolve = computed(() => {
    const report = this.report();
    return Boolean(
      report &&
        this.canManage() &&
        report.moderationStatus === 'APPROVED' &&
        report.resolutionStatus !== 'RESOLVED'
    );
  });
  /** Contact is only for a signed-in non-owner on an open, approved, non-deleted report. */
  readonly canContact = computed(() => {
    const report = this.report();
    const user = this.auth.currentUser();
    return Boolean(
      report &&
        user &&
        report.ownerId !== user.id &&
        report.moderationStatus === 'APPROVED' &&
        report.resolutionStatus === 'OPEN' &&
        !report.deletedAt
    );
  });
  /** Anonymous visitors see the CTA on eligible reports and are sent to login. */
  readonly showContactLogin = computed(() => {
    const report = this.report();
    return Boolean(
      report &&
        !this.auth.isLoggedIn() &&
        report.moderationStatus === 'APPROVED' &&
        report.resolutionStatus === 'OPEN' &&
        !report.deletedAt
    );
  });
  readonly canClaim = this.canContact;
  readonly showClaimLogin = this.showContactLogin;

  protected readonly icon = reportIcon;
  protected readonly location = reportLocation;
  protected readonly date = reportDate;

  constructor() {
    this.categoriesApi.load().pipe(takeUntilDestroyed()).subscribe({
      error: (error: unknown) => this.error.set(apiErrorMessage(error)),
    });

    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.load(params.get('id') ?? '');
    });
  }

  categoryName(id: string): string {
    return this.categoriesApi.nameFor(id);
  }

  contactOwner(): void {
    const report = this.report();
    if (!report || !this.canContact() || this.contactLoading()) return;

    this.contactLoading.set(true);
    this.contactError.set(null);

    this.conversationsApi
      .start({ itemReportId: report.id })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (conversation) => {
          void this.router.navigate(['/messages', conversation.id]);
        },
        error: (error: unknown) => {
          if (
            error instanceof HttpErrorResponse &&
            error.status === 409 &&
            error.error?.error?.code === 'CONVERSATION_EXISTS'
          ) {
            this.openExistingConversation(report.id);
            return;
          }
          this.contactError.set(
            apiErrorMessage(error, "Impossible de démarrer la conversation.")
          );
          this.contactLoading.set(false);
        },
      });
  }

  updateClaimMessage(event: Event): void { this.claimMessage.set((event.target as HTMLTextAreaElement).value); }
  updateClaimProof(event: Event): void { this.claimProof.set((event.target as HTMLTextAreaElement).value); }
  updateFlagDetails(event: Event): void { this.flagDetails.set((event.target as HTMLTextAreaElement).value); }
  updateFlagReason(event: Event): void { this.flagReason.set((event.target as HTMLSelectElement).value as 'SPAM'|'INAPPROPRIATE'|'FRAUD'|'DUPLICATE'|'OTHER'); }
  submitClaim(): void {
    const report = this.report();
    if (!report || !this.canClaim() || this.claimMessage().trim().length < 1 || this.claimLoading()) return;
    this.claimLoading.set(true); this.claimError.set(''); this.claimNotice.set('');
    this.claimsApi.create(report.id, {
      type: report.type === 'FOUND' ? 'OWNER_CLAIM' : 'FINDER_SIGNAL',
      message: this.claimMessage().trim(),
      ...(this.claimProof().trim() ? { proofDetails: this.claimProof().trim() } : {}),
    }).subscribe({
      next: () => { this.claimNotice.set('Demande envoyée. Elle est visible par le propriétaire et vous dans « Mes demandes ».'); this.claimMessage.set(''); this.claimProof.set(''); this.claimLoading.set(false); },
      error: error => { this.claimError.set(apiErrorMessage(error)); this.claimLoading.set(false); },
    });
  }

  submitFlag(): void {
    const report = this.report();
    if (!report || !this.auth.currentUser() || this.flagLoading()) return;
    this.flagLoading.set(true); this.flagError.set(''); this.flagNotice.set('');
    this.claimsApi.flag(report.id, { reason: this.flagReason(), ...(this.flagDetails().trim() ? { details: this.flagDetails().trim() } : {}) }).subscribe({
      next: () => { this.flagNotice.set('Signalement transmis à l’équipe de modération.'); this.flagDetails.set(''); this.flagLoading.set(false); },
      error: error => { this.flagError.set(apiErrorMessage(error)); this.flagLoading.set(false); },
    });
  }

  private openExistingConversation(itemReportId: string): void {
    this.conversationsApi
      .list({ itemReportId })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          const conversation = page.items.find(
            (item) => item.itemReportId === itemReportId
          );
          if (conversation) {
            void this.router.navigate(['/messages', conversation.id]);
            return;
          }
          this.contactError.set('Impossible de retrouver la conversation existante.');
          this.contactLoading.set(false);
        },
        error: (error: unknown) => {
          this.contactError.set(
            apiErrorMessage(error, 'Impossible de retrouver la conversation existante.')
          );
          this.contactLoading.set(false);
        },
      });
  }

  resolveReport(): void {
    const report = this.report();
    if (!report || !this.canResolve() || this.resolving() || this.deleting()) return;
    if (
      !window.confirm(
        'Marquer cette annonce comme rÃ©solue ? Elle disparaÃ®tra des rÃ©sultats publics.'
      )
    ) {
      return;
    }

    this.resolving.set(true);
    this.deleteError.set(null);
    this.reportsApi
      .resolve(report.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          const isOwner = report.ownerId === this.auth.currentUser()?.id;
          void this.router.navigate([isOwner ? '/my-reports' : '/search']);
        },
        error: (error: unknown) => {
          this.deleteError.set(
            apiErrorMessage(error, 'Impossible de marquer cette annonce comme rÃ©solue.')
          );
          this.resolving.set(false);
        },
      });
  }

  deleteReport(): void {
    const report = this.report();
    if (!report || !this.canManage() || this.deleting() || this.resolving()) return;
    if (!window.confirm('Supprimer cette annonce ? Cette action est irrÃ©versible.')) return;

    this.deleting.set(true);
    this.deleteError.set(null);
    this.reportsApi.delete(report.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => void this.router.navigate(['/search']),
      error: (error: unknown) => {
        this.deleteError.set(apiErrorMessage(error, 'La suppression a Ã©chouÃ©.'));
        this.deleting.set(false);
      },
    });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.report.set(null);

    this.reportsApi.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (report) => {
        this.report.set(report);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, 'Annonce introuvable.'));
        this.loading.set(false);
      },
    });
  }
}
