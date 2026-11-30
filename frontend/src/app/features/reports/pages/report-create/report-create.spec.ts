import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReportCreate } from './report-create';

describe('ReportCreate', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportCreate],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('rejects an incomplete form', async () => {
    const fixture = TestBed.createComponent(ReportCreate);
    await fixture.whenStable();

    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.submittedReport()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('obligatoire');
  });

  it('rejects a date in the future', async () => {
    const fixture = TestBed.createComponent(ReportCreate);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      title: 'Clés perdues',
      description: 'Trousseau de clés perdu dans la rue.',
      category: 'Autres',
      city: 'Tunis',
      date: '2099-01-01',
    });
    expect(fixture.componentInstance.form.controls.date.hasError('notFutureDate')).toBe(true);

    fixture.componentInstance.onSubmit();
    expect(fixture.componentInstance.submittedReport()).toBeNull();
  });

  it('builds a valid report from the form values', async () => {
    const fixture = TestBed.createComponent(ReportCreate);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      type: 'FOUND',
      title: 'iPhone 14 Pro noir',
      description: 'Téléphone retrouvé près de la bibliothèque.',
      category: 'Électronique',
      city: 'Tunis',
      locationDetail: 'El Manar',
      date: '2026-11-28',
    });
    fixture.componentInstance.onSubmit();

    const report = fixture.componentInstance.submittedReport();
    expect(report).not.toBeNull();
    expect(report?.title).toBe('iPhone 14 Pro noir');
    expect(report?.type).toBe('FOUND');
    expect(report?.location).toBe('Tunis, Tunisie, El Manar');
  });
});
