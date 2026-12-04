import { TestBed } from '@angular/core/testing';
import { sampleReport } from '../../../../testing/api-testing';
import { ReportCard } from './report-card';

describe('ReportCard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportCard],
    }).compileComponents();
  });

  it('renders the API report information', async () => {
    const fixture = TestBed.createComponent(ReportCard);
    fixture.componentRef.setInput('report', sampleReport());
    fixture.componentRef.setInput('categoryName', 'Électronique');
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h3')?.textContent).toContain(
      'iPhone 14 Pro noir'
    );
    expect(compiled.textContent).toContain('Électronique');
    expect(compiled.textContent).toContain('Tunis, Tunisie, El Manar');
    expect(compiled.textContent).toContain('28/11/2026');
  });

  it('emits the report id when the details button is clicked', async () => {
    const fixture = TestBed.createComponent(ReportCard);
    const report = sampleReport({ id: 'report-123' });
    fixture.componentRef.setInput('report', report);
    await fixture.whenStable();

    const emitted: string[] = [];
    fixture.componentInstance.detailsClick.subscribe((id) => emitted.push(id));

    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button'
    ) as HTMLButtonElement;
    button.click();

    expect(emitted).toEqual(['report-123']);
  });
});
