import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { clearToken, writeToken } from '../../../../core/token-storage';
import {
  API_URL,
  TEST_CATEGORY,
  flushCategories,
  provideApiTesting,
  sampleReport,
} from '../../../../../testing/api-testing';
import { ReportCreate } from './report-create';

describe('ReportCreate', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    writeToken('test-token');
    await TestBed.configureTestingModule({
      imports: [ReportCreate],
      providers: [provideRouter([]), ...provideApiTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    clearToken();
    http.verify();
  });

  function createFixture() {
    const fixture = TestBed.createComponent(ReportCreate);
    flushCategories(http);
    fixture.detectChanges();
    return fixture;
  }

  function validForm(fixture: ReturnType<typeof createFixture>) {
    fixture.componentInstance.form.patchValue({
      type: 'FOUND',
      title: 'iPhone 14 Pro noir',
      description: 'Téléphone retrouvé près de la bibliothèque.',
      categoryId: TEST_CATEGORY.id,
      city: 'Tunis',
      locationDetail: 'El Manar',
      date: '2026-11-28',
    });
  }

  it('rejects an incomplete form without calling the API', async () => {
    const fixture = createFixture();
    await fixture.whenStable();

    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.submittedReport()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('obligatoire');
  });

  it('rejects a date in the future', async () => {
    const fixture = createFixture();
    await fixture.whenStable();
    validForm(fixture);
    fixture.componentInstance.form.controls.date.setValue('2099-01-01');

    expect(
      fixture.componentInstance.form.controls.date.hasError('notFutureDate')
    ).toBe(true);

    fixture.componentInstance.onSubmit();
    expect(fixture.componentInstance.submittedReport()).toBeNull();
  });

  it('posts a valid report and shows the pending confirmation', async () => {
    const fixture = createFixture();
    await fixture.whenStable();
    validForm(fixture);

    fixture.componentInstance.onSubmit();

    const request = http.expectOne(`${API_URL}/reports`);
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Authorization')).toBeNull();
    expect(request.request.body).toMatchObject({
      title: 'iPhone 14 Pro noir',
      type: 'FOUND',
      categoryId: TEST_CATEGORY.id,
      city: 'Tunis',
      itemDate: '2026-11-28',
      locationDetails: 'El Manar',
    });
    request.flush({
      report: sampleReport({ moderationStatus: 'PENDING' }),
    });
    fixture.detectChanges();

    const report = fixture.componentInstance.submittedReport();
    expect(report?.moderationStatus).toBe('PENDING');
    expect(fixture.nativeElement.textContent).toContain(
      'Annonce envoyée en modération'
    );
  });
});
