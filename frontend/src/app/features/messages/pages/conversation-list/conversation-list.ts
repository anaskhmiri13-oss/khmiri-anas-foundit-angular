import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { AuthService } from '../../../../core/auth.service';
import { ConversationsService } from '../../../../core/conversations.service';
import {
  Conversation,
  ConversationParticipant,
} from '../../../../shared/models/conversation.model';
import { ReportTypeLabelPipe } from '../../../../shared/pipes/report-type-label.pipe';
import { reportIcon } from '../../../../shared/utils/report-presentation';

@Component({
  selector: 'app-conversation-list',
  standalone: true,
  imports: [RouterLink, ReportTypeLabelPipe],
  templateUrl: './conversation-list.html',
  styleUrl: './conversation-list.scss',
})
export class ConversationList {
  private readonly destroyRef = inject(DestroyRef);
  private readonly conversationsApi = inject(ConversationsService);
  private readonly auth = inject(AuthService);

  readonly conversations = signal<Conversation[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  protected readonly icon = reportIcon;

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.conversationsApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.conversations.set(page.items);
          this.total.set(page.total);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'Impossible de charger vos messages.')
          );
          this.conversations.set([]);
          this.total.set(0);
          this.loading.set(false);
        },
      });
  }

  /** The other participant, based on the authenticated user's role in the conversation. */
  participant(conversation: Conversation): ConversationParticipant {
    return this.auth.currentUser()?.id === conversation.ownerId
      ? conversation.interestedUser
      : conversation.owner;
  }

  lastMessagePreview(conversation: Conversation): string {
    return conversation.lastMessage?.content ?? 'Aucun message pour le moment.';
  }

  lastMessageDate(conversation: Conversation): string {
    const value = conversation.lastMessageAt ?? conversation.lastMessage?.createdAt;
    if (!value) return '';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(date);
  }
}
