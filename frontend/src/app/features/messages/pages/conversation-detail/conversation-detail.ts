import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../../core/api-error';
import { AuthService } from '../../../../core/auth.service';
import { ConversationsService } from '../../../../core/conversations.service';
import {
  Conversation,
  ConversationParticipant,
  Message,
} from '../../../../shared/models/conversation.model';
import { ReportTypeLabelPipe } from '../../../../shared/pipes/report-type-label.pipe';

@Component({
  selector: 'app-conversation-detail',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ReportTypeLabelPipe],
  templateUrl: './conversation-detail.html',
  styleUrl: './conversation-detail.scss',
})
export class ConversationDetail {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly conversationsApi = inject(ConversationsService);
  private readonly auth = inject(AuthService);

  readonly conversation = signal<Conversation | null>(null);
  readonly messages = signal<Message[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly notFound = signal(false);
  readonly sending = signal(false);
  readonly sendError = signal<string | null>(null);

  readonly maxLength = 2000;

  readonly form = this.fb.nonNullable.group({
    content: ['', [Validators.required, Validators.maxLength(this.maxLength)]],
  });

  private conversationId = '';

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('id');
      if (!id) {
        this.loading.set(false);
        this.notFound.set(true);
        return;
      }

      this.conversationId = id;
      this.load();
    });
  }

  get canSend(): boolean {
    return (
      !this.sending() &&
      this.form.valid &&
      this.form.controls.content.value.trim().length > 0
    );
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.notFound.set(false);
    this.sendError.set(null);
    this.conversation.set(null);
    this.messages.set([]);

    this.conversationsApi
      .get(this.conversationId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (conversation) => {
          this.conversation.set(conversation);
          this.loadMessages();
        },
        error: (error: unknown) => this.handleLoadError(error),
      });
  }

  onSubmit(): void {
    if (this.form.invalid || this.sending()) {
      this.form.markAllAsTouched();
      return;
    }

    const content = this.form.controls.content.value.trim();
    if (!content) {
      this.form.controls.content.markAsTouched();
      return;
    }

    this.sending.set(true);
    this.sendError.set(null);

    this.conversationsApi
      .send(this.conversationId, { content })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (message) => {
          this.messages.update((items) => [...items, message]);
          this.conversation.update((conversation) =>
            conversation
              ? {
                  ...conversation,
                  lastMessage: message,
                  lastMessageAt: message.createdAt,
                  updatedAt: message.createdAt,
                }
              : conversation
          );
          this.form.reset({ content: '' });
          this.sending.set(false);
        },
        error: (error: unknown) => {
          this.sendError.set(
            apiErrorMessage(error, "L'envoi du message a échoué.")
          );
          this.sending.set(false);
        },
      });
  }

  participant(conversation: Conversation): ConversationParticipant {
    return this.auth.currentUser()?.id === conversation.ownerId
      ? conversation.interestedUser
      : conversation.owner;
  }

  isMine(message: Message): boolean {
    return this.auth.currentUser()?.id === message.senderId;
  }

  messageDate(value: string): string {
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

  private loadMessages(): void {
    this.conversationsApi
      .messages(this.conversationId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.messages.set(page.items);
          this.loading.set(false);
          this.markIncomingAsRead();
        },
        error: (error: unknown) => this.handleLoadError(error),
      });
  }

  private handleLoadError(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 404) {
      this.notFound.set(true);
      this.error.set(null);
    } else {
      this.error.set(
        apiErrorMessage(error, 'Impossible de charger la conversation.')
      );
    }
    this.loading.set(false);
  }

  private markIncomingAsRead(): void {
    const userId = this.auth.currentUser()?.id;
    if (!userId) return;

    for (const message of this.messages()) {
      if (message.senderId === userId || message.readAt !== null) continue;

      this.conversationsApi
        .markRead(this.conversationId, message.id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (updated) => {
            this.messages.update((items) =>
              items.map((item) => (item.id === updated.id ? updated : item))
            );
          },
          // Reading receipts are non-blocking: a failure must not hide the thread.
          error: () => undefined,
        });
    }
  }
}
