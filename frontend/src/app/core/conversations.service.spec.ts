import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_URL, provideApiTesting } from '../../testing/api-testing';
import {
  Conversation,
  ConversationPage,
  Message,
  MessagePage,
} from '../shared/models/conversation.model';
import { ConversationsService } from './conversations.service';

const CONVERSATION_ID = '44444444-4444-4444-8444-444444444444';
const MESSAGE_ID = '55555555-5555-4555-8555-555555555555';
const REPORT_ID = '22222222-2222-4222-8222-222222222222';

function sampleMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: MESSAGE_ID,
    conversationId: CONVERSATION_ID,
    senderId: '33333333-3333-4333-8333-333333333333',
    sender: { id: '33333333-3333-4333-8333-333333333333', fullName: 'Anas Khmiri' },
    content: 'Bonjour, je pense avoir retrouvé votre objet.',
    readAt: null,
    createdAt: '2026-12-11T10:00:00.000Z',
    ...overrides,
  };
}

function sampleConversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: CONVERSATION_ID,
    itemReportId: REPORT_ID,
    report: {
      id: REPORT_ID,
      title: 'iPhone 14 Pro noir',
      type: 'FOUND',
      city: 'Tunis',
      country: 'Tunisie',
      moderationStatus: 'APPROVED',
      resolutionStatus: 'OPEN',
      deletedAt: null,
    },
    ownerId: '11111111-1111-4111-8111-111111111111',
    interestedUserId: '33333333-3333-4333-8333-333333333333',
    owner: { id: '11111111-1111-4111-8111-111111111111', fullName: 'Propriétaire' },
    interestedUser: {
      id: '33333333-3333-4333-8333-333333333333',
      fullName: 'Anas Khmiri',
    },
    lastMessageAt: '2026-12-11T10:00:00.000Z',
    lastMessage: sampleMessage(),
    unreadCount: 1,
    createdAt: '2026-12-11T09:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
    ...overrides,
  };
}

function sampleConversationPage(
  overrides: Partial<ConversationPage> = {}
): ConversationPage {
  return {
    items: [sampleConversation()],
    total: 1,
    page: 1,
    pageSize: 20,
    ...overrides,
  };
}

function sampleMessagePage(overrides: Partial<MessagePage> = {}): MessagePage {
  return {
    items: [sampleMessage()],
    total: 1,
    page: 1,
    pageSize: 50,
    ...overrides,
  };
}

describe('ConversationsService', () => {
  let http: HttpTestingController;
  let service: ConversationsService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...provideApiTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(ConversationsService);
  });

  afterEach(() => http.verify());

  it('lists conversations with the default pagination and no report filter', async () => {
    const result = firstValueFrom(service.list());

    const request = http.expectOne(
      (req) =>
        req.url === `${API_URL}/conversations` &&
        req.params.get('page') === '1' &&
        req.params.get('pageSize') === '20' &&
        !req.params.has('itemReportId')
    );
    expect(request.request.method).toBe('GET');
    request.flush(sampleConversationPage());

    await expect(result).resolves.toMatchObject({ total: 1, page: 1, pageSize: 20 });
  });

  it('forwards pagination and the itemReportId filter', async () => {
    const result = firstValueFrom(
      service.list({ page: 2, pageSize: 10, itemReportId: REPORT_ID })
    );

    const request = http.expectOne(
      (req) =>
        req.url === `${API_URL}/conversations` &&
        req.params.get('page') === '2' &&
        req.params.get('pageSize') === '10' &&
        req.params.get('itemReportId') === REPORT_ID
    );
    expect(request.request.method).toBe('GET');
    request.flush(sampleConversationPage({ page: 2, pageSize: 10 }));

    await expect(result).resolves.toMatchObject({
      items: [expect.objectContaining({ id: CONVERSATION_ID })],
      page: 2,
      pageSize: 10,
    });
  });

  it('fetches a conversation and unwraps the envelope', async () => {
    const result = firstValueFrom(service.get(CONVERSATION_ID));

    const request = http.expectOne(`${API_URL}/conversations/${CONVERSATION_ID}`);
    expect(request.request.method).toBe('GET');
    request.flush({ conversation: sampleConversation() });

    await expect(result).resolves.toMatchObject({
      id: CONVERSATION_ID,
      report: expect.objectContaining({ id: REPORT_ID }),
    });
  });

  it('starts a conversation with POST and only the report id', async () => {
    const result = firstValueFrom(service.start({ itemReportId: REPORT_ID }));

    const request = http.expectOne(`${API_URL}/conversations`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ itemReportId: REPORT_ID });
    request.flush({ conversation: sampleConversation() }, { status: 201, statusText: 'Created' });

    await expect(result).resolves.toMatchObject({ id: CONVERSATION_ID });
  });

  it('forwards the optional initial message when starting a conversation', async () => {
    const result = firstValueFrom(
      service.start({ itemReportId: REPORT_ID, message: 'Bonjour' })
    );

    const request = http.expectOne(`${API_URL}/conversations`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ itemReportId: REPORT_ID, message: 'Bonjour' });
    request.flush({ conversation: sampleConversation() }, { status: 201, statusText: 'Created' });

    await expect(result).resolves.toMatchObject({ id: CONVERSATION_ID });
  });

  it('loads messages with the backend default pagination', async () => {
    const result = firstValueFrom(service.messages(CONVERSATION_ID));

    const request = http.expectOne(
      (req) =>
        req.url === `${API_URL}/conversations/${CONVERSATION_ID}/messages` &&
        req.params.get('page') === '1' &&
        req.params.get('pageSize') === '50'
    );
    expect(request.request.method).toBe('GET');
    request.flush(sampleMessagePage());

    await expect(result).resolves.toMatchObject({ total: 1, page: 1, pageSize: 50 });
  });

  it('forwards message pagination', async () => {
    const result = firstValueFrom(
      service.messages(CONVERSATION_ID, { page: 3, pageSize: 100 })
    );

    const request = http.expectOne(
      (req) =>
        req.url === `${API_URL}/conversations/${CONVERSATION_ID}/messages` &&
        req.params.get('page') === '3' &&
        req.params.get('pageSize') === '100'
    );
    expect(request.request.method).toBe('GET');
    request.flush(sampleMessagePage({ page: 3, pageSize: 100 }));

    await expect(result).resolves.toMatchObject({ page: 3, pageSize: 100 });
  });

  it('sends a message with POST and unwraps the created message', async () => {
    const result = firstValueFrom(
      service.send(CONVERSATION_ID, { content: 'Toujours disponible ?' })
    );

    const request = http.expectOne(
      `${API_URL}/conversations/${CONVERSATION_ID}/messages`
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ content: 'Toujours disponible ?' });
    request.flush(
      { message: sampleMessage({ content: 'Toujours disponible ?' }) },
      { status: 201, statusText: 'Created' }
    );

    await expect(result).resolves.toMatchObject({
      id: MESSAGE_ID,
      content: 'Toujours disponible ?',
    });
  });

  it('marks an incoming message as read and unwraps the updated message', async () => {
    const result = firstValueFrom(service.markRead(CONVERSATION_ID, MESSAGE_ID));

    const request = http.expectOne(
      `${API_URL}/conversations/${CONVERSATION_ID}/messages/${MESSAGE_ID}/read`
    );
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({});
    request.flush({
      message: sampleMessage({ readAt: '2026-12-11T10:05:00.000Z' }),
    });

    await expect(result).resolves.toMatchObject({
      id: MESSAGE_ID,
      readAt: '2026-12-11T10:05:00.000Z',
    });
  });
});
