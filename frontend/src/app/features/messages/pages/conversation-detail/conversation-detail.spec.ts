import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of } from 'rxjs';
import {
  API_URL,
  TEST_USER,
  provideApiTesting,
} from '../../../../../testing/api-testing';
import { AuthService } from '../../../../core/auth.service';
import {
  Conversation,
  Message,
  MessagePage,
} from '../../../../shared/models/conversation.model';
import { ConversationDetail } from './conversation-detail';

const CONVERSATION_ID = '44444444-4444-4444-8444-444444444444';
const REPORT_ID = '22222222-2222-4222-8222-222222222222';
const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const INTERESTED_ID = TEST_USER.id;
const INCOMING_MESSAGE_ID = '55555555-5555-4555-8555-555555555555';
const OWN_MESSAGE_ID = '77777777-7777-4777-8777-777777777777';

function sampleMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: INCOMING_MESSAGE_ID,
    conversationId: CONVERSATION_ID,
    senderId: INTERESTED_ID,
    sender: { id: INTERESTED_ID, fullName: 'Membre intéressé' },
    content: 'Bonjour, je pense avoir retrouvé votre objet.',
    readAt: '2026-12-11T10:05:00.000Z',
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
    ownerId: OWNER_ID,
    interestedUserId: INTERESTED_ID,
    owner: { id: OWNER_ID, fullName: 'Propriétaire de l’annonce' },
    interestedUser: { id: INTERESTED_ID, fullName: 'Membre intéressé' },
    lastMessageAt: '2026-12-11T10:00:00.000Z',
    lastMessage: sampleMessage(),
    unreadCount: 0,
    createdAt: '2026-12-11T09:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
    ...overrides,
  };
}

function messagePage(items: Message[] = []): MessagePage {
  return { items, total: items.length, page: 1, pageSize: 50 };
}

describe('ConversationDetail', () => {
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConversationDetail],
      providers: [
        provideRouter([]),
        ...provideApiTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: CONVERSATION_ID })),
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.currentUser.set({
      ...TEST_USER,
      id: OWNER_ID,
      fullName: 'Propriétaire connecté',
    });
  });

  afterEach(() => http.verify());

  function createComponent() {
    return TestBed.createComponent(ConversationDetail);
  }

  function flushConversation(conversation = sampleConversation()): void {
    http
      .expectOne(`${API_URL}/conversations/${CONVERSATION_ID}`)
      .flush({ conversation });
  }

  function flushMessages(items: Message[] = []): void {
    const request = http.expectOne(
      (req) =>
        req.url === `${API_URL}/conversations/${CONVERSATION_ID}/messages` &&
        req.method === 'GET'
    );
    request.flush(messagePage(items));
  }

  async function renderLoaded(
    items: Message[] = [],
    conversation = sampleConversation()
  ) {
    const fixture = createComponent();
    flushConversation(conversation);
    flushMessages(items);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('loads the conversation and distinguishes the current user messages', async () => {
    const fixture = createComponent();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Chargement de la conversation'
    );

    const own = sampleMessage({
      id: OWN_MESSAGE_ID,
      senderId: OWNER_ID,
      sender: { id: OWNER_ID, fullName: 'Propriétaire connecté' },
      content: 'Mon message',
    });
    const incoming = sampleMessage({ content: 'Bonjour' });

    flushConversation();
    flushMessages([own, incoming]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent ?? '';

    expect(text).toContain('iPhone 14 Pro noir');
    expect(text).toContain('Membre intéressé');
    expect(text).toContain('Mon message');
    expect(text).toContain('Bonjour');
    expect(element.querySelectorAll('.message--mine')).toHaveLength(1);
    expect(element.querySelector('.message--mine')?.textContent).toContain(
      'Vous'
    );
    expect(element.querySelector('.conversation-head h1 a')?.getAttribute('href')).toBe(
      `/reports/${REPORT_ID}`
    );
  });

  it('marks incoming unread messages as read without touching own messages', async () => {
    const fixture = createComponent();
    const ownUnread = sampleMessage({
      id: OWN_MESSAGE_ID,
      senderId: OWNER_ID,
      sender: { id: OWNER_ID, fullName: 'Propriétaire connecté' },
      content: 'Message envoyé',
      readAt: null,
    });
    const incomingUnread = sampleMessage({ readAt: null });

    flushConversation();
    flushMessages([ownUnread, incomingUnread]);

    const readRequest = http.expectOne(
      `${API_URL}/conversations/${CONVERSATION_ID}/messages/${INCOMING_MESSAGE_ID}/read`
    );
    expect(readRequest.request.method).toBe('PATCH');
    expect(readRequest.request.body).toEqual({});
    readRequest.flush({
      message: { ...incomingUnread, readAt: '2026-12-11T10:06:00.000Z' },
    });

    http.expectNone(
      `${API_URL}/conversations/${CONVERSATION_ID}/messages/${OWN_MESSAGE_ID}/read`
    );

    fixture.detectChanges();
    await fixture.whenStable();

    expect(
      fixture.componentInstance
        .messages()
        .find((message) => message.id === INCOMING_MESSAGE_ID)?.readAt
    ).toBe('2026-12-11T10:06:00.000Z');
  });

  it('sends a trimmed message, appends it and clears the composer', async () => {
    const fixture = await renderLoaded();
    const component = fixture.componentInstance;

    component.form.controls.content.setValue('  Nouveau message  ');
    component.onSubmit();

    const request = http.expectOne(
      `${API_URL}/conversations/${CONVERSATION_ID}/messages`
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ content: 'Nouveau message' });

    const sent = sampleMessage({
      id: '88888888-8888-4888-8888-888888888888',
      senderId: OWNER_ID,
      sender: { id: OWNER_ID, fullName: 'Propriétaire connecté' },
      content: 'Nouveau message',
      readAt: null,
      createdAt: '2026-12-11T11:00:00.000Z',
    });
    request.flush(
      { message: sent },
      { status: 201, statusText: 'Created' }
    );

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.messages()).toHaveLength(1);
    expect(component.messages()[0]).toEqual(sent);
    expect(component.conversation()?.lastMessage).toEqual(sent);
    expect(component.form.controls.content.value).toBe('');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nouveau message'
    );
  });

  it('requires non-blank content and enforces the 2000 character limit', async () => {
    const fixture = await renderLoaded();
    const component = fixture.componentInstance;
    const textarea = (fixture.nativeElement as HTMLElement).querySelector(
      'textarea'
    ) as HTMLTextAreaElement;

    expect(textarea.maxLength).toBe(2000);

    component.form.controls.content.setValue('   ');
    component.onSubmit();
    http.expectNone(`${API_URL}/conversations/${CONVERSATION_ID}/messages`);
    expect(component.form.controls.content.touched).toBe(true);

    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Le message est obligatoire'
    );

    component.form.controls.content.setValue('a'.repeat(2001));
    expect(component.form.controls.content.hasError('maxlength')).toBe(true);
    component.onSubmit();
    http.expectNone(`${API_URL}/conversations/${CONVERSATION_ID}/messages`);
  });

  it('shows a not-found state when the conversation does not exist', async () => {
    const fixture = createComponent();

    flushConversationError(404, 'Conversation not found');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance.notFound()).toBe(true);
    expect(element.textContent).toContain('Conversation introuvable');
    expect(element.querySelector('a.state__link')?.getAttribute('href')).toBe(
      '/messages'
    );
    http.expectNone(
      `${API_URL}/conversations/${CONVERSATION_ID}/messages`
    );
  });

  it('shows the API error and retries the loading', async () => {
    const fixture = createComponent();

    flushConversationError(500, 'Service indisponible');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Chargement impossible');
    expect(element.textContent).toContain('Service indisponible');

    (element.querySelector('.state button') as HTMLButtonElement).click();

    flushConversation();
    flushMessages();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.textContent).toContain('iPhone 14 Pro noir');
    expect(element.textContent).not.toContain('Chargement impossible');
  });

  it('displays the backend error when sending fails', async () => {
    const fixture = await renderLoaded();
    const component = fixture.componentInstance;

    component.form.controls.content.setValue('Message bloqué');
    component.onSubmit();

    http
      .expectOne(`${API_URL}/conversations/${CONVERSATION_ID}/messages`)
      .flush(
        {
          error: {
            code: 'REPORT_NOT_OPEN',
            message: "L'annonce n'est plus ouverte aux messages.",
          },
        },
        { status: 400, statusText: 'Bad Request' }
      );

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.sending()).toBe(false);
    expect(component.sendError()).toBe(
      "L'annonce n'est plus ouverte aux messages."
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      "L'annonce n'est plus ouverte aux messages."
    );
  });

  function flushConversationError(status: number, message: string): void {
    const statusText = status === 404 ? 'Not Found' : 'Server Error';
    http
      .expectOne(`${API_URL}/conversations/${CONVERSATION_ID}`)
      .flush(
        { error: { code: status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR', message } },
        { status, statusText }
      );
  }
});
