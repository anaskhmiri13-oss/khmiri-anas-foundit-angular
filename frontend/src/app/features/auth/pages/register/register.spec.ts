import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Register } from './register';

describe('Register', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('rejects mismatched passwords', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      fullName: 'Anas Khmiri',
      email: 'anas@example.com',
      password: 'motdepasse123',
      confirmPassword: 'autrechose123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.submitted()).toBeNull();
    expect(fixture.componentInstance.form.hasError('passwordsMatch')).toBe(
      true
    );
    expect(fixture.nativeElement.textContent).toContain(
      'ne correspondent pas'
    );
  });

  it('normalizes the email when the registration is valid', async () => {
    const fixture = TestBed.createComponent(Register);
    await fixture.whenStable();

    fixture.componentInstance.form.patchValue({
      fullName: 'Anas Khmiri',
      email: '  Anas@Example.COM  ',
      password: 'motdepasse123',
      confirmPassword: 'motdepasse123',
    });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.componentInstance.submitted()).toEqual({
      fullName: 'Anas Khmiri',
      email: 'anas@example.com',
    });
    expect(fixture.nativeElement.textContent).toContain('rôle MEMBER');
  });
});
