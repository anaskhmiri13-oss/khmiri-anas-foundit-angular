import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { clearToken } from '../../../../core/token-storage';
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
});
