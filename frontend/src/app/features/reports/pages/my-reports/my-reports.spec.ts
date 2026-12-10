import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import {
  API_URL,
  flushCategories,
  provideApiTesting,
  sampleReport,
} from '../../../../../testing/api-testing';
import { MyReports } from './my-reports';

describe('MyReports', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyReports],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads all user reports with their type, moderation and resolution statuses', async () => {
    const fixture = TestBed.createComponent(MyReports);

    flushCategories(http);
    const request = http.expectOne((req) => req.url === `${API_URL}/reports/mine`);
    expect(request.request.method).toBe('GET');
    request.flush({
      items: [
        sampleReport({
          id: 'r-lost-pending',
          title: 'Clés perdues',
          type: 'LOST',
          moderationStatus: 'PENDING',
          resolutionStatus: 'OPEN',
        }),
        sampleReport({
          id: 'r-found-approved',
          title: 'Montre trouvée',
          type: 'FOUND',
          moderationStatus: 'APPROVED',
          resolutionStatus: 'OPEN',
        }),
        sampleReport({
          id: 'r-resolved',
          title: 'Sac résolu',
          type: 'FOUND',
          moderationStatus: 'APPROVED',
          resolutionStatus: 'RESOLVED',
        }),
      ],
      total: 3,
      page: 1,
      pageSize: 50,
    });

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Clés perdues');
    expect(text).toContain('Montre trouvée');
    expect(text).toContain('Sac résolu');
    expect(text).toContain('En attente');
    expect(text).toContain('Approuvée');
    expect(text).toContain('Ouverte');
    expect(text).toContain('Résolue');
  });

  it('sends filter parameters to /reports/mine when filters change', async () => {
    const fixture = TestBed.createComponent(MyReports);

    flushCategories(http);
    http
      .expectOne((req) => req.url === `${API_URL}/reports/mine`)
      .flush({ items: [], total: 0, page: 1, pageSize: 50 });
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.updateType({ target: { value: 'LOST' } } as unknown as Event);
    const byType = http.expectOne(
      (req) =>
        req.url === `${API_URL}/reports/mine` &&
        req.params.get('type') === 'LOST'
    );
    byType.flush({ items: [], total: 0, page: 1, pageSize: 50 });

    component.updateModeration({
      target: { value: 'PENDING' },
    } as unknown as Event);
    const byModeration = http.expectOne(
      (req) =>
        req.url === `${API_URL}/reports/mine` &&
        req.params.get('type') === 'LOST' &&
        req.params.get('moderationStatus') === 'PENDING'
    );
    byModeration.flush({ items: [], total: 0, page: 1, pageSize: 50 });

    component.updateResolution({
      target: { value: 'RESOLVED' },
    } as unknown as Event);
    const byResolution = http.expectOne(
      (req) =>
        req.url === `${API_URL}/reports/mine` &&
        req.params.get('resolutionStatus') === 'RESOLVED'
    );
    byResolution.flush({ items: [], total: 0, page: 1, pageSize: 50 });

    component.resetFilters();
    const resetReq = http.expectOne(
      (req) =>
        req.url === `${API_URL}/reports/mine` &&
        !req.params.has('type') &&
        !req.params.has('moderationStatus') &&
        !req.params.has('resolutionStatus')
    );
    resetReq.flush({ items: [], total: 0, page: 1, pageSize: 50 });
  });

  it('allows resolving an approved report and keeps it in the list as RESOLVED', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(MyReports);
    const approved = sampleReport({
      id: 'r-approved',
      title: 'Téléphone retrouvé',
      moderationStatus: 'APPROVED',
      resolutionStatus: 'OPEN',
    });

    flushCategories(http);
    http
      .expectOne((req) => req.url === `${API_URL}/reports/mine`)
      .flush({ items: [approved], total: 1, page: 1, pageSize: 50 });
    fixture.detectChanges();

    fixture.componentInstance.resolveReport(approved);

    const resolveReq = http.expectOne(`${API_URL}/reports/r-approved/resolve`);
    expect(resolveReq.request.method).toBe('PATCH');
    resolveReq.flush({
      report: { ...approved, resolutionStatus: 'RESOLVED' },
    });

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(confirm).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.reports()[0].resolutionStatus).toBe('RESOLVED');
    expect(fixture.nativeElement.textContent).toContain('Résolue');
    expect(fixture.nativeElement.textContent).not.toContain('Marquer comme résolu');
    confirm.mockRestore();
  });

  it('allows deleting a report from Mes annonces', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(MyReports);
    const report = sampleReport({ id: 'r-delete', title: 'Annonce à supprimer' });

    flushCategories(http);
    http
      .expectOne((req) => req.url === `${API_URL}/reports/mine`)
      .flush({ items: [report], total: 1, page: 1, pageSize: 50 });
    fixture.detectChanges();

    fixture.componentInstance.deleteReport(report);

    const deleteReq = http.expectOne(`${API_URL}/reports/r-delete`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);

    fixture.detectChanges();
    expect(fixture.componentInstance.reports()).toHaveLength(0);
    expect(fixture.componentInstance.total()).toBe(0);
    confirm.mockRestore();
  });
});
