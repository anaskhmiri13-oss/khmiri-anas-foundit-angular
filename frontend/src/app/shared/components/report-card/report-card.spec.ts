import { TestBed } from '@angular/core/testing';
import { MOCK_REPORTS } from '../../mocks/reports.mock';
import { ReportCard } from './report-card';

describe('ReportCard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportCard],
    }).compileComponents();
  });

  it('renders the report information', async () => {
    const fixture = TestBed.createComponent(ReportCard);
    fixture.componentRef.setInput('report', MOCK_REPORTS[0]);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h3')?.textContent).toContain(
      'iPhone 14 Pro noir'
    );
    expect(compiled.textContent).toContain('Tunis, El Manar');
  });

  it('emits the report id when the details button is clicked', async () => {
    const fixture = TestBed.createComponent(ReportCard);
    fixture.componentRef.setInput('report', MOCK_REPORTS[0]);
    await fixture.whenStable();

    const emitted: number[] = [];
    fixture.componentInstance.detailsClick.subscribe((id) => emitted.push(id));

    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button'
    ) as HTMLButtonElement;
    button.click();

    expect(emitted).toEqual([1]);
  });
});
