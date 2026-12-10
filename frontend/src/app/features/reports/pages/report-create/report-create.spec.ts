import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../../../../core/auth.service';
import { clearToken, writeToken } from '../../../../core/token-storage';
import {
  API_URL,
  TEST_CATEGORY,
  TEST_USER,
  flushCategories,
  provideApiTesting,
  sampleReport,
} from '../../../../../testing/api-testing';
import { ReportCreate, notFutureDate } from './report-create';

function localDate(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return [year, month, day].join('-');
}

describe('notFutureDate', () => {
  it('accepts today in the local calendar', () => {
    expect(notFutureDate(new FormControl(localDate()))).toBeNull();
  });

  it('accepts yesterday in the local calendar', () => {
    expect(notFutureDate(new FormControl(localDate(-1)))).toBeNull();
  });

  it('rejects tomorrow in the local calendar', () => {
    expect(notFutureDate(new FormControl(localDate(1)))).toEqual({
      notFutureDate: true,
    });
  });
});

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

  function validForm(
    fixture: ReturnType<typeof createFixture>,
    overrides: { type?: 'LOST' | 'FOUND'; country?: string } = {}
  ) {
    fixture.componentInstance.form.patchValue({
      type: overrides.type ?? 'FOUND',
      title: 'iPhone 14 Pro noir',
      description: 'Téléphone retrouvé près de la bibliothèque.',
      categoryId: TEST_CATEGORY.id,
      country: overrides.country ?? 'Tunisie',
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

  it('omits empty optional location details from the request', async () => {
    const fixture = createFixture();
    await fixture.whenStable();
    validForm(fixture);
    fixture.componentInstance.form.controls.locationDetail.setValue('   ');

    fixture.componentInstance.onSubmit();

    const request = http.expectOne(`${API_URL}/reports`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).not.toHaveProperty('locationDetails');
    request.flush({
      report: sampleReport({ moderationStatus: 'APPROVED' }),
    });
  });

  it('posts a valid report and confirms publication', async () => {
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
      report: sampleReport({ moderationStatus: 'APPROVED' }),
    });
    fixture.detectChanges();

    const report = fixture.componentInstance.submittedReport();
    expect(report?.moderationStatus).toBe('APPROVED');
    expect(fixture.nativeElement.textContent).toContain(
      'Annonce publiée'
    );
    expect(fixture.nativeElement.textContent).toContain(
      'visible immédiatement'
    );
  });

  it('posts a LOST report with every field from the form', async () => {
    const fixture = createFixture();
    await fixture.whenStable();
    validForm(fixture, {
      type: 'LOST',
      country: 'Tunisie',
    });
    fixture.componentInstance.form.patchValue({
      title: 'Portefeuille perdu',
      description: 'Portefeuille marron égaré au campus.',
    });

    fixture.componentInstance.onSubmit();

    const request = http.expectOne(`${API_URL}/reports`);
    expect(request.request.body).toEqual({
      title: 'Portefeuille perdu',
      description: 'Portefeuille marron égaré au campus.',
      type: 'LOST',
      categoryId: TEST_CATEGORY.id,
      country: 'Tunisie',
      city: 'Tunis',
      locationDetails: 'El Manar',
      itemDate: '2026-11-28',
    });
    request.flush({
      report: sampleReport({
        type: 'LOST',
        title: 'Portefeuille perdu',
        moderationStatus: 'APPROVED',
      }),
    });

    expect(fixture.componentInstance.submittedReport()?.type).toBe('LOST');
  });
});

describe('ReportCreate without a session', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    clearToken();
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

  it('refuses to publish even if the component is rendered', async () => {
    const fixture = TestBed.createComponent(ReportCreate);
    flushCategories(http);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      type: 'FOUND',
      title: 'iPhone 14 Pro noir',
      description: 'Téléphone retrouvé près de la bibliothèque.',
      categoryId: TEST_CATEGORY.id,
      city: 'Tunis',
      date: '2026-11-28',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.error()).toBe(
      'Connectez-vous pour publier une annonce.'
    );
    http.expectNone(`${API_URL}/reports`);
  });
});

describe('ReportCreate in edit mode', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    writeToken('test-token');
    await TestBed.configureTestingModule({
      imports: [ReportCreate],
      providers: [
        provideRouter([]),
        ...provideApiTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: 'report-pending' }) },
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    clearToken();
    http.verify();
  });

  it('loads an owner pending report via /reports/mine/:id and saves changes', async () => {
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set(TEST_USER);

    const fixture = TestBed.createComponent(ReportCreate);
    flushCategories(http);
    const loadReq = http.expectOne(`${API_URL}/reports/mine/report-pending`);
    expect(loadReq.request.method).toBe('GET');
    loadReq.flush({
      report: sampleReport({
        id: 'report-pending',
        ownerId: TEST_USER.id,
        title: 'Annonce en attente',
        moderationStatus: 'PENDING',
      }),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.form.controls.title.value).toBe(
      'Annonce en attente'
    );

    fixture.componentInstance.form.controls.title.setValue(
      'Annonce en attente modifiée'
    );
    fixture.componentInstance.onSubmit();

    const patchReq = http.expectOne(`${API_URL}/reports/report-pending`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body.title).toBe('Annonce en attente modifiée');
    patchReq.flush({
      report: sampleReport({
        id: 'report-pending',
        title: 'Annonce en attente modifiée',
        moderationStatus: 'PENDING',
      }),
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Annonce modifiée');
    expect(fixture.nativeElement.textContent).toContain('PENDING');
  });
});
