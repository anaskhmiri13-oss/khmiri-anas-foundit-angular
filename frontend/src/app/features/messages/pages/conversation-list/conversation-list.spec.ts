import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  API_URL,
  TEST_USER,
  provideApiTesting,
} from '../../../../../testing/api-testing';
import { AuthService } from '../../../../core/auth.service';
import {
  Conversation,
  ConversationPage,
  Message,
} from '../../../../shared/models/conversation.model';
import { ConversationList } from './conversation-list';

const CONVERSATION_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_CONVERSATION_ID = '66666666-6666-4666-8666-666666666666';
const REPORT_ID = '22222222-2222-4222-8222-222222222222';
const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const INTERESTED_ID = TEST_USER.id;
const MESSAGE_ID = '55555555-5555-4555-8555-555555555555';

function sampleMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: MESSAGE_ID,
    conversationId: CONVERSATION_ID,
    senderId: INTERESTED_ID,
    sender: { id: INTERESTED_ID, fullName: TEST_USER.fullName },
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
    ownerId: OWNER_ID,
    interestedUserId: INTERESTED_ID,
    owner: { id: OWNER_ID, fullName: 'Propriétaire de l’annonce' },
    interestedUser: { id: INTERESTED_ID, fullName: TEST_USER.fullName },
    lastMessageAt: '2026-12-11T10:00:00.000Z',
    lastMessage: sampleMessage(),
    unreadCount: 3,
    createdAt: '2026-12-11T09:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
    ...overrides,
  };
}

function samplePage(overrides: Partial<ConversationPage> = {}): ConversationPage {
  return {
    items: [sampleConversation()],
    total: 1,
    page: 1,
    pageSize: 20,
    ...overrides,
  };
}

function listRequest(http: HttpTestingController) {
  return http.expectOne(
    (req) => req.url === `${API_URL}/conversations` && req.method === 'GET'
  );
}

describe('ConversationList', () => {
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConversationList],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => http.verify());

  function createComponent() {
    return TestBed.createComponent(ConversationList);
  }

  it('loads conversations and displays the report, interlocutor, preview and date', async () => {
    auth.currentUser.set({ ...TEST_USER, id: OWNER_ID });
    const fixture = createComponent();

    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Chargement de vos messages'
    );

    const request = listRequest(http);
    request.flush(samplePage());

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent ?? '';

    expect(text).toContain('iPhone 14 Pro noir');
    expect(text).toContain('Objet trouvé');
    expect(text).toContain(TEST_USER.fullName);
    expect(text).toContain('Bonjour, je pense avoir retrouvé votre objet.');
    expect(text).toContain('11/12/2026');
    expect(text).toContain('3');
    expect(element.querySelector('a.conversation')?.getAttribute('href')).toBe(
      `/messages/${CONVERSATION_ID}`
    );
  });

  it('resolves the interlocutor from ownerId and the authenticated user', async () => {
    auth.currentUser.set({ ...TEST_USER, id: INTERESTED_ID });
    const fixture = createComponent();

    listRequest(http).flush(samplePage());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Propriétaire de l’annonce');
    expect(text).not.toContain(TEST_USER.fullName);
  });

  it('only shows the unread badge when unreadCount is greater than zero', async () => {
    auth.currentUser.set({ ...TEST_USER, id: OWNER_ID });
    const fixture = createComponent();

    listRequest(http).flush(
      samplePage({
        items: [
          sampleConversation(),
          sampleConversation({
            id: OTHER_CONVERSATION_ID,
            unreadCount: 0,
            lastMessage: null,
            lastMessageAt: null,
          }),
        ],
        total: 2,
      })
    );
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const badges = (fixture.nativeElement as HTMLElement).querySelectorAll(
      '.conversation__unread'
    );
    expect(badges).toHaveLength(1);
    expect(badges[0].textContent?.trim()).toBe('3');
    expect(badges[0].getAttribute('aria-label')).toBe('3 message(s) non lu(s)');
  });

  it('renders an empty state with a link to the listings', async () => {
    const fixture = createComponent();

    listRequest(http).flush({ items: [], total: 0, page: 1, pageSize: 20 });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Aucune conversation');
    expect(element.querySelector('a.empty-link')?.getAttribute('href')).toBe(
      '/search'
    );
  });

  it('shows the API error and retries the loading', async () => {
    const fixture = createComponent();

    listRequest(http).flush(
      { error: { code: 'INTERNAL_ERROR', message: 'Service indisponible' } },
      { status: 500, statusText: 'Server Error' }
    );
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Chargement impossible');
    expect(element.textContent).toContain('Service indisponible');

    const retry = element.querySelector('.empty button') as HTMLButtonElement;
    retry.click();

    listRequest(http).flush(samplePage());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.textContent).toContain('iPhone 14 Pro noir');
    expect(element.textContent).not.toContain('Chargement impossible');
  });
});
