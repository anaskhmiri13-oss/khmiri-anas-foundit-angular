import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Conversation,
  ConversationPage,
  ConversationQuery,
  CreateConversationPayload,
  Message,
  MessagePage,
  MessageQuery,
  SendMessagePayload,
} from '../shared/models/conversation.model';

interface ConversationEnvelope {
  conversation: Conversation;
}

interface MessageEnvelope {
  message: Message;
}

@Injectable({ providedIn: 'root' })
export class ConversationsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/conversations`;

  list(query: ConversationQuery = {}): Observable<ConversationPage> {
    let params = new HttpParams()
      .set('page', query.page ?? 1)
      .set('pageSize', query.pageSize ?? 20);
    if (query.itemReportId) params = params.set('itemReportId', query.itemReportId);

    return this.http.get<ConversationPage>(this.baseUrl, { params });
  }

  get(id: string): Observable<Conversation> {
    return this.http
      .get<ConversationEnvelope>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(map((response) => response.conversation));
  }

  start(payload: CreateConversationPayload): Observable<Conversation> {
    return this.http
      .post<ConversationEnvelope>(this.baseUrl, payload)
      .pipe(map((response) => response.conversation));
  }

  messages(id: string, query: MessageQuery = {}): Observable<MessagePage> {
    const params = new HttpParams()
      .set('page', query.page ?? 1)
      .set('pageSize', query.pageSize ?? 50);

    return this.http.get<MessagePage>(
      `${this.baseUrl}/${encodeURIComponent(id)}/messages`,
      { params }
    );
  }

  send(id: string, payload: SendMessagePayload): Observable<Message> {
    return this.http
      .post<MessageEnvelope>(
        `${this.baseUrl}/${encodeURIComponent(id)}/messages`,
        payload
      )
      .pipe(map((response) => response.message));
  }

  markRead(id: string, messageId: string): Observable<Message> {
    return this.http
      .patch<MessageEnvelope>(
        `${this.baseUrl}/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}/read`,
        {}
      )
      .pipe(map((response) => response.message));
  }
}
