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
});
