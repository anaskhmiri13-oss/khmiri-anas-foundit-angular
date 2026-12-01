import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { clearToken } from '../../../../core/token-storage';
import {
  API_URL,
  flushCategories,
  provideApiTesting,
  sampleReport,
} from '../../../../../testing/api-testing';
import { ReportDetail } from './report-detail';

describe('ReportDetail', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    clearToken();
    await TestBed.configureTestingModule({
      imports: [ReportDetail],
      providers: [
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
});
