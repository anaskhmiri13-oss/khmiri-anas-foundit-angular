import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { clearToken, writeToken } from '../../../../core/token-storage';
import {
  API_URL,
  TEST_USER,
  flushCategories,
  provideApiTesting,
  sampleReport,
} from '../../../../../testing/api-testing';
import { ReportDetail } from './report-detail';
import { AuthService } from '../../../../core/auth.service';

@Component({ standalone: true, template: '' })
class SearchRouteStub {}

describe('ReportDetail', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    clearToken();
    await TestBed.configureTestingModule({
      imports: [ReportDetail],
      providers: [
        provideRouter([
          { path: 'search', component: SearchRouteStub },
          { path: 'my-reports', component: SearchRouteStub },
          { path: 'messages/:id', component: SearchRouteStub },
          { path: 'login', component: SearchRouteStub },
        ]),
        ...provideApiTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: 'report-1' })),
            snapshot: { paramMap: convertToParamMap({ id: 'report-1' }) },
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads and displays the report from the API', async () => {
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain(
      'iPhone 14 Pro noir'
    );
    expect(compiled.textContent).toContain('Électronique');
    expect(compiled.textContent).toContain('Tunis, Tunisie, El Manar');
  });

  it('shows an error state when the report is unavailable', async () => {
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush(
      { error: { code: 'NOT_FOUND', message: 'Report not found' } },
      { status: 404, statusText: 'Not Found' }
    );
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Annonce indisponible'
    );
  });

  it('shows management actions only to the owner', async () => {
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set(TEST_USER);
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: TEST_USER.id }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Modifier');
    expect(fixture.nativeElement.textContent).toContain('Supprimer');
  });

  it('hides management actions from another member', async () => {
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set(TEST_USER);
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: 'different-owner' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('Modifier');
    expect(fixture.nativeElement.textContent).not.toContain('Supprimer');
  });

  it('asks for confirmation and deletes the owner\'s report', async () => {
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set(TEST_USER);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: TEST_USER.id }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.deleteReport();

    const request = http.expectOne(`${API_URL}/reports/report-1`);
    expect(confirm).toHaveBeenCalledOnce();
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    confirm.mockRestore();
  });

  it('allows the owner to mark an approved report as resolved', async () => {
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set(TEST_USER);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: TEST_USER.id }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Marquer comme résolu');
    fixture.componentInstance.resolveReport();

    const request = http.expectOne(`${API_URL}/reports/report-1/resolve`);
    expect(confirm).toHaveBeenCalledOnce();
    expect(request.request.method).toBe('PATCH');
    request.flush({
      report: sampleReport({
        id: 'report-1',
        resolutionStatus: 'RESOLVED',
      }),
    });
    confirm.mockRestore();
  });

  it('allows an admin to mark another user\'s approved report as resolved', async () => {
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set({ ...TEST_USER, id: 'admin-1', role: 'ADMIN' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: 'someone-else' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Marquer comme résolu');
    fixture.componentInstance.resolveReport();

    const request = http.expectOne(`${API_URL}/reports/report-1/resolve`);
    expect(request.request.method).toBe('PATCH');
    request.flush({
      report: sampleReport({
        id: 'report-1',
        resolutionStatus: 'RESOLVED',
      }),
    });
    confirm.mockRestore();
  });


  it('shows contact button for a logged-in non-owner on an approved open report', async () => {
    const auth = TestBed.inject(AuthService);
    writeToken('jwt-token');
    (auth as any).token.set('jwt-token');
    auth.currentUser.set({ ...TEST_USER, id: 'other-user' });
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: 'owner-1' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const button = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Contacter le propri'));
    expect(button).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'Se connecter pour contacter'
    );
  });

  it('hides contact button for the owner', async () => {
    const auth = TestBed.inject(AuthService);
    writeToken('jwt-token');
    (auth as any).token.set('jwt-token');
    auth.currentUser.set(TEST_USER);
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: TEST_USER.id }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Contacter le propri');
    expect(text).not.toContain('Se connecter pour contacter');
  });

  it('hides contact button when report is not contactable', async () => {
    const auth = TestBed.inject(AuthService);
    writeToken('jwt-token');
    (auth as any).token.set('jwt-token');
    auth.currentUser.set({ ...TEST_USER, id: 'other-user' });
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({
        id: 'report-1',
        ownerId: 'owner-1',
        moderationStatus: 'APPROVED',
        resolutionStatus: 'RESOLVED',
      }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Contacter le propri');
    expect(text).not.toContain('Se connecter pour contacter');
  });

  it('shows login CTA with returnUrl for an anonymous visitor on an eligible report', async () => {
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: 'owner-1' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const link = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a')
    ).find((a) => a.textContent?.includes('Se connecter pour contacter'));
    expect(link?.getAttribute('href')).toBe('/login?returnUrl=%2Freports%2Freport-1');
  });

  it('starts a conversation and navigates to it on success', async () => {
    const auth = TestBed.inject(AuthService);
    writeToken('jwt-token');
    (auth as any).token.set('jwt-token');
    auth.currentUser.set({ ...TEST_USER, id: 'other-user' });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: 'owner-1' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const button = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Contacter le propri')) as HTMLButtonElement;
    button.click();

    const req = http.expectOne(`${API_URL}/conversations`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ itemReportId: 'report-1' });
    req.flush({ conversation: { id: 'conv-1', itemReportId: 'report-1' } });

    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/messages', 'conv-1']);
  });

  it('opens existing conversation on 409 CONVERSATION_EXISTS', async () => {
    const auth = TestBed.inject(AuthService);
    writeToken('jwt-token');
    (auth as any).token.set('jwt-token');
    auth.currentUser.set({ ...TEST_USER, id: 'other-user' });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: 'owner-1' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const button = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Contacter le propri')) as HTMLButtonElement;
    button.click();

    http.expectOne(`${API_URL}/conversations`).flush(
      { error: { code: 'CONVERSATION_EXISTS', message: 'Conversation already exists' } },
      { status: 409, statusText: 'Conflict' }
    );

    const listReq = http.expectOne(
      (r) => r.url === `${API_URL}/conversations` && r.method === 'GET'
    );
    expect(listReq.request.params.get('itemReportId')).toBe('report-1');
    listReq.flush({ items: [{ id: 'conv-99', itemReportId: 'report-1' }], total: 1, page: 1, pageSize: 20 });

    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/messages', 'conv-99']);
  });

  it('shows API error when starting conversation fails (non-409)', async () => {
    const auth = TestBed.inject(AuthService);
    writeToken('jwt-token');
    (auth as any).token.set('jwt-token');
    auth.currentUser.set({ ...TEST_USER, id: 'other-user' });
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: 'owner-1' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const button = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Contacter le propri')) as HTMLButtonElement;
    button.click();

    http.expectOne(`${API_URL}/conversations`).flush(
      { error: { code: 'FORBIDDEN', message: 'Action interdite' } },
      { status: 403, statusText: 'Forbidden' }
    );
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Action interdite');
    expect(fixture.componentInstance.contactLoading()).toBe(false);
  });

  it('disables the contact button while request is pending (prevents double click)', async () => {
    const auth = TestBed.inject(AuthService);
    writeToken('jwt-token');
    (auth as any).token.set('jwt-token');
    auth.currentUser.set({ ...TEST_USER, id: 'other-user' });
    const fixture = TestBed.createComponent(ReportDetail);

    flushCategories(http);
    http.expectOne(`${API_URL}/reports/report-1`).flush({
      report: sampleReport({ id: 'report-1', ownerId: 'owner-1' }),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const getBtn = () =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) =>
        (b.textContent ?? '').includes('Contacter le propri') || (b.textContent ?? '').includes('Ouverture')
      ) as HTMLButtonElement;

    getBtn().click();
    fixture.detectChanges();
    expect(fixture.componentInstance.contactLoading()).toBe(true);
    expect(getBtn().disabled).toBe(true);

    // no second request
    const req = http.expectOne(`${API_URL}/conversations`);
    req.flush({ conversation: { id: 'conv-1', itemReportId: 'report-1' } });
    await fixture.whenStable();
  });
});
