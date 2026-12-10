import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_URL, provideApiTesting, sampleReport } from '../../testing/api-testing';
import { ReportsService } from './reports.service';

describe('ReportsService mutations', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...provideApiTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('updates a report and unwraps the API response', async () => {
    const service = TestBed.inject(ReportsService);
    const result = firstValueFrom(service.update('report-1', { title: 'Titre modifié' }));

    const request = http.expectOne(`${API_URL}/reports/report-1`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ title: 'Titre modifié' });
    request.flush({ report: sampleReport({ title: 'Titre modifié' }) });

    await expect(result).resolves.toMatchObject({ title: 'Titre modifié' });
  });

  it('deletes a report using its encoded id', async () => {
    const service = TestBed.inject(ReportsService);
    const result = firstValueFrom(service.delete('report-1'));

    const request = http.expectOne(`${API_URL}/reports/report-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);

    await expect(result).resolves.toBeNull();
  });

  it('lists the current user reports with status filters', async () => {
    const service = TestBed.inject(ReportsService);
    const result = firstValueFrom(
      service.listMine({
        type: 'LOST',
        moderationStatus: 'PENDING',
        resolutionStatus: 'OPEN',
        page: 2,
        pageSize: 10,
      })
    );

    const request = http.expectOne(
      (req) =>
        req.url === `${API_URL}/reports/mine` &&
        req.params.get('type') === 'LOST' &&
        req.params.get('moderationStatus') === 'PENDING' &&
        req.params.get('resolutionStatus') === 'OPEN' &&
        req.params.get('page') === '2' &&
        req.params.get('pageSize') === '10'
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [sampleReport()], total: 1, page: 2, pageSize: 10 });

    await expect(result).resolves.toMatchObject({ total: 1, page: 2 });
  });

  it('fetches a user report for management via /reports/mine/:id', async () => {
    const service = TestBed.inject(ReportsService);
    const result = firstValueFrom(service.getMine('report-1'));

    const request = http.expectOne(`${API_URL}/reports/mine/report-1`);
    expect(request.request.method).toBe('GET');
    request.flush({ report: sampleReport({ moderationStatus: 'PENDING' }) });

    await expect(result).resolves.toMatchObject({ moderationStatus: 'PENDING' });
  });

  it('marks an approved report as resolved', async () => {
    const service = TestBed.inject(ReportsService);
    const result = firstValueFrom(service.resolve('report-1'));

    const request = http.expectOne(`${API_URL}/reports/report-1/resolve`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({});
    request.flush({ report: sampleReport({ resolutionStatus: 'RESOLVED' }) });

    await expect(result).resolves.toMatchObject({ resolutionStatus: 'RESOLVED' });
  });
});
