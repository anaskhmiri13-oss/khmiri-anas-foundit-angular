import { ReportTypeLabelPipe } from './report-type-label.pipe';

describe('ReportTypeLabelPipe', () => {
  const pipe = new ReportTypeLabelPipe();

  it('translates recognized report types into French labels', () => {
    expect(pipe.transform('LOST')).toBe('Objet perdu');
    expect(pipe.transform('FOUND')).toBe('Objet trouvé');
  });

  it('returns an empty string for empty values', () => {
    expect(pipe.transform('')).toBe('');
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });

  it('returns a fallback label for unexpected values', () => {
    expect(pipe.transform('ARCHIVED')).toBe('Type de signalement inconnu');
  });
});
